package com.sleepmvp.app.audio

import com.sleepmvp.app.Download
import com.sleepmvp.app.DownloadCancelled
import java.io.File
import java.io.IOException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

private const val MIN_START_BYTES = 128L * 1024
private const val SPEED_MARGIN = 1.25
private const val PACKAGED = "asset:///public"

/**
 * Where a sound lives. Looping sounds are packaged in the APK and play straight from its assets. Spoken content is published
 * under its SHA-256 over HTTPS and goes through [AudioStore]. Anything else is not a sound this app plays, so it has no URI.
 */
internal fun soundUri(url: String): String? = when {
    Regex("/(audio|content-test/audio)/[a-z0-9-]+\\.(wav|mp3)").matches(url) -> PACKAGED + url
    Regex("https://[^\\s?#]+/[0-9a-f]{64}\\.(wav|mp3)").matches(url) -> url
    else -> null
}
internal fun isPackaged(uri: String) = uri.startsWith(PACKAGED)

/**
 * Bytes that must be on disk before a sound can start and stay ahead of its own download. On a fast connection that is a few
 * seconds of audio; when the connection is slower than the sound, it grows towards the whole file. Unknown speed or duration means the whole file.
 */
internal fun startBytes(total: Long, durationMs: Long, bytesPerSecond: Double): Long {
    if (total <= 0 || durationMs <= 0) return total
    val fetchedWhilePlaying = bytesPerSecond * durationMs / 1000 / SPEED_MARGIN
    return (total - fetchedWhilePlaying).toLong().coerceIn(minOf(MIN_START_BYTES, total), total)
}

/**
 * Spoken content is not in the APK. Each recording is downloaded whole on first use, checked against the SHA-256 in its file name and kept on disk.
 * It can start playing during the download, as soon as [startBytes] says the rest will arrive in time. A dropped connection then only
 * matters if it outlasts what is already on disk, and the download keeps retrying for [retryForMs] in case it comes back.
 */
class AudioStore(
    private val dir: File,
    private val post: (() -> Unit) -> Unit,
    private val maxBytes: Long = 2L * 1024 * 1024 * 1024,
    private val workers: ExecutorService = Executors.newFixedThreadPool(5),
    private val retryForMs: Long = 10 * 60_000L,
    private val retryDelayMs: Long = 15_000L,
) {
    private enum class Outcome { DONE, CANCELLED, FAILED }
    private class Request(val names: List<String>, val durations: Map<String, Long>, val progress: (Int) -> Unit, val failed: () -> Unit, val ready: (List<File>) -> Unit) { var finished = false }
    private val requests = mutableListOf<Request>()
    private val active = mutableSetOf<String>()
    private val held = mutableSetOf<String>()
    private val tracking = ConcurrentHashMap<String, GrowingFile>()
    private val cancelled = ConcurrentHashMap.newKeySet<String>()
    private fun nameOf(url: String) = url.substringAfterLast('/')
    private fun fileOf(name: String) = File(dir, name)
    /** For readers on any thread. A file that is not downloading is either complete or missing, and a missing one fails when opened. */
    fun track(file: File): GrowingFile = tracking[file.name] ?: GrowingFile(file).apply { finish() }
    /** Callbacks run through [post] and are never called after [ready], [failed] or the returned cancel. [durationsMs] is optional; without it a sound waits for its whole file. */
    fun fetch(urls: List<String>, durationsMs: List<Long>, progress: (Int) -> Unit, failed: () -> Unit, ready: (List<File>) -> Unit): () -> Unit {
        val names = urls.map(::nameOf)
        val request = Request(names, names.zip(durationsMs).toMap(), progress, failed, ready)
        post {
            requests.add(request)
            urls.filter { !fileOf(nameOf(it)).exists() }.forEach(::start)
            advance()
        }
        return { post { if (!request.finished) { request.finished = true; requests.remove(request); sweep() } } }
    }
    /** The sounds of the mix now playing. Their downloads continue with no request waiting, and everything else nobody wants is stopped: the connection is shared. */
    fun hold(urls: List<String>) { post { held.clear(); urls.mapTo(held, ::nameOf); sweep() } }
    private fun wanted() = held + requests.flatMap { it.names }
    private fun sweep() { val wanted = wanted(); active.filter { it !in wanted }.forEach { cancelled.add(it) } }
    private fun start(url: String) {
        val name = nameOf(url)
        cancelled.remove(name)
        if (!active.add(name)) return
        val growing = GrowingFile(fileOf(name)).also { tracking[name] = it }
        workers.execute {
            val outcome = download(url, name, growing)
            post {
                active.remove(name); tracking.remove(name); cancelled.remove(name)
                when {
                    outcome == Outcome.DONE -> { trim(); advance() }
                    outcome == Outcome.CANCELLED && name in wanted() -> start(url)
                    else -> { growing.fail(); requests.filter { name in it.names }.forEach { fail(it) } }
                }
            }
        }
    }
    private fun download(url: String, name: String, growing: GrowingFile): Outcome {
        var lastBytes = System.currentTimeMillis()
        while (true) {
            try {
                Download.fetch(url, fileOf(name), name.substringBefore('.'), { name in cancelled }) { received, total ->
                    lastBytes = System.currentTimeMillis()
                    growing.advance(received, total)
                    if (total > 0) post { advance() }
                }
                growing.finish()
                return Outcome.DONE
            } catch (_: DownloadCancelled) {
                return Outcome.CANCELLED
            } catch (_: IOException) {
                if (!growing.listening || System.currentTimeMillis() - lastBytes > retryForMs) return Outcome.FAILED
                try { Thread.sleep(retryDelayMs) } catch (_: InterruptedException) { return Outcome.FAILED }
            }
        }
    }
    private fun fail(request: Request) { if (!request.finished) { request.finished = true; requests.remove(request); request.failed() } }
    private fun needed(growing: GrowingFile, durationMs: Long) = startBytes(growing.length(), durationMs, growing.bytesPerSecond())
    private fun canStart(request: Request, name: String): Boolean {
        if (fileOf(name).exists()) return true
        val growing = tracking[name] ?: return false
        val received = growing.received(); val total = growing.length()
        // Once all of it has arrived, it is about to be verified and appear as a file.
        return total > 0 && received < total && received >= needed(growing, request.durations[name] ?: 0)
    }
    private fun advance() {
        for (request in requests.toList()) {
            if (request.names.all { canStart(request, it) }) {
                request.finished = true; requests.remove(request)
                request.names.forEach { name -> tracking[name]?.listening = true; fileOf(name).setLastModified(System.currentTimeMillis()) }
                request.ready(request.names.map(::fileOf))
            } else {
                val done = request.names.sumOf { name ->
                    val growing = tracking[name]
                    when {
                        fileOf(name).exists() -> 1.0
                        growing == null || growing.length() <= 0 -> 0.0
                        else -> minOf(1.0, growing.received().toDouble() / needed(growing, request.durations[name] ?: 0))
                    }
                }
                request.progress((done * 100 / request.names.size).toInt())
            }
        }
    }
    /** Oldest-used first, skipping anything still wanted by a waiting request or the mix now playing. */
    private fun trim() {
        val wanted = wanted()
        val files = dir.listFiles()?.filter { !it.name.endsWith(".part") }?.sortedBy { it.lastModified() } ?: return
        var used = files.sumOf { it.length() }
        for (file in files) { if (used <= maxBytes) break; if (file.name in wanted) continue; used -= file.length(); file.delete() }
    }
    fun shutdown() { workers.shutdownNow() }
}
