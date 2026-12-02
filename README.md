<p align="center">
  <img src="docs/icon.png" width="128" alt="Void icon">
</p>

<h1 align="center">void-music</h1>

<p align="center">
  Void is an open-source macOS music player for YouTube Music and local audio files.<br>
  Built with SwiftUI and AppKit. No API key, no Electron, no dependencies.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/platform-macOS%2014%2B-black" alt="macOS 14+">
  <img src="https://img.shields.io/badge/Swift-5.9-orange" alt="Swift 5.9">
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license">
  <img src="https://img.shields.io/badge/dependencies-none-brightgreen" alt="No dependencies">
</p>

<p align="center"><a href="https://mephistoggz.github.io/void-music/">Website and download</a> · <a href="#android">Android app</a> · <a href="README.tr.md">Türkçe</a></p>

![Void home screen](docs/screenshots/home.png)

<details>
<summary>Watch the 30-second tour of the previous Nocturne release</summary>

<p align="center">
  <a href="docs/promo.mp4"><img src="docs/promo.gif" width="720" alt="Void promo video"></a><br>
  <sub>30-second tour of the previous Nocturne version. <a href="docs/promo.mp4">Watch it with sound</a>.</sub>
</p>
</details>

## Features

- **Search all of YouTube** from a native search field. Results appear as native rows; nothing opens in a browser.
- **Explore and Charts** as native pages: new releases, moods and genres, trending tracks, top charts and top artists for your region.
- **Playlists from YouTube Music**
  - Sign in once inside the app and your library playlists (including Liked Music) are copied over and refreshed automatically.
  - Or paste any public playlist or album link (⌘L) to import it as a local playlist.
  - While signed in, changes go back to your account: favorites become likes, and you can add, remove and reorder tracks in account playlists or create a new one.
- **Time-synced lyrics.** Click the artwork to open Now Playing; the current line is highlighted and follows the song. Click a line to jump to it.
- **Background playback.** Music keeps playing when the app is hidden, minimized or the video is hidden.
- **Local audio files.** Import anything macOS can play (⌘O). Tags, artwork and duration are read with AVFoundation.
- **Library.** Favorites, playlists, drag and drop, albums and artists, listening history, recent searches. Stored locally in SQLite.
- **Players.** Bottom bar, expanded Now Playing, Mini Player (⇧⌘M), media keys, Now Playing in Control Center, Dock menu and Touch Bar.
- **Customization.** English and Turkish interface, light and dark appearance, your own background image.

| Explore | Charts |
| --- | --- |
| ![Explore page](docs/screenshots/explore.png) | ![Charts page](docs/screenshots/charts.png) |

## Android

