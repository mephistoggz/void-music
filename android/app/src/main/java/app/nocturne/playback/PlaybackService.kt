package app.nocturne.playback

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.Timeline
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.session.DefaultMediaNotificationProvider
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import app.nocturne.MainActivity
import app.nocturne.NocturneApp
import app.nocturne.R
import app.nocturne.data.Track
import app.nocturne.net.Streams
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File
import java.io.IOException

const val SCHEME = "nocturne"

fun playUri(id: String, file: String?): Uri = file?.let(Uri::parse) ?: Uri.parse("$SCHEME://track/$id")

fun Track.toMediaItem(): MediaItem {
    val extras = Bundle().apply {
        putString("file", file)
        putDouble("duration", duration)
        putString("cover", cover)
        putString("setId", setId)
    }
    val metadata = MediaMetadata.Builder()
        .setTitle(title)
        .setArtist(artist)
        .setAlbumTitle(album.ifEmpty { null })
        .setArtworkUri(coverUrl?.let(Uri::parse))
        .setExtras(extras)
        .build()
    return MediaItem.Builder().setMediaId(id).setUri(playUri(id, file)).setMediaMetadata(metadata).build()
}

fun MediaItem.toTrack(): Track {
    val extras = mediaMetadata.extras
    return Track(
        id = mediaId,
        title = mediaMetadata.title?.toString() ?: mediaId,
        artist = mediaMetadata.artist?.toString() ?: "",
        album = mediaMetadata.albumTitle?.toString() ?: "",
        duration = extras?.getDouble("duration") ?: 0.0,
        file = extras?.getString("file"),
        cover = extras?.getString("cover"),
        setId = extras?.getString("setId"),
    )
}

@Serializable
private data class SavedQueue(val tracks: List<Track> = emptyList(), val index: Int = 0, val position: Long = 0)

/**
 * Owns the player. Because it is a media session service, playback continues with the screen off
 * and the system draws the notification, lock screen and headset controls.
 */
@OptIn(UnstableApi::class)
class PlaybackService : MediaSessionService() {
    private lateinit var player: ExoPlayer
    private var session: MediaSession? = null
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val handler = Handler(Looper.getMainLooper())
    private val app get() = application as NocturneApp
    private val json = Json { ignoreUnknownKeys = true }
    private val queueFile by lazy { File(filesDir, "queue.json") }

    private val attempts = HashMap<String, Int>()
    private var failuresInARow = 0
    private var recorded: String? = null
    private var radioSeed: String? = null
    private val saver = Runnable { saveQueue() }

    override fun onCreate() {
        super.onCreate()
        val upstream = DefaultDataSource.Factory(this, OkHttpDataSource.Factory(app.streamClient))
        val resolving = ResolvingDataSource.Factory(upstream) { spec ->
            val uri = spec.uri
            if (uri.scheme != SCHEME) return@Factory spec
            val id = uri.lastPathSegment ?: throw IOException("missing track id")
            if (uri.host == "hls") {
                spec.withUri(Uri.parse(Streams.hls(id) ?: throw IOException("no segmented stream")))
            } else {
                // A downloaded copy always wins, so saved songs play without a connection.
                val file = app.downloads.fileFor(id)
                if (file != null) spec.withUri(Uri.fromFile(file)) else spec.withUri(Uri.parse(Streams.resolve(id).url))
            }
        }
        player = ExoPlayer.Builder(this)
            .setMediaSourceFactory(DefaultMediaSourceFactory(this).setDataSourceFactory(resolving))
            .setAudioAttributes(
                AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(),
                true,
            )
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .build()
        // The segmented fallback also lists video renditions; only the audio is wanted.
        player.trackSelectionParameters = player.trackSelectionParameters.buildUpon()
            .setTrackTypeDisabled(C.TRACK_TYPE_VIDEO, true).build()
        val prefs = app.settings.value
        player.shuffleModeEnabled = prefs.shuffle
        player.repeatMode = prefs.repeat.coerceIn(0, 2)
        restoreQueue()
        player.addListener(listener)

        setMediaNotificationProvider(DefaultMediaNotificationProvider.Builder(this).build().apply { setSmallIcon(R.drawable.ic_stat_nocturne) })
        val open = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java).putExtra(MainActivity.OPEN_PLAYER, true).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        session = MediaSession.Builder(this, player).setSessionActivity(open).setCallback(callback).build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

    override fun onTaskRemoved(rootIntent: Intent?) {
        // Swiping the app away stops a paused player; music that is playing keeps going.
        if (!player.playWhenReady || player.mediaItemCount == 0 || player.playbackState == Player.STATE_IDLE) {
            saveQueue(now = true)
            stopSelf()
        }
    }

    override fun onDestroy() {
        handler.removeCallbacks(saver)
        saveQueue(now = true)
        scope.cancel()
        session?.release()
        session = null
        player.removeListener(listener)
        player.release()
        super.onDestroy()
    }

