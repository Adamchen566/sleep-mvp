package com.sleepmvp.app.audio

import androidx.media3.common.ForwardingPlayer
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi

@UnstableApi
class MixPlayer(player: Player, private val control: MixController) : ForwardingPlayer(player) {
    override fun play() { control.resume() }
    override fun pause() { control.pause() }
    override fun stop() { control.stop() }
    override fun setPlayWhenReady(playWhenReady: Boolean) { if (playWhenReady) control.resume() else control.pause() }
    override fun getAvailableCommands(): Player.Commands = Player.Commands.Builder()
        .add(Player.COMMAND_PLAY_PAUSE).add(Player.COMMAND_STOP)
        .add(Player.COMMAND_GET_CURRENT_MEDIA_ITEM).add(Player.COMMAND_GET_TIMELINE)
        .add(Player.COMMAND_GET_METADATA).add(Player.COMMAND_GET_TRACKS).build()
}
