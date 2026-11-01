package com.sleepmvp.app

import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

class DownloadCancelled : IOException("下载已取消")

/** Fetches a file to [target] with resume and a SHA-256 check. The target only ever appears complete and verified. */
object Download {
    private const val ATTEMPTS = 2
    fun fetch(url: String, target: File, sha256: String, cancelled: () -> Boolean = { false }, progress: (received: Long, total: Long) -> Unit) {
        if (target.exists()) return
        target.parentFile?.mkdirs()
        val part = File(target.path + ".part")
        var failure: IOException? = null
        repeat(ATTEMPTS) {
            try {
                transfer(url, part, progress, cancelled)
                if (digest(part) != sha256) { part.delete(); throw IOException("校验失败") }
                if (!part.renameTo(target)) throw IOException("无法保存")
                return
            } catch (error: DownloadCancelled) { throw error
            } catch (error: IOException) { failure = error }
        }
        throw failure ?: IOException("下载失败")
    }
    private fun transfer(url: String, part: File, progress: (Long, Long) -> Unit, cancelled: () -> Boolean) {
        if (cancelled()) throw DownloadCancelled()
        val offset = part.length()
        val connection = URL(url).openConnection() as HttpURLConnection
        try {
            connection.connectTimeout = 10_000; connection.readTimeout = 20_000; connection.instanceFollowRedirects = false
            if (offset > 0) connection.setRequestProperty("Range", "bytes=$offset-")
            val code = connection.responseCode
            // 416: the leftover part is longer than the file, so start over on the next attempt.
            if (code == 416) part.delete()
            if (code != 200 && code != 206) throw IOException("HTTP $code")
            val resumed = code == 206
            var received = if (resumed) offset else 0L
            val total = if (connection.contentLengthLong >= 0) received + connection.contentLengthLong else -1L
            connection.inputStream.use { input -> FileOutputStream(part, resumed).use { output ->
                val buffer = ByteArray(64 * 1024)
                progress(received, total)
                while (true) {
                    if (cancelled()) throw DownloadCancelled()
                    val count = input.read(buffer); if (count < 0) break
                    output.write(buffer, 0, count); received += count; progress(received, total)
                }
            } }
            if (total >= 0 && received != total) throw IOException("连接中断")
        } finally { connection.disconnect() }
    }
    fun digest(file: File): String {
        val hash = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input -> val buffer = ByteArray(64 * 1024); while (true) { val count = input.read(buffer); if (count < 0) break; hash.update(buffer, 0, count) } }
        return hash.digest().joinToString("") { "%02x".format(it) }
    }
}
