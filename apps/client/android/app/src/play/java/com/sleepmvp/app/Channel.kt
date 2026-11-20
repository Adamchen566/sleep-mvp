package com.sleepmvp.app

import com.getcapacitor.Plugin

/** App stores do not allow an app to update itself, so the store build has no update plugin and no install permission. */
object Channel {
    @JvmStatic fun plugins(): List<Class<out Plugin>> = emptyList()
}
