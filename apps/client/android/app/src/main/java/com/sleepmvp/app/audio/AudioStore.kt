package com.sleepmvp.app.audio

import com.sleepmvp.app.Download
import java.io.File
import java.io.IOException
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Sounds are not in the APK. Each is downloaded whole on first use, checked against the SHA-256 in its file name and then played
 * from disk, so a mix that has started cannot be cut off by a lost connection during the night.
 */
class AudioStore(
    private val dir: File,
    private val post: (() -> Unit) -> Unit,
    private val maxBytes: Long = 2L * 1024 * 1024 * 1024,
    private val workers: ExecutorService = Executors.newFixedThreadPool(3),
) {
    private class Request(val names: List<String>, val progress: (Int) -> Unit, val failed: () -> Unit, val ready: (List<File>) -> Unit) { var finished = false }
    private val requests = mutableListOf<Request>()
    private val fractions = mutableMapOf<String, Float>()
    private val active = mutableSetOf<String>()
    private fun nameOf(url: String) = url.substringAfterLast('/')
    private fun fileOf(name: String) = File(dir, name)
    /** Callbacks run through [post] and are never called after [ready] or [failed]. A download keeps going if its caller loses interest, so the file is there next time. */
    fun fetch(urls: List<String>, progress: (Int) -> Unit, failed: () -> Unit, ready: (List<File>) -> Unit) {
        val names = urls.map(::nameOf)
        val request = Request(names, progress, failed, ready)
        post {
            requests.add(request)
            urls.filter { !fileOf(nameOf(it)).exists() }.forEach(::start)
            advance()
        }
    }
    private fun start(url: String) {
        val name = nameOf(url)
        if (!active.add(name)) return
        fractions[name] = 0f
        workers.execute {
            val success = try {
                Download.fetch(url, fileOf(name), name.substringBefore('.')) { received, total -> if (total > 0) post { fractions[name] = received.toFloat() / total; advance() } }
                true
            } catch (_: IOException) { false }
            post {
                active.remove(name); fractions.remove(name)
                if (success) { trim(); advance() }
                else requests.filter { name in it.names }.forEach { fail(it) }
            }
        }
    }
    private fun fail(request: Request) { if (!request.finished) { request.finished = true; requests.remove(request); request.failed() } }
    private fun advance() {
        for (request in requests.toList()) {
            val files = request.names.map(::fileOf)
            if (files.all { it.exists() }) {
                request.finished = true; requests.remove(request)
                files.forEach { it.setLastModified(System.currentTimeMillis()) }
                request.ready(files)
            } else {
                val done = request.names.sumOf { name -> if (fileOf(name).exists()) 1.0 else (fractions[name] ?: 0f).toDouble() }
                request.progress((done * 100 / request.names.size).toInt())
            }
        }
    }
    /** Oldest-used first, skipping anything still being fetched for a waiting request. */
    private fun trim() {
        val wanted = requests.flatMap { it.names }.toSet()
        val files = dir.listFiles()?.filter { !it.name.endsWith(".part") }?.sortedBy { it.lastModified() } ?: return
        var used = files.sumOf { it.length() }
        for (file in files) { if (used <= maxBytes) break; if (file.name in wanted) continue; used -= file.length(); file.delete() }
    }
    fun shutdown() { workers.shutdownNow() }
}
