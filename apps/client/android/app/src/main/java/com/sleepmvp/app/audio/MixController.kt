package com.sleepmvp.app.audio

import android.content.Context
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.ProgressiveMediaSource
import java.io.File
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import kotlin.math.pow

@UnstableApi
class MixController(private val context: Context, private val changed: (JSObject) -> Unit) {
    data class Sound(val id: String, val title: String, val uri: String, val loop: Boolean, val durationMs: Long) { val packaged get() = isPackaged(uri) }
    data class Layer(val contentId: String, var gain: Float, val loop: Boolean, var paused: Boolean = false)
    private val handler = Handler(Looper.getMainLooper())
    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    val timer = SleepTimer { SystemClock.elapsedRealtime() }
    val catalog = mutableMapOf<String, Sound>()
    private val players = linkedMapOf<String, ExoPlayer>()
    private var layers = listOf<Layer>()
    private var revision = 0
    private var status = "idle"
    private var error: String? = null
    private var resetOnResume = true
    private var previewPlayer: ExoPlayer? = null
    private var previewing = false
    private var resumeAfterFocus = false
    private var cancelPending: (() -> Unit)? = null
    private var loadingPercent = 0
    private var previewToken = 0
    private val store = AudioStore(File(context.filesDir, "audio"), { handler.post(it) })
    private val sources = ProgressiveMediaSource.Factory(DataSource.Factory { GrowingDataSource(store::track) })
    private val headroom = (10.0.pow(-1.0 / 20.0) / 3).toFloat()
    private val attributes = AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build()
    private val idlePlayer = player()
    var onSessionPlayer: ((Player) -> Unit)? = null
    fun initialPlayer(): Player = MixPlayer(idlePlayer, this)
    private val focusListener = AudioManager.OnAudioFocusChangeListener { change ->
        handler.post {
            if (change == AudioManager.AUDIOFOCUS_GAIN) {
                if (resumeAfterFocus && timer.remaining() > 0) { resumeAfterFocus = false; resume() }
            } else if (status == "playing" || previewing) {
                val shouldResume = change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK
                pause(false); resumeAfterFocus = shouldResume
            }
        }
    }
    private var focusRequest: AudioFocusRequest? = null
    private fun requestFocus(): Boolean {
        val result = if (Build.VERSION.SDK_INT >= 26) {
            if (focusRequest == null) focusRequest = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_MEDIA).setContentType(android.media.AudioAttributes.CONTENT_TYPE_MUSIC).build())
                .setOnAudioFocusChangeListener(focusListener, handler).build()
            audioManager.requestAudioFocus(focusRequest!!)
        } else { @Suppress("DEPRECATION") audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) }
        return result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }
    private fun player(): ExoPlayer = ExoPlayer.Builder(context).build().apply {
        setAudioAttributes(attributes, false)
        setWakeMode(C.WAKE_MODE_LOCAL)
        setHandleAudioBecomingNoisy(false)
    }
    private val ticker = object : Runnable {
        override fun run() {
            if (timer.deadlineMs != 0L && timer.remaining() == 0L && status != "ended") {
                stop(false)
            } else if (status == "playing") applyVolumes()
            emit(); handler.postDelayed(this, 200)
        }
    }
    init { handler.post(ticker) }
    private fun emit() { changed(snapshot()) }
    fun snapshot(): JSObject = JSObject().put("status", status).put("revision", revision)
        .put("remainingMs", timer.remaining()).put("durationMs", timer.durationMs)
        .put("previewing", previewing).put("error", error ?: org.json.JSONObject.NULL)
        .put("progress", if (status == "loading") loadingPercent else org.json.JSONObject.NULL)
        .put("layers", JSArray().apply { layers.forEach { put(JSObject().put("contentId", it.contentId).put("gain", it.gain).put("loop", it.loop).put("paused", it.paused)) } })
    fun select(next: List<Layer>, trigger: String, success: (JSObject) -> Unit, failure: (String) -> Unit) {
        if (next.size > 5 || next.count { !it.loop } > 1 || next.map { it.contentId }.distinct().size != next.size || next.any { !it.gain.isFinite() || it.gain !in 0f..1f || !catalog.containsKey(it.contentId) }) {
            failure("最多5种声音，其中人声一条，请检查声音和音量。"); return
        }
        cancelPending?.invoke(); cancelPending = null
        cancelPreview(); val id = ++revision
        if (next.isEmpty()) {
            stop(); layers = emptyList()
            sessionSource = null; onSessionPlayer?.invoke(MixPlayer(idlePlayer, this))
            players.values.forEach { it.release() }; players.clear(); store.hold(emptyList())
            success(snapshot()); return
        }
        val wasPlaying = status == "playing"
        val oldStatus = status
        // A sound staying in the mix keeps its player, so adding rain does not send a lecture back to the start. A player that has failed gets replaced.
        val kept = next.mapNotNull { layer -> players[layer.contentId]?.takeIf { it.playbackState != Player.STATE_IDLE }?.let { layer.contentId to it } }.toMap()
        val added = next.filter { it.contentId !in kept }
        val prepared = linkedMapOf<String, ExoPlayer>()
        val ready = mutableSetOf<String>()
        var completed = false
        var cancelFetch: () -> Unit = {}
        status = "loading"; error = null; loadingPercent = 0; emit()
        val keep = if (wasPlaying) "原播放已保留。" else "请点播放重试。"
        fun fail(message: String) {
            if (completed) return
            completed = true; prepared.values.forEach { it.release() }
            if (id == revision) { status = if (wasPlaying) "playing" else if (oldStatus == "idle") "idle" else "paused"; error = message; applyVolumes(); emit() }
            cancelPending = null; failure(message)
        }
        cancelPending = {
            if (!completed) { completed = true; cancelFetch(); prepared.values.forEach { it.release() }; status = if (wasPlaying) "playing" else oldStatus; applyVolumes(); success(snapshot()) }
        }
        fun commit() {
            if (completed || id != revision) return
            completed = true; cancelPending = null
            val mix = next.map { it.contentId to (kept[it.contentId] ?: prepared.getValue(it.contentId)) }
            players.values.filter { old -> mix.none { it.second === old } }.forEach { it.pause(); it.release() }
            players.clear(); players.putAll(mix)
            layers = next.map { it.copy() }
            store.hold(next.map { catalog.getValue(it.contentId) }.filter { !it.packaged }.map { it.uri })
            showSession()
            if (wasPlaying) {
                if (trigger == "manual") timer.start()
                resetOnResume = false
                if (requestFocus()) { status = "playing"; applyVolumes(); playActive() }
                else { status = "paused"; error = "其他应用正在使用声音，稍后点播放。" }
            } else { resetOnResume = trigger == "manual" || resetOnResume; status = "paused" }
            emit(); success(snapshot())
        }
        // A packaged sound has no entry in [files] and plays from the APK. A downloaded one has, and may still be arriving.
        fun startPlayers(files: Map<String, File>) {
            if (completed || id != revision) return
            for (layer in added) {
                val sound = catalog.getValue(layer.contentId); val file = files[sound.id]
                val p = player(); prepared[layer.contentId] = p; p.volume = 0f
                p.repeatMode = if (layer.loop) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
                players[layer.contentId]?.let { p.seekTo(it.currentPosition) }
                p.addListener(object : Player.Listener {
                    override fun onPlaybackStateChanged(playbackState: Int) {
                        if (playbackState == Player.STATE_READY && !completed) {
                            ready.add(layer.contentId)
                            if (ready.size == added.size) commit()
                        }
                    }
                    override fun onPlayerError(error: PlaybackException) { if (!completed) fail("声音加载失败，$keep") else if (players[layer.contentId] === p) { this@MixController.error = "声音播放中断，请重试。"; pause() } }
                })
                val item = MediaItem.Builder().setUri(if (file == null) Uri.parse(sound.uri) else Uri.fromFile(file)).setMediaMetadata(MediaMetadata.Builder().setTitle(sound.title).setArtist("眠屿").build()).build()
                if (file == null) p.setMediaItem(item) else {
                    // Still downloading during the night, so the Wi-Fi has to stay awake with the screen off.
                    if (!file.exists()) p.setWakeMode(C.WAKE_MODE_NETWORK)
                    p.setMediaSource(sources.createMediaSource(item))
                }
                p.prepare()
            }
            handler.postDelayed({ if (!completed && id == revision) fail("声音加载超时，$keep") }, 15_000)
        }
        if (added.isEmpty()) { commit(); return }
        val remote = added.map { catalog.getValue(it.contentId) }.filter { !it.packaged }
        if (remote.isEmpty()) { startPlayers(emptyMap()); return }
        // A downloaded loop starts only once its whole file is here (duration 0), so it never loops over a half-written file.
        cancelFetch = store.fetch(remote.map { it.uri }, remote.map { if (it.loop) 0L else it.durationMs }, { if (!completed && id == revision && it != loadingPercent) { loadingPercent = it; emit() } }, { if (id == revision) fail("声音下载失败，请检查网络。$keep") }, { files -> startPlayers(remote.map { it.id }.zip(files).toMap()) })
    }
    // Spoken files arrive at podcast loudness and skip the loop headroom; see SPOKEN_GAIN in packages/playback.
    private fun applyVolumes() { val fade = timer.gain(); for (layer in layers) players[layer.contentId]?.volume = (layer.gain * (if (layer.loop) headroom * 3f / maxOf(3, layers.size) else 0.8f) * fade).coerceIn(0f, 1f) }
    fun resume() {
        cancelPreview(); resumeAfterFocus = false
        if (layers.isEmpty()) { error = "先选择一种声音。"; emit(); return }
        // A sound cut off by a failed download has to be set up again; it picks up where it stopped.
        if (players.values.any { it.playbackState == Player.STATE_IDLE }) { select(layers.map { it.copy() }, "auto", { resume() }, {}); return }
        if (resetOnResume || timer.remaining() == 0L || status == "ended") { timer.start(); resetOnResume = false; if (status == "ended") players.values.forEach { it.seekTo(0) } }
        if (!requestFocus()) { error = "其他应用正在使用声音，稍后点播放。"; status = "paused"; emit(); return }
        status = "playing"; error = null; applyVolumes(); playActive(); emit()
    }
    fun pause(manual: Boolean = true) {
        cancelPending?.invoke(); cancelPending = null; revision++
        cancelPreview(); if (manual) resumeAfterFocus = false
        players.values.forEach { it.pause() }; status = if (timer.deadlineMs != 0L && timer.remaining() == 0L) "ended" else "paused"; emit()
    }
    fun stop(clearDeadline: Boolean = true) {
        cancelPending?.invoke(); cancelPending = null; revision++
        cancelPreview(); resumeAfterFocus = false; players.values.forEach { it.pause(); it.seekTo(0); it.volume = 0f }
        if (clearDeadline) timer.clear()
        resetOnResume = true; status = "ended"; emit()
    }
    fun setGain(id: String, gain: Float) { require(gain.isFinite() && gain in 0f..1f); layers.find { it.contentId == id }?.gain = gain; applyVolumes(); emit() }
    // A paused layer keeps its player and position; only the others play.
    private fun playActive() { for (layer in layers) players[layer.contentId]?.let { if (layer.paused) it.pause() else it.play() } }
    // The notification follows a sound that is actually playing, so pausing one layer never reads as the whole mix stopping.
    private var sessionSource: Player? = null
    private fun showSession() { val p = players[layers.firstOrNull { !it.paused }?.contentId] ?: players.values.first(); if (p !== sessionSource) { sessionSource = p; onSessionPlayer?.invoke(MixPlayer(p, this)) } }
    fun setPaused(id: String, paused: Boolean) {
        val layer = layers.find { it.contentId == id } ?: return
        if (layer.paused == paused) return
        layer.paused = paused
        if (status == "playing") players[id]?.let { if (paused) it.pause() else it.play() }
        showSession(); emit()
    }
    fun setTimer(minutes: Int) { require(minutes in 5..240); timer.chosenMs = minutes * 60_000L; timer.start(); resetOnResume = false; applyVolumes(); emit() }
    private fun cancelPreview() { previewToken++; previewPlayer?.release(); previewPlayer = null; previewing = false }
    fun preview(id: String) {
        val sound = catalog[id] ?: throw IllegalArgumentException("样音不可用。")
        val restore = status == "playing"; pause(); previewing = true; emit()
        val token = previewToken
        fun start(uri: Uri) {
            if (token != previewToken) return
            if (!requestFocus()) { previewing = false; error = "暂时无法试听，请稍后重试。"; emit(); return }
            val p = player(); previewPlayer = p
            p.volume = headroom * 0.7f; p.setMediaItem(MediaItem.fromUri(uri)); p.prepare(); p.play(); emit()
            handler.postDelayed({ if (previewPlayer === p) { cancelPreview(); if (restore && timer.remaining() > 0) resume() else emit() } }, if (timer.deadlineMs == 0L) 5000 else minOf(5000, timer.remaining()))
        }
        if (sound.packaged) start(Uri.parse(sound.uri))
        else store.fetch(listOf(sound.uri), emptyList(), {}, { if (token == previewToken) { previewing = false; error = "试听加载失败，请重试。"; emit() } }) { start(Uri.fromFile(it[0])) }
    }
    fun release() {
        cancelPending?.invoke(); cancelPending = null; handler.removeCallbacksAndMessages(null)
        cancelPreview(); players.values.forEach { it.release() }; players.clear(); idlePlayer.release(); store.shutdown()
        if (Build.VERSION.SDK_INT >= 26) focusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
        else { @Suppress("DEPRECATION") audioManager.abandonAudioFocus(focusListener) }
    }
}
