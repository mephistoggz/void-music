<p align="center"><img src="docs/icon.png" width="96" alt="Void"></p>

<h1 align="center">Void Music</h1>

<p align="center">YouTube Music and the audio files on your Mac, in one library. Open Mini Player and follow the lyrics as each line plays.</p>

<p align="center"><strong><a href="https://github.com/mephistoggz/void-music/releases/latest/download/Void.dmg">Download for macOS (DMG)</a></strong> &nbsp;·&nbsp; macOS 14+ · Intel &amp; Apple Silicon</p>

<p align="center"><a href="https://github.com/mephistoggz/void-music/releases">Release notes</a> · <a href="https://github.com/mephistoggz/void-mobile">Android app</a> · <a href="https://mephistoggz.github.io/void-music/">Website</a> · <a href="README.tr.md">Türkçe</a></p>

<p align="center">
  <a href="https://mephistoggz.github.io/void-music/promo.mp4"><img src="docs/promo.gif" width="720" alt="Animated preview of the Mac app"></a><br>
  <sub><a href="https://mephistoggz.github.io/void-music/promo.mp4">Watch the 30-second video with sound</a> · Mac demo, filmed as Nocturne</sub>
</p>

## Getting started

1. Download [Void.dmg](https://github.com/mephistoggz/void-music/releases/latest/download/Void.dmg), open it and drag Void into Applications.
2. Launch Void. The app is signed ad hoc. If macOS asks for approval, open **System Settings → Privacy & Security**.
3. Press **⌘F** to find music, **⌘L** to paste a YouTube link or **⌘O** to import audio from your Mac.

## Your library

- **Find your next track.** Search YouTube, browse new releases by mood or genre in Explore, or open Charts for regional rankings. Home suggests songs and playlists based on recent listening.
- **Bring your own library.** Import local audio with its tags and cover art, paste a public playlist or album link, or import playlist CSV files from Google Takeout. Local tracks stay in their original folders.
- **Organize playlists.** Drag tracks into lists, reorder songs and crop custom covers. Favourites, albums, artists and listening history live in your Mac library.

## The player

- **Follow a song.** Click the artwork to open Now Playing. Synced lyrics highlight the current line. Click a line to seek to it. Lyrics come from LRCLIB when available.
- **Keep the music close.** Switch to Mini Player, shuffle or repeat the queue, or use media keys, Control Center, the Dock menu and Touch Bar. Playback continues when you hide the window.
- **Make it yours.** Choose a light or dark appearance, set a background image and switch between English and Turkish.

### Library, Explore and Charts

![Void library on macOS](docs/screenshots/home.png)

| Explore | Charts |
| --- | --- |
| ![Explore](docs/screenshots/explore.png) | ![Charts](docs/screenshots/charts.png) |

## Account and playback

To sync playlists and likes, open **Settings → Google account → Sign in to YouTube Music**. Void refreshes your library at launch and every 30 minutes while open. With this session you can create playlists, edit track order and sync favourites. Removing an account playlist prompts you to confirm whether it will be deleted from your account or removed from your saved library.

YouTube tracks stream through its official embedded player and need an internet connection. Ads, regional availability and embedding permissions depend on YouTube. Local files play through AVFoundation. Your library is stored in SQLite on your Mac, and session cookies stay in WebKit.

## Keyboard shortcuts

| Keys | Action |
| --- | --- |
| ⌘F | Search |
| ⌘L | Add song, playlist or album link |
| ⌘O | Import local audio |
| ⌘N | Create playlist |
| Space | Play or pause |
| ⌘→ / ⌘← | Next or previous track |
| ⇧⌘M | Open Mini Player |

## Development

<details>
<summary>Show build, test and release instructions</summary>

On macOS 14 or later, install Xcode Command Line Tools with Swift 5.9 or later.

```sh
git clone https://github.com/mephistoggz/void-music.git
cd void-music
swift build
swift test --no-parallel --disable-xctest -Xswiftc -gnone
./Scripts/release.sh
open dist/Void.app
```

The release script packages a universal app and writes `dist/Void.dmg`. Use the packaged app to test language switching. The [Swift sources](Sources/VoidPlayer) cover the library, playback, account sync and interface.

</details>

## Licence and credits

[MIT](LICENSE) · Independent project by Mephistoggz. The promo features “Megasong” by SdiviHall (CC0). [OpenGameArt](https://opengameart.org/content/megasong)
