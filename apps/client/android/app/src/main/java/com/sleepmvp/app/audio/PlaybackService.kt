package com.sleepmvp.app.audio

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.os.Binder
import android.os.IBinder
import androidx.core.content.ContextCompat
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import com.getcapacitor.JSObject

@UnstableApi
class PlaybackService : MediaSessionService() {
    companion object { const val INTERNAL_BIND = "com.sleepmvp.app.AUDIO_BIND" }
    inner class LocalBinder : Binder() { val service: PlaybackService get() = this@PlaybackService }
    private val binder = LocalBinder()
    lateinit var control: MixController; private set
    var listener: ((JSObject) -> Unit)? = null
    private var session: MediaSession? = null
    private val noisyReceiver = object : BroadcastReceiver() { override fun onReceive(context: Context?, intent: Intent?) { if (intent?.action == AudioManager.ACTION_AUDIO_BECOMING_NOISY) control.pause() } }
    override fun onCreate() {
        super.onCreate()
        control = MixController(this) { listener?.invoke(it) }
        session = MediaSession.Builder(this, control.initialPlayer()).build()
        control.onSessionPlayer = { session?.setPlayer(it) }
        ContextCompat.registerReceiver(this, noisyReceiver, IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), ContextCompat.RECEIVER_NOT_EXPORTED)
    }
    override fun onBind(intent: Intent?): IBinder? = if (intent?.action == INTERNAL_BIND) binder else super.onBind(intent)
    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session
    override fun onDestroy() { unregisterReceiver(noisyReceiver); session?.release(); control.release(); listener = null; super.onDestroy() }
}
