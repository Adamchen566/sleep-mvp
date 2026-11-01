package com.sleepmvp.app.audio

import java.io.Closeable
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.io.InterruptedIOException
import java.io.RandomAccessFile

/** How much of a file is on disk while it downloads. The downloader advances it and a player reads through it, waiting for bytes that have not arrived yet. */
class GrowingFile(val target: File) {
    private val lock = Object()
    private var received = 0L
    private var total = -1L
    private var finished = false
    private var failed = false
    private var sampleAt = 0L
    private var sampleBytes = 0L
    /** A player already depends on this download, so it should outlast a dropped connection. */
    @Volatile var listening = false
    fun advance(received: Long, total: Long) = synchronized(lock) {
        if (sampleAt == 0L) { sampleAt = System.nanoTime(); sampleBytes = received }
        this.received = received; this.total = total; failed = false; lock.notifyAll()
    }
    fun finish() = synchronized(lock) { total = target.length(); received = total; finished = true; lock.notifyAll() }
    fun fail() = synchronized(lock) { failed = true; lock.notifyAll() }
    fun received() = synchronized(lock) { received }
    fun length() = synchronized(lock) { total }
    /** Zero until there is half a second to measure, so the speed of the first burst is not trusted. */
    fun bytesPerSecond(): Double = synchronized(lock) {
        val elapsed = if (sampleAt == 0L) 0.0 else (System.nanoTime() - sampleAt) / 1e9
        if (elapsed < 0.5) 0.0 else (received - sampleBytes) / elapsed
    }
    /** Blocks until there are bytes past [position] and returns how far the file reaches. A player cancelling its load interrupts the wait. */
    private fun awaitPast(position: Long): Long = synchronized(lock) {
        try {
            while (received <= position && !finished && !failed) lock.wait()
        } catch (_: InterruptedException) {
            Thread.currentThread().interrupt(); throw InterruptedIOException()
        }
        if (received <= position) throw IOException(if (failed) "下载中断" else "读取超出文件末尾")
        received
    }
    fun reader(position: Long) = Reader(position)
    inner class Reader(private var position: Long) : Closeable {
        // Renaming a finished download leaves an open file readable, so only opening has to choose between the two names.
        private val file = open().apply { seek(position) }
        private fun open() = try {
            RandomAccessFile(if (target.exists()) target else File(target.path + ".part"), "r")
        } catch (_: FileNotFoundException) { RandomAccessFile(target, "r") }
        fun read(buffer: ByteArray, offset: Int, length: Int): Int {
            val reach = awaitPast(position)
            val count = file.read(buffer, offset, minOf(length.toLong(), reach - position).toInt())
            if (count < 0) throw IOException("音频文件已变化")
            position += count
            return count
        }
        override fun close() = file.close()
    }
}
