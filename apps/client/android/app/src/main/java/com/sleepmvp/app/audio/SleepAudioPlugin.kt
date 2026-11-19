package com.sleepmvp.app.audio

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.IBinder
import androidx.media3.common.util.UnstableApi
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@UnstableApi
@CapacitorPlugin(name = "SleepAudio")
class SleepAudioPlugin : Plugin() {
    private var service: PlaybackService? = null
    private val waiting = mutableListOf<() -> Unit>()
    private var bound = false
    private val connection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, binder: IBinder?) {
            service = (binder as PlaybackService.LocalBinder).service
            service?.listener = { notifyListeners("state", it) }
            waiting.toList().forEach { it() }; waiting.clear()
        }
        override fun onServiceDisconnected(name: ComponentName?) { service = null }
    }
    override fun load() { bound = context.bindService(Intent(context, PlaybackService::class.java).setAction(PlaybackService.INTERNAL_BIND), connection, Context.BIND_AUTO_CREATE) }
    private fun call(call: PluginCall, action: (MixController) -> Unit) { activity.runOnUiThread { val run = { try { val control = service?.control ?: throw IllegalStateException("播放服务尚未就绪。"); action(control) } catch (error: Exception) { call.reject(error.message ?: "播放操作失败。") } }; if (service == null && bound) waiting.add(run) else run() } }
    @PluginMethod fun configure(call: PluginCall) = call(call) { control ->
        val list = call.getArray("catalog") ?: throw IllegalArgumentException("缺少声音目录。")
        for (i in 0 until list.length()) {
            val item = list.getJSONObject(i); val id = item.getString("id"); val uri = soundUri(item.getString("url"))
            // An entry that is neither a packaged sound nor a published one is skipped rather than failing the whole call,
            // which previously left every sound unplayable.
            if (!id.matches(Regex("[a-z0-9-]+")) || uri == null) continue
            control.catalog[id] = MixController.Sound(id, item.getString("title"), uri, item.optBoolean("loop", true), item.optLong("durationMs", 0))
        }; call.resolve()
    }
    @PluginMethod fun switchTo(call: PluginCall) = call(call) { control ->
        val raw = call.getArray("layers") ?: throw IllegalArgumentException("缺少声音组合。")
        val layers = (0 until raw.length()).map { raw.getJSONObject(it).let { row -> MixController.Layer(row.getString("contentId"), row.getDouble("gain").toFloat(), row.optBoolean("loop", true), row.optBoolean("paused", false)) } }
        val trigger = call.getString("trigger") ?: "manual"; require(trigger == "manual" || trigger == "auto")
        control.select(layers, trigger, { call.resolve(it) }, { call.reject(it) })
    }
    @PluginMethod fun pause(call: PluginCall) = call(call) { it.pause(); call.resolve() }
    @PluginMethod fun resume(call: PluginCall) = call(call) { it.resume(); call.resolve() }
    @PluginMethod fun stop(call: PluginCall) = call(call) { it.stop(); call.resolve() }
    @PluginMethod fun setGain(call: PluginCall) = call(call) { it.setGain(call.getString("contentId") ?: "", (call.getDouble("gain") ?: -1.0).toFloat()); call.resolve() }
    @PluginMethod fun setPaused(call: PluginCall) = call(call) { it.setPaused(call.getString("contentId") ?: "", call.getBoolean("paused") ?: false); call.resolve() }
    @PluginMethod fun setTimer(call: PluginCall) = call(call) { it.setTimer(call.getInt("minutes") ?: 30); call.resolve() }
    @PluginMethod fun preview(call: PluginCall) = call(call) { it.preview(call.getString("assetId") ?: ""); call.resolve() }
    @PluginMethod fun snapshot(call: PluginCall) = call(call) { call.resolve(it.snapshot()) }
    override fun handleOnDestroy() { service?.listener = null; if (bound) context.unbindService(connection); bound = false; super.handleOnDestroy() }
}
