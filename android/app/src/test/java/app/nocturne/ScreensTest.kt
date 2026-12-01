package app.nocturne

import android.app.Application
import android.content.ComponentName
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.core.app.ApplicationProvider
import app.nocturne.playback.PlaybackService
import org.junit.rules.ExternalResource
import org.robolectric.Shadows.shadowOf
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.net.Uri
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.performClick
import app.nocturne.ui.Ambient
import java.io.File
import androidx.compose.ui.test.onRoot
import androidx.test.ext.junit.runners.AndroidJUnit4
import app.nocturne.data.Appearance
import app.nocturne.data.DownloadEntry
import app.nocturne.data.AccountList
import app.nocturne.data.RecentList
import app.nocturne.data.ThemeMode
import app.nocturne.data.Track
import app.nocturne.net.Item
import app.nocturne.net.SearchKind
import app.nocturne.playback.PlayerState
import app.nocturne.ui.AppModel
import app.nocturne.ui.Dialog
import app.nocturne.ui.MenuTarget
import app.nocturne.ui.Screen
import app.nocturne.ui.Tab
import com.github.takahirom.roborazzi.captureRoboImage
import com.github.takahirom.roborazzi.captureScreenRoboImage
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Opens every screen in a simulated phone and saves a picture of it. A crash while a screen is
 * drawn fails the test. Run with: ./gradlew testDebugUnitTest -Pshots --tests '*ScreensTest*'
 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xhdpi")
class ScreensTest {
    // The simulated phone cannot host the playback service, so the player bar is fed by hand below.
    @get:Rule(order = 0)
    val noService = object : ExternalResource() {
        override fun before() {
            // A picture cannot wait for lights that never stop moving. Set before the first page is drawn.
            Ambient.motion = false
            val context = ApplicationProvider.getApplicationContext<Application>()
            shadowOf(context).declareComponentUnbindable(ComponentName(context, PlaybackService::class.java))
        }
    }

    @get:Rule(order = 1)
    val rule = createAndroidComposeRule<MainActivity>()

    private val app get() = rule.activity.application as NocturneApp
    private lateinit var model: AppModel

    @Before
    fun onlyWhenAsked() {
        assumeTrue(System.getProperty("nocturne.shots") == "1")
        model = androidx.lifecycle.ViewModelProvider(rule.activity, AppModel.Factory(app))[AppModel::class.java]
    }

    private val songs = listOf(
        Track("gAjR4_CbPpQ", "Harder, Better, Faster, Stronger", "Daft Punk", album = "Discovery", duration = 224.0),
        Track("FGBhQbmPwH8", "One More Time", "Daft Punk", album = "Discovery", duration = 321.0),
        Track("MV_3Dpw-BRY", "Nightcall", "Kavinsky", duration = 258.0),
        Track("dX3k_QDnzHE", "Midnight City", "M83", duration = 244.0),
        Track("60ItHLz5WEA", "Faded", "Alan Walker", duration = 213.0),
    )

    private fun shot(name: String, settle: Long = 1500, idle: Boolean = true) {
        if (idle) rule.waitForIdle()
        Thread.sleep(settle)
        if (idle) rule.waitForIdle()
        captureScreenRoboImage("build/shots/$name.png")
    }

    /** Presses the grip of row [index] and drags it [dy] pixels down (or up). */
    private fun drag(index: Int, dy: Float) {
        rule.onAllNodesWithContentDescription("Sıralamak için sürükle", useUnmergedTree = true)[index].performTouchInput {
            down(center)
            repeat(10) { moveBy(Offset(0f, dy / 10)) }
            up()
        }
        rule.waitForIdle()
    }

    private fun waitForText(text: String, timeout: Long = 25_000) = runCatching {
        rule.waitUntil(timeout) { rule.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().isNotEmpty() }
    }

    private fun seed() {
        app.library.change { d ->
            d.addAll(songs).copy(
                history = songs.map { it.id },
                favorites = songs.take(3).map { it.id },
                searches = listOf("daft punk", "tarkan kuzu kuzu"),
                downloads = songs.take(2).associate { it.id to DownloadEntry(it.id, it.id + ".m4a", 3_600_000) },
            )
        }
    }