    private val callback = object : MediaSession.Callback {
        // Items arrive from the controller without their address; rebuild it from the id.
        override fun onAddMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>,
        ): ListenableFuture<MutableList<MediaItem>> = Futures.immediateFuture(
            mediaItems.map { item ->
                if (item.localConfiguration != null) item
                else item.buildUpon().setUri(playUri(item.mediaId, item.mediaMetadata.extras?.getString("file"))).build()
            }.toMutableList()
        )
    }

    private val listener = object : Player.Listener {
        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            recorded = null
            if (player.isPlaying) record()
            extendQueue()
            scheduleSave()
        }

        override fun onIsPlayingChanged(isPlaying: Boolean) {
            if (isPlaying) {
                failuresInARow = 0
                player.currentMediaItem?.let { attempts.remove(it.mediaId) }
                record()
                extendQueue()
            } else scheduleSave()
        }

        override fun onTimelineChanged(timeline: Timeline, reason: Int) {
            if (reason == Player.TIMELINE_CHANGE_REASON_PLAYLIST_CHANGED) scheduleSave()
        }

        override fun onShuffleModeEnabledChanged(shuffleModeEnabled: Boolean) {
            app.settings.update { it.copy(shuffle = shuffleModeEnabled) }
        }

        override fun onRepeatModeChanged(repeatMode: Int) {
            app.settings.update { it.copy(repeat = repeatMode) }
        }

        override fun onPlayerError(error: PlaybackException) {
            val item = player.currentMediaItem ?: return
            val index = player.currentMediaItemIndex
            val uri = item.localConfiguration?.uri
            val online = uri?.scheme == SCHEME && app.downloads.fileFor(item.mediaId) == null
            val attempt = (attempts[item.mediaId] ?: 0) + 1
            attempts[item.mediaId] = attempt
            when {
                // The address may simply have expired: ask YouTube for a new one.
                online && attempt == 1 -> {
                    Streams.invalidate(item.mediaId)
                    player.prepare()
                }
                // Still refused: try the segmented stream instead of the direct file.
                online && attempt == 2 && uri?.host != "hls" -> {
                    val position = player.currentPosition
                    val fallback = item.buildUpon()
                        .setUri(Uri.parse("$SCHEME://hls/${item.mediaId}"))
                        .setMimeType(MimeTypes.APPLICATION_M3U8)
                        .build()
                    player.replaceMediaItem(index, fallback)
                    player.seekTo(index, position)
                    player.prepare()
                }
                // Give up on this song. Without a connection every song fails, so don't run through the queue.
                else -> {
                    failuresInARow++
                    if (failuresInARow < 3 && player.hasNextMediaItem()) {
                        player.seekToNextMediaItem()
                        player.prepare()
                    }
                }
            }
        }
    }

    /** History is written when a song really starts, not when it is merely selected. */
    private fun record() {
        val item = player.currentMediaItem ?: return
        if (recorded == item.mediaId) return
        recorded = item.mediaId
        val track = item.toTrack()
        val length = player.duration
        app.library.recordPlayed(if (track.duration <= 0 && length > 0) track.copy(duration = length / 1000.0) else track)
    }

    /** At the end of the queue, continue with the radio YouTube Music would play next. */
    private fun extendQueue() {
        if (!app.settings.value.autoplay || player.repeatMode != Player.REPEAT_MODE_OFF) return
        if (player.mediaItemCount == 0 || player.hasNextMediaItem()) return
        val seed = player.currentMediaItem ?: return
        if (seed.localConfiguration?.uri?.scheme != SCHEME || radioSeed == seed.mediaId) return
        radioSeed = seed.mediaId
        scope.launch {
            val related = runCatching { app.innertube.related(seed.mediaId) }.getOrDefault(emptyList())
            if (player.currentMediaItem?.mediaId != seed.mediaId || player.hasNextMediaItem()) return@launch
            val queued = (0 until player.mediaItemCount).mapTo(HashSet()) { player.getMediaItemAt(it).mediaId }
            val fresh = related.filter { it.id !in queued }.take(25)
            if (fresh.isEmpty()) radioSeed = null else player.addMediaItems(fresh.map { it.toMediaItem() })
        }
    }

    private fun scheduleSave() {
        handler.removeCallbacks(saver)
        handler.postDelayed(saver, 1500)
    }

    private fun saveQueue(now: Boolean = false) {
        runCatching {
            val count = player.mediaItemCount
            // Very long queues are trimmed around the current song to keep the file small.
            val from = (player.currentMediaItemIndex - 250).coerceAtLeast(0)
            val to = (from + 500).coerceAtMost(count)
            val saved = SavedQueue(
                tracks = (from until to).map { player.getMediaItemAt(it).toTrack() },
                index = (player.currentMediaItemIndex - from).coerceAtLeast(0),
                position = player.currentPosition.coerceAtLeast(0),
            )
            val text = json.encodeToString(SavedQueue.serializer(), saved)
            if (now) queueFile.writeText(text) else scope.launch(Dispatchers.IO) { runCatching { queueFile.writeText(text) } }
        }
    }

    /** Brings back what was playing last time, paused and without touching the network. */
    private fun restoreQueue() {
        val saved = runCatching { json.decodeFromString(SavedQueue.serializer(), queueFile.readText()) }.getOrNull() ?: return
        if (saved.tracks.isEmpty()) return
        player.setMediaItems(saved.tracks.map { it.toMediaItem() }, saved.index.coerceIn(0, saved.tracks.lastIndex), saved.position)
    }
}
