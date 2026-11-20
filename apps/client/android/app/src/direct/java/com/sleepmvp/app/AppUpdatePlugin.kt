package com.sleepmvp.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.IOException
import java.util.concurrent.Executors

/** In-app update for the sideloaded beta. Android still shows its own install prompt and refuses an APK signed with another key. */
@CapacitorPlugin(name = "AppUpdate")
class AppUpdatePlugin : Plugin() {
    private val worker = Executors.newSingleThreadExecutor()
    private val folder get() = File(context.cacheDir, "updates")
    private fun apk(sha256: String) = File(folder, "$sha256.apk")
    private fun sha256(call: PluginCall) = (call.getString("sha256") ?: "").also { require(it.matches(Regex("[0-9a-f]{64}"))) { "更新信息无效。" } }
    @PluginMethod fun info(call: PluginCall) {
        val info = context.packageManager.getPackageInfo(context.packageName, 0)
        call.resolve(JSObject().put("versionCode", PackageInfoCompat.getLongVersionCode(info)).put("versionName", info.versionName))
    }
    @PluginMethod fun download(call: PluginCall) {
        val url = call.getString("url") ?: ""
        val hash = try { sha256(call) } catch (error: IllegalArgumentException) { call.reject(error.message); return }
        if (!url.startsWith("https://")) { call.reject("更新地址无效。"); return }
        worker.execute {
            folder.listFiles()?.filter { !it.name.startsWith(hash) }?.forEach { it.delete() }
            var last = -1
            try {
                Download.fetch(url, apk(hash), hash) { received, total ->
                    val percent = if (total > 0) (received * 100 / total).toInt() else 0
                    if (percent != last) { last = percent; notifyListeners("progress", JSObject().put("percent", percent)) }
                }
                call.resolve()
            } catch (_: IOException) { call.reject("更新下载失败，请检查网络后重试。") }
        }
    }
    @PluginMethod fun install(call: PluginCall) {
        val file = try { apk(sha256(call)) } catch (error: IllegalArgumentException) { call.reject(error.message); return }
        if (!file.exists()) { call.reject("安装包不存在，请重新下载。"); return }
        if (Build.VERSION.SDK_INT >= 26 && !context.packageManager.canRequestPackageInstalls()) {
            context.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            call.resolve(JSObject().put("started", false)); return
        }
        val uri = FileProvider.getUriForFile(context, context.packageName + ".fileprovider", file)
        context.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
        call.resolve(JSObject().put("started", true))
    }
    override fun handleOnDestroy() { worker.shutdown(); super.handleOnDestroy() }
}
