package app.nocturne.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import java.io.File
import java.util.UUID

/** Pictures the user chose as playlist covers, copied into the app so they survive the original. */
class Covers(private val context: Context, private val library: Library) {
    val dir = File(context.filesDir, "covers")

    fun fileFor(listId: String): File? =
        library.data.listCovers[listId]?.let { File(dir, it) }?.takeIf { it.exists() }

    /** Copies the picture at [uri], scaled down to a sensible size, and makes it the list's cover. */
    fun choose(listId: String, uri: Uri): Boolean {
        val bitmap = decode(uri) ?: return false
        dir.mkdirs()
        val name = UUID.randomUUID().toString() + ".jpg"
        val saved = runCatching {
            File(dir, name).outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 88, it) }
        }.getOrDefault(false)
        bitmap.recycle()
        if (!saved) {
            File(dir, name).delete()
            return false
        }
        val old = library.data.listCovers[listId]
        library.setListCover(listId, name)
        old?.let { File(dir, it).delete() }
        return true
    }

    fun clear(listId: String) {
        val old = library.data.listCovers[listId] ?: return
        library.setListCover(listId, null)
        File(dir, old).delete()
    }

    /** Deletes pictures no playlist points at any more, for example after a playlist was deleted. */
    fun prune() {
        val used = library.data.listCovers.values.toHashSet()
        dir.listFiles()?.filter { it.name !in used }?.forEach { it.delete() }
    }

    private fun decode(uri: Uri): Bitmap? = runCatching {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        var sample = 1
        while (maxOf(bounds.outWidth, bounds.outHeight) / sample > SIDE * 2) sample *= 2
        val options = BitmapFactory.Options().apply { inSampleSize = sample }
        val full = context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) } ?: return null
        // Covers are shown square, so keep the middle square and nothing else.
        val edge = minOf(full.width, full.height)
        val square = Bitmap.createBitmap(full, (full.width - edge) / 2, (full.height - edge) / 2, edge, edge)
        if (square !== full) full.recycle()
        if (edge <= SIDE) square
        else Bitmap.createScaledBitmap(square, SIDE, SIDE, true).also { if (it !== square) square.recycle() }
    }.getOrNull()

    private companion object {
        const val SIDE = 900
    }
}
