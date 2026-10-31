package com.sleepmvp.app.audio

import com.sleepmvp.app.Download
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File
import java.net.ServerSocket
import kotlin.concurrent.thread
import java.nio.file.Files
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class AudioStoreTest {
    private val body = ByteArray(300_000) { (it % 251).toByte() }
    private val requests = mutableListOf<String?>()
    private var served = body
    private lateinit var server: ServerSocket
    private lateinit var dir: File
    private val main = Executors.newSingleThreadExecutor()
    private lateinit var store: AudioStore
    private fun sha(bytes: ByteArray): String { val f = File.createTempFile("sha", ".bin"); f.writeBytes(bytes); return Download.digest(f).also { f.delete() } }
    private fun url(name: String) = "http://127.0.0.1:${server.localPort}/$name"
    @Before fun setUp() {
        dir = Files.createTempDirectory("audio-store").toFile()
        // Android's unit-test classpath has no JDK HTTP server, so this answers the one GET the store sends.
        server = ServerSocket(0)
        thread(isDaemon = true) {
            while (!server.isClosed) {
                val socket = try { server.accept() } catch (_: java.io.IOException) { break }
                socket.use {
                    val lines = it.getInputStream().bufferedReader().let { reader -> generateSequence { reader.readLine() }.takeWhile { line -> line.isNotEmpty() }.toList() }
                    val range = lines.firstOrNull { line -> line.startsWith("Range:", true) }?.substringAfter(":")?.trim()
                    synchronized(requests) { requests.add(range) }
                    val output = it.getOutputStream()
                    if (lines[0].contains("missing")) { output.write("HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray()); return@use }
                    val start = range?.removePrefix("bytes=")?.removeSuffix("-")?.toInt() ?: 0
                    output.write("HTTP/1.1 ${if (range != null) "206 Partial Content" else "200 OK"}\r\nContent-Length: ${served.size - start}\r\nConnection: close\r\n\r\n".toByteArray())
                    output.write(served, start, served.size - start)
                }
            }
        }
        store = AudioStore(dir, { main.execute(it) })
    }
    @After fun tearDown() { server.close(); store.shutdown(); main.shutdownNow(); dir.deleteRecursively() }
    private fun fetch(store: AudioStore, vararg urls: String): List<File>? {
        val latch = CountDownLatch(1); var result: List<File>? = null
        store.fetch(urls.toList(), {}, { latch.countDown() }, { result = it; latch.countDown() })
        assertTrue(latch.await(10, TimeUnit.SECONDS)); return result
    }
    @Test fun downloadsAndVerifiesThenServesFromDisk() {
        val name = sha(body) + ".mp3"
        val files = fetch(store, url(name))!!
        assertArrayEquals(body, files[0].readBytes())
        assertEquals(1, requests.size)
        assertEquals(files, fetch(store, url(name)))
        assertEquals("no second request once the file is on disk", 1, requests.size)
    }
    @Test fun resumesAPartialDownloadWithARangeRequest() {
        val name = sha(body) + ".mp3"
        File(dir, "$name.part").writeBytes(body.copyOf(100_000))
        assertArrayEquals(body, fetch(store, url(name))!![0].readBytes())
        assertEquals("bytes=100000-", requests[0])
    }
    @Test fun rejectsACorruptedFile() {
        served = ByteArray(1000)
        val name = sha(body) + ".mp3"
        assertEquals(null, fetch(store, url(name)))
        assertFalse(File(dir, name).exists())
    }
    @Test fun reportsFailureWithoutTouchingOtherFiles() {
        val good = sha(body) + ".mp3"; assertEquals(1, fetch(store, url(good))!!.size)
        val missing = "missing" + "0".repeat(57) + ".mp3"
        assertEquals(null, fetch(store, url(good), url(missing)))
        assertTrue(File(dir, good).exists())
    }
    @Test fun evictsTheOldestFileButNeverTheOneJustRequested() {
        val small = AudioStore(dir, { main.execute(it) }, maxBytes = 350_000)
        try {
            val old = File(dir, "a".repeat(64) + ".mp3"); old.writeBytes(ByteArray(200_000)); old.setLastModified(1000)
            val name = sha(body) + ".mp3"
            val files = fetch(small, url(name))!!
            assertTrue(files[0].exists()); assertFalse(old.exists())
        } finally { small.shutdown() }
    }
}