Void also has a native Android app. Its source is in [void-mobile](https://github.com/mephistoggz/void-mobile). It is written in Kotlin with Jetpack Compose and designed for a phone instead of being a copy of the Mac window. The interface is in English and Turkish.

<p align="center">
  <img src="docs/screenshots/android/home.png" width="19%" alt="Void for Android: home screen with the adaptive theme">
  <img src="docs/screenshots/android/player.png" width="19%" alt="Void for Android: now playing">
  <img src="docs/screenshots/android/playlist.png" width="19%" alt="Void for Android: a playlist">
  <img src="docs/screenshots/android/library.png" width="19%" alt="Void for Android: library">
  <img src="docs/screenshots/android/themes.png" width="19%" alt="Void for Android: choosing a theme on first launch">
</p>
<p align="center">
  <img src="docs/screenshots/android/equalizer.png" width="19%" alt="Void for Android: equalizer">
  <img src="docs/screenshots/android/sound.png" width="19%" alt="Void for Android: sound settings">
  <img src="docs/screenshots/android/sleep.png" width="19%" alt="Void for Android: sleep timer">
  <img src="docs/screenshots/android/crop.png" width="19%" alt="Void for Android: cropping a playlist cover">
</p>

**Download:** [Void.apk](https://github.com/mephistoggz/void-mobile/releases/latest/download/Void.apk) (Android 8.0 or later, 12 MB). Open the file on the phone and allow the installation when Android asks. The app tells you when a newer version is here.

- **Search, Explore and Charts** without an API key: songs, playlists, artists and albums.
- **Background playback.** Music keeps playing with the screen off, with notification, lock-screen, headset and Bluetooth controls, a home-screen widget and Android Auto.
- **Downloads.** Save songs and whole playlists for offline listening.
- **YouTube Music account.** Sign in once and your playlists and liked songs sync both ways. A playlist made in the app is made on YouTube Music too, and deleting one removes it there after a warning.
- **Two themes.** Normal is black and white like the icon. Adaptive slowly takes its colours from the cover of the song that is playing.
- **Playlists.** Give a playlist a cover of your own, crop it, and drag playlists and the songs inside them into any order.
- **Sound.** A five-band equalizer with presets, volume normalization and a crossfade between songs.
- **Sleep timer.** Stops the music after a set time or at the end of the song, fading it out first.
- **Library.** Favourites, history, recently played lists and songs on Home, audio files from the phone, and synced lyrics from LRCLIB.

The Android app works differently from the Mac app. It plays the audio stream directly (through [NewPipeExtractor](https://github.com/TeamNewPipe/NewPipeExtractor)) instead of the embedded YouTube player, and it can download. That is against YouTube's terms of service, so the app cannot be on Google Play, it is installed as an APK, and it can stop working when YouTube changes something.

To build the APK yourself you need JDK 21 and the Android SDK:

```sh
git clone https://github.com/mephistoggz/void-mobile.git
cd void-mobile
./gradlew :app:assembleRelease
```

See [Void Mobile README](https://github.com/mephistoggz/void-mobile#readme) for signing, tests and the layout of the code.

## Requirements

- macOS 14 (Sonoma) or later, Apple Silicon or Intel
- Xcode Command Line Tools (Swift 5.9 or later) to build

## Install

1. Download `Void.dmg` from the [latest release](https://github.com/mephistoggz/void-music/releases/latest).
2. Open it and drag Void into Applications.
3. The app is signed ad hoc and not notarized. On first launch, right-click the app and choose Open, or allow it in System Settings → Privacy & Security.

## Build from source

```sh
git clone https://github.com/mephistoggz/void-music.git
cd void-music
./Scripts/release.sh
open dist/Void.app
```

`release.sh` builds a universal app, signs it ad hoc and writes `dist/Void.app` and `dist/Void.dmg`. The app is not notarized, so Gatekeeper may ask for confirmation on first launch.

For development:

```sh
swift build
swift test --no-parallel --disable-xctest -Xswiftc -gnone
```

The interface language switch only works in the packaged app, because the translations live in the app bundle.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| ⌘F | Search |
| ⌘L | Add a YouTube link (song, playlist or album) |
| ⌘O | Import audio files |
| ⌘N | New playlist |
| Space | Play / pause |
| ⌘→ / ⌘← | Next / previous track |
| ⇧⌘M | Mini Player |

## How it works

| Part | Source |
| --- | --- |
| Search, Explore, Charts, playlist import | The keyless endpoints the YouTube and YouTube Music websites use themselves |
| Playback of YouTube tracks | The official YouTube embedded player, hosted inside the main window |
| Account playlists | Your own YouTube Music session, signed in inside the app; cookies stay in WebKit's store on your Mac |
| Lyrics | [LRCLIB](https://lrclib.net); only the track title and artist are sent |
| Local files | AVFoundation |

There is no bundled server and no analytics. The library lives in `~/Library/Application Support/NOCTURNE`.

## Limitations

- YouTube tracks need an internet connection; Void does not download or store YouTube audio.
- Ads, quality, region locks and embedding permissions are decided by YouTube. Some videos cannot be played in an embedded player.
- The search and browse endpoints are not an official API and can change without notice.
- Lyrics are not available for every song, and timing can drift when the video differs from the album recording.
- Private playlists need the in-app sign-in.
- Deleting or renaming an account playlist is not sent to YouTube Music, and local playlists and local files stay on your Mac.

## Project layout

| File | Purpose |
| --- | --- |
| `Session.swift` | Playback state, queue, library changes |
| `InlinePlayer.swift` | Embedded YouTube player |
| `RecordingSearch.swift`, `Browse.swift` | Search, Explore, Charts, playlist pages |
| `MusicAccount.swift`, `AccountSync.swift` | YouTube Music sign-in and playlist sync |
| `Lyrics.swift` | Synced lyrics |
| `Library.swift` | Models and SQLite storage |
| `MainWindow.swift`, `CatalogView.swift`, `Components.swift`, `Sheets.swift` | Interface |
| `Resources/tr.lproj` | Turkish translation |

## Contributing

Issues and pull requests are welcome. To add a language, copy `Resources/tr.lproj/Localizable.strings`, translate the right-hand side and add the language code to `CFBundleLocalizations` in `Resources/Info.plist`.

## Disclaimer

Void is an independent project. It is not affiliated with, endorsed by or sponsored by Google, YouTube or Apple. YouTube and YouTube Music are trademarks of Google LLC. Use it in line with the terms of the services you connect to.

## License

[MIT](LICENSE) © 2026 Mephistoggz

The Android app in `void-mobile` is licensed separately under [GPL-3.0](https://github.com/mephistoggz/void-mobile/blob/main/LICENSE), because it links NewPipeExtractor. The parts it takes from the Mac app stay under MIT (see [NOTICE](https://github.com/mephistoggz/void-mobile/blob/main/NOTICE)).

Promo video music: “Megasong” by SdiviHall, public domain (CC0), from [OpenGameArt](https://opengameart.org/content/megasong).

---

<sub>Keywords: macOS YouTube Music client, native YouTube Music player for Mac, SwiftUI music player, YouTube Music desktop app, synced lyrics, mini player, Touch Bar, open source.</sub>
