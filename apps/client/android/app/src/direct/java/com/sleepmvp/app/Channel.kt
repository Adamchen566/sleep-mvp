package com.sleepmvp.app

import com.getcapacitor.Plugin

/** The sideloaded build (APK from our own server) updates itself, so it carries the update plugin and the install permission. */
object Channel {
    @JvmStatic fun plugins(): List<Class<out Plugin>> = listOf(AppUpdatePlugin::class.java)
}
