package app.nocturne

import android.app.Application
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import app.nocturne.data.Account
import app.nocturne.data.Library
import app.nocturne.data.Track
import app.nocturne.download.DownloadService
import app.nocturne.playback.PlaybackService
import app.nocturne.playback.toMediaItem
import app.nocturne.playback.toTrack
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import okio.Buffer
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.annotation.Config
import java.io.File
import kotlin.random.Random

/** Checks that need Android classes, run in a simulated phone. */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class DeviceTest {
    private val app get() = ApplicationProvider.getApplicationContext<Application>() as NocturneApp

    @Test
    fun downloadIsFetchedInRangesAndMatchesTheSource() {
        val bytes = Random(7).nextBytes(5 * 1024 * 1024 + 123)
        val ranges = ArrayList<String>()
        val server = MockWebServer()
        server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val range = request.getHeader("Range") ?: return MockResponse().setResponseCode(400)
                ranges += range
                val (from, to) = range.removePrefix("bytes=").split("-").map { it.toLong() }
                val end = minOf(to, bytes.size - 1L)
                return MockResponse().setResponseCode(206)
                    .setHeader("Content-Range", "bytes $from-$end/${bytes.size}")
                    .setBody(Buffer().write(bytes, from.toInt(), (end - from + 1).toInt()))
            }
        }
        server.start()
        val target = File(app.cacheDir, "ranged.part")
        runBlocking { app.downloads.copy(server.url("/audio").toString(), target, "x") }
        server.shutdown()
        assertEquals(3, ranges.size)
        assertEquals("bytes=0-2097151", ranges.first())
        assertArrayEquals(bytes, target.readBytes())
    }

    @Test
    fun downloadWorksWhenTheServerIgnoresRanges() {
        val bytes = Random(9).nextBytes(300_000)
        val server = MockWebServer()
        server.enqueue(MockResponse().setBody(Buffer().write(bytes)))
        server.start()
        val target = File(app.cacheDir, "whole.part")
        runBlocking { app.downloads.copy(server.url("/audio").toString(), target, "y") }
        server.shutdown()
        assertArrayEquals(bytes, target.readBytes())
    }

    @Test
    fun refusedDownloadFailsInsteadOfSavingAnEmptyFile() {
        val server = MockWebServer()
        server.enqueue(MockResponse().setResponseCode(403))
        server.start()
        val target = File(app.cacheDir, "refused.part")
        val result = runCatching { runBlocking { app.downloads.copy(server.url("/audio").toString(), target, "z") } }
        server.shutdown()
        assertTrue(result.isFailure)
    }

    @Test
    fun playbackServiceStartsRestoresItsQueueAndStops() {
        val track = Track("gAjR4_CbPpQ", "Harder, Better, Faster, Stronger", "Daft Punk", album = "Discovery", duration = 224.0, setId = "S")
        File(app.filesDir, "queue.json").writeText(
            """{"tracks":[{"id":"gAjR4_CbPpQ","title":"Harder, Better, Faster, Stronger","artist":"Daft Punk"}],"index":0,"position":42000}"""
        )
        val controller = Robolectric.buildService(PlaybackService::class.java).create()
        assertNotNull(controller.get())
        controller.destroy()
        // What was restored is written back when the service stops.
        assertTrue(File(app.filesDir, "queue.json").readText().contains("gAjR4_CbPpQ"))

        val item = track.toMediaItem()
        assertEquals("nocturne://track/gAjR4_CbPpQ", item.localConfiguration?.uri.toString())
        assertEquals(track, item.toTrack())
        val local = Track("local:ab", "File", "Me", file = "content://media/1", cover = "file:///art.jpg")
        assertEquals("content://media/1", local.toMediaItem().localConfiguration?.uri.toString())
        assertEquals(local, local.toMediaItem().toTrack())
    }

    @Test
    fun downloadServiceStartsWithoutDownloads() {
        val controller = Robolectric.buildService(DownloadService::class.java).create()
        assertNotNull(controller.get())
        controller.destroy()
    }

    @Test
    fun libraryIsSavedAndReadBack() {
        val file = File(app.cacheDir, "lib-test.json").apply { delete() }
        val library = Library(file)
        val track = Track("gAjR4_CbPpQ", "Song", "Artist")
        assertTrue(library.toggleFavorite(track))
        val list = library.createPlaylist("Mine", listOf(track))
        library.recordPlayed(track)
        Thread.sleep(600)
        val again = Library(file).data
        assertEquals(listOf("gAjR4_CbPpQ"), again.favorites)
        assertEquals(listOf("gAjR4_CbPpQ"), again.history)
        assertEquals("Mine", again.lists.first { it.id == list }.name)
        assertEquals(6, again.lists.size)
    }

    @Test
    fun sessionCookieIsOnlyAcceptedWhenItCanSignRequests() {
        assertNull(Account.parse("VISITOR_INFO1_LIVE=abc; YSC=def"))
        assertEquals("xyz", Account.parse("SID=1; SAPISID=xyz; HSID=2")?.sapisid)
        assertEquals("p3", Account.parse("__Secure-3PAPISID=p3")?.sapisid)
    }
}
