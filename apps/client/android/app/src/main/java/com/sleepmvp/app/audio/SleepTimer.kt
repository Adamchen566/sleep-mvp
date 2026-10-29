package com.sleepmvp.app.audio

class SleepTimer(private val now: () -> Long) {
    var durationMs = 1_800_000L; private set
    var deadlineMs = 0L; private set
    fun start(duration: Long = 1_800_000L) { durationMs = duration; deadlineMs = now() + duration }
    fun clear() { deadlineMs = 0L }
    fun remaining(): Long = if (deadlineMs == 0L) 0L else (deadlineMs - now()).coerceAtLeast(0)
    fun gain(): Float = if (deadlineMs == 0L) 1f else (remaining().toFloat() / 10_000f).coerceIn(0f, 1f)
}
