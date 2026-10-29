package com.sleepmvp.app.audio
import org.junit.Assert.*
import org.junit.Test
class SleepTimerTest {
    @Test fun pauseDoesNotFreezeDeadline() { var time = 0L; val timer = SleepTimer { time }; timer.start(); time = 120_000; assertEquals(1_680_000, timer.remaining()); time = 1_900_000; assertEquals(0, timer.remaining()) }
    @Test fun customDurationStartsAtSelectionTime() { var time = 10L; val timer = SleepTimer { time }; timer.start(900_000); time += 1000; assertEquals(899_000, timer.remaining()); timer.start(); assertEquals(1_800_000, timer.remaining()) }
    @Test fun finalTenSecondsFadeToSilence() { var time = 0L; val timer = SleepTimer { time }; timer.start(); time = 1_795_000; assertEquals(0.5f, timer.gain(), 0.001f); time = 1_800_000; assertEquals(0f, timer.gain(), 0.001f) }
}
