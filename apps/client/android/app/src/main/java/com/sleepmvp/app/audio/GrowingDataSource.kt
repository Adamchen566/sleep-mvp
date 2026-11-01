package com.sleepmvp.app.audio

import android.net.Uri
import androidx.media3.common.C
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.BaseDataSource
import androidx.media3.datasource.DataSpec
import java.io.File

/** Lets a player read a sound from disk while [AudioStore] is still downloading it. */
@UnstableApi
class GrowingDataSource(private val track: (File) -> GrowingFile) : BaseDataSource(false) {
    private var openUri: Uri? = null
    private var reader: GrowingFile.Reader? = null
    private var remaining = 0L
    private var opened = false
    override fun open(dataSpec: DataSpec): Long {
        openUri = dataSpec.uri
        transferInitializing(dataSpec)
        val growing = track(File(dataSpec.uri.path!!))
        reader = growing.reader(dataSpec.position)
        remaining = if (dataSpec.length != C.LENGTH_UNSET.toLong()) dataSpec.length else growing.length() - dataSpec.position
        opened = true
        transferStarted(dataSpec)
        return remaining
    }
    override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
        if (length == 0) return 0
        if (remaining <= 0) return C.RESULT_END_OF_INPUT
        val count = reader!!.read(buffer, offset, minOf(length.toLong(), remaining).toInt())
        remaining -= count
        bytesTransferred(count)
        return count
    }
    override fun getUri() = openUri
    override fun close() {
        openUri = null
        try { reader?.close() } finally {
            reader = null
            if (opened) { opened = false; transferEnded() }
        }
    }
}
