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
    // When set, the server sends this many bytes, pauses until released, then sends the rest.
    private var pauseAfter = -1
    private var release = CountDownLatch(0)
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
                    try {
                        if (pauseAfter > start) {
                            output.write(served, start, pauseAfter - start); output.flush()
                            Thread.sleep(600)
                            output.write(served, pauseAfter, 1000); output.flush()
                            release.await(10, TimeUnit.SECONDS)
                            output.write(served, pauseAfter + 1000, served.size - pauseAfter - 1000)
                        } else output.write(served, start, served.size - start)
                    } catch (_: java.io.IOException) {}
                }
            }
        }
        store = AudioStore(dir, { main.execute(it) })
    }
    @After fun tearDown() { server.close(); store.shutdown(); main.shutdownNow(); dir.deleteRecursively() }
    private fun fetch(store: AudioStore, vararg urls: String): List<File>? {
        val latch = CountDownLatch(1); var result: List<File>? = null
        store.fetch(urls.toList(), emptyList(), {}, { latch.countDown() }, { result = it; latch.countDown() })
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
    @Test fun startBytesStaysSmallOnAFastConnectionAndGrowsOnASlowOne() {
        val file = 47_000_000L; val hour = 3_000_000L
        assertEquals("65 KB/s against a 16 KB/s sound", 128L * 1024, startBytes(file, hour, 65_000.0))
        assertTrue("just slower than the sound", startBytes(file, hour, 14_000.0) in 13_000_000L..15_000_000L)
        assertEquals("speed not measured yet", file, startBytes(file, hour, 0.0))
        assertEquals("duration unknown", file, startBytes(file, 0, 65_000.0))
        assertEquals("smaller than the minimum", 1000L, startBytes(1000, hour, 65_000.0))
    }
    @Test fun aLoopingSoundPlaysFromTheApkAndSpokenContentIsDownloaded() {
        val published = "https://api.example.com/v1/audio/" + "a".repeat(64) + ".mp3"
        assertEquals("asset:///public/audio/rain.wav", soundUri("/audio/rain.wav"))
        assertEquals("asset:///public/content-test/audio/nature-rain-01.mp3", soundUri("/content-test/audio/nature-rain-01.mp3"))
        assertEquals(published, soundUri(published))
        assertTrue(isPackaged(soundUri("/audio/rain.wav")!!)); assertFalse(isPackaged(published))
        for (refused in listOf("/audio/../secret.wav", "/other/rain.wav", "file:///sdcard/a.mp3", "http://api.example.com/" + "a".repeat(64) + ".mp3", "https://api.example.com/v1/audio/rain.mp3", "$published?x=1"))
            assertEquals(refused, null, soundUri(refused))
    }
    @Test fun startsBeforeTheDownloadFinishesAndReadsThroughToTheEnd() {
        val sound = ByteArray(1_000_000) { (it % 241).toByte() }
        served = sound; pauseAfter = 200_000; release = CountDownLatch(1)
        val name = sha(sound) + ".mp3"
        val started = CountDownLatch(1); var files: List<File>? = null
        store.fetch(listOf(url(name)), listOf(3_600_000L), {}, { started.countDown() }, { files = it; started.countDown() })
        assertTrue(started.await(10, TimeUnit.SECONDS))
        val target = files!![0]
        assertFalse("still downloading when playback may start", target.exists())
        val growing = store.track(target)
        assertEquals(sound.size.toLong(), growing.length())
        val read = ByteArray(sound.size); var position = 0
        growing.reader(0).use { reader ->
            position += reader.read(read, 0, 100_000)
            release.countDown()
            while (position < sound.size) position += reader.read(read, position, sound.size - position)
        }
        assertArrayEquals(sound, read)
        val deadline = System.currentTimeMillis() + 5000
        while (!target.exists() && System.currentTimeMillis() < deadline) Thread.sleep(20)
        assertArrayEquals("verified and kept once complete", sound, target.readBytes())
    }
    @Test fun aReaderSeesTheDownloadFail() {
        val growing = GrowingFile(File(dir, "x.mp3")); File(dir, "x.mp3.part").writeBytes(ByteArray(10))
        growing.advance(10, 20)
        growing.reader(0).use { reader ->
            assertEquals(10, reader.read(ByteArray(20), 0, 20))
            growing.fail()
            assertTrue(try { reader.read(ByteArray(20), 0, 20); false } catch (_: java.io.IOException) { true })
        }
    }
    @Test fun anAbandonedDownloadStopsAndAKeptOneContinues() {
        val sound = ByteArray(1_000_000) { (it % 239).toByte() }
        served = sound; pauseAfter = 200_000; release = CountDownLatch(1)
        val name = sha(sound) + ".mp3"
        val cancel = store.fetch(listOf(url(name)), emptyList(), {}, {}, {})
        Thread.sleep(300)
        cancel(); store.hold(emptyList())
        Thread.sleep(100)
        release.countDown()
        Thread.sleep(800)
        assertFalse("nobody wants it", File(dir, name).exists())
        assertTrue("what arrived is kept for resuming", File(dir, "$name.part").length() > 0)
        pauseAfter = -1
        assertArrayEquals(sound, fetch(store, url(name))!![0].readBytes())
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