    @Test
    fun everyScreenDraws() {
        app.settings.update { it.copy(language = "tr", suggestions = false) }
        rule.waitForIdle()
        // The first-run questions come before anything else.
        shot("00-onboarding-theme")
        app.settings.update { it.copy(theme = ThemeMode.Adaptive) }
        shot("00-onboarding-adaptive", 3000)
        rule.onNodeWithText("Devam").performClick()
        shot("00-onboarding-sync")
        rule.onNodeWithText("Şimdi değil").performClick()
        rule.waitForIdle()
        check(app.settings.value.onboarded)
        app.settings.update { it.copy(theme = ThemeMode.Normal) }

        shot("01-home-empty")
        seed()
        rule.runOnUiThread { app.player.preview(PlayerState(current = songs[0], queue = songs, index = 0, playing = true, duration = 224_000), 71_000) }
        shot("02-home", 4000)

        rule.runOnUiThread { model.select(Tab.Search) }
        shot("03-search-recent")
        rule.runOnUiThread { model.search("daft punk") }
        waitForText("Daft Punk")
        shot("04-search-songs", 3000)
        rule.runOnUiThread { model.choose(SearchKind.Playlists) }
        waitForText("views")
        shot("05-search-playlists", 3000)
        val playlist = rule.activity.let { model.results?.firstNotNullOfOrNull { (it as? Item.Page)?.link } }

        rule.runOnUiThread { model.select(Tab.Explore) }
        waitForText("Trend")
        shot("06-explore", 4000)

        if (playlist != null) {
            rule.runOnUiThread { model.open(playlist) }
            waitForText("parça")
            shot("07-playlist", 4000)
            rule.runOnUiThread { model.back() }
        }

        // A playlist with a cover of the user's own, and lists that were played from.
        val mine = app.library.createPlaylist("Gece yolculuğu", songs)
        val picture = File(app.cacheDir, "cover.png")
        Bitmap.createBitmap(600, 400, Bitmap.Config.ARGB_8888).also { bitmap ->
            Canvas(bitmap).drawPaint(Paint().apply {
                shader = LinearGradient(0f, 0f, 600f, 400f, 0xFFFF7A3D.toInt(), 0xFF5B2DD6.toInt(), Shader.TileMode.CLAMP)
            })
            picture.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        }
        check(app.covers.choose(mine, Uri.fromFile(picture)))
        app.library.recordList(RecentList("local", app.library.data.lists.first { it.starter == "Chill" }.id, "Chill"))
        app.library.recordList(RecentList("local", mine, "Gece yolculuğu"))

        rule.runOnUiThread { model.select(Tab.Library) }
        shot("08-library")
        // Dragging the first playlist's grip below the second one swaps them, and the order is kept.
        val before = app.library.data.shelves(false).map { it.id }
        drag(0, 150f)
        val after = app.library.data.shelves(false).map { it.id }
        check(after.take(2) == listOf(before[1], before[0]) && after.drop(2) == before.drop(2)) { "lists: $before -> $after" }
        shot("08-library-reordered")
        drag(1, -150f)
        check(app.library.data.shelves(false).map { it.id } == before) { "lists were not dragged back" }
        rule.runOnUiThread { model.open(Screen.Favorites) }
        shot("09-favorites", 2500)
        rule.runOnUiThread { model.back(); model.open(Screen.Downloads) }
        shot("10-downloads", 2500)
        rule.runOnUiThread { model.back(); model.open(Screen.LocalList(mine)) }
        shot("11-local-playlist", 2500)
        // The same for songs inside a playlist: the first song is dragged past the second.
        drag(0, 140f)
        val dragged = app.library.data.lists.first { it.id == mine }.ids
        check(dragged == listOf(songs[1].id, songs[0].id) + songs.drop(2).map { it.id }) { "songs: $dragged" }
        shot("11-local-playlist-reordered")
        // A second drag on a page that is already open must be saved too, not only the first.
        drag(1, -140f)
        check(app.library.data.lists.first { it.id == mine }.ids == songs.map { it.id }) { "songs were not dragged back" }
        rule.runOnUiThread { model.menu = MenuTarget(songs[1], listId = mine) }
        shot("12-track-menu")
        rule.runOnUiThread { model.menu = null; model.dialog = Dialog.AddTo(listOf(songs[1])) }
        shot("13-add-to-playlist")
        rule.runOnUiThread { model.dialog = Dialog.NewPlaylist() }
        shot("14-new-playlist", idle = false)
        rule.runOnUiThread { model.dialog = Dialog.DeletePlaylist(account = AccountList("VLPLtest", "Yol şarkıları", songs)) }
        shot("14-delete-account-playlist")
        rule.runOnUiThread { model.dialog = null; model.back(); model.open(Screen.Settings) }
        shot("15-settings")

        rule.runOnUiThread { model.back(); model.showPlayer = true }
        shot("16-player", 5000)

        // The adaptive theme, as it looks once the cover's colour has been read.
        app.settings.update { it.copy(theme = ThemeMode.Adaptive) }
        for ((name, color) in listOf("violet" to 0xFF7B5CFF, "amber" to 0xFFFF8A3D, "teal" to 0xFF1FB8A6)) {
            rule.runOnUiThread { model.previewSeed(Color(color)) }
            shot("17-player-adaptive-$name", 800)
        }
        rule.runOnUiThread { model.showPlayer = false; model.select(Tab.Home) }
        shot("18-home-adaptive", 2500)
        rule.runOnUiThread { model.select(Tab.Library) }
        shot("18-library-adaptive", 1500)
        rule.runOnUiThread { model.open(Screen.LocalList(mine)) }
        shot("18-playlist-adaptive", 1500)

        app.settings.update { it.copy(appearance = Appearance.Light, language = "en") }
        rule.runOnUiThread { model.back(); model.select(Tab.Home) }
        shot("19-home-adaptive-light-english", 2500)
        app.settings.update { it.copy(theme = ThemeMode.Normal) }
        shot("19-home-normal-light", 1500)
        rule.onRoot().captureRoboImage("build/shots/20-root.png")
    }
}
