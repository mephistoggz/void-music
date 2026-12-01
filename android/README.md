# Void for Android

A native Android version of [Void](https://github.com/mephistoggz/void-music) (formerly Nocturne),
the macOS music player by Burak Sarıkaya that lives in the root of this repository. Written in
Kotlin with Jetpack Compose; nothing is shared with the Swift code, but the data model, the
YouTube Music parsing and the feature set follow it.

## What it does

- Search without an API key (songs, playlists, artists, albums), Explore and Charts.
- Plays the audio of YouTube tracks directly, in the background and with the screen off, with
  notification, lock-screen and headset controls.
- Downloads songs and whole playlists for offline listening.
- Local library: playlists, favourites, history, audio files from the phone.
- Optional YouTube Music sign-in: your playlists and liked songs sync both ways.
- Synced lyrics from LRCLIB, light and dark, Turkish and English.
- Two themes: Normal (black and white, like the icon) and Adaptive, which slowly takes its colours from the cover of the song that is playing.
- Playlists from the phone and from the account in one list that can be dragged into any order; songs inside a playlist can be dragged too.
- A picture of your own as a playlist's cover (kept on the phone).
- When signed in, a playlist made in the app is made on YouTube Music too, and deleting one removes it there after a warning.

It is distributed as an APK only. Taking audio straight from YouTube is against YouTube's terms,
so it cannot go on Google Play, and it can stop working when YouTube changes something; updating
NewPipeExtractor in `app/build.gradle.kts` is the usual fix.

## Building

Needs JDK 21 and the Android SDK (platform 35, build-tools 35). Point `local.properties` at the
SDK with `sdk.dir=...`, then:

    ./gradlew :app:assembleRelease          # app/build/outputs/apk/release/app-release.apk
    ./gradlew :app:testDebugUnitTest        # parser, download and service tests
    ./gradlew :app:testDebugUnitTest -Plive # also calls the real services
    ./gradlew :app:testDebugUnitTest -Pshots --tests '*ScreensTest*'   # screenshots in app/build/shots

A release build is signed with the key described in `signing/signing.properties` when that file
exists (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`); otherwise it gets the debug key.
Keep the same key for every release, or Android will refuse to install an update over the old one.

## Layout

- `data/`: models, the library (one JSON file written atomically), settings, account sync, local audio.
- `net/`: YouTube Music client and parsers, stream addresses (NewPipeExtractor), lyrics, links.
- `playback/`: the Media3 playback service and the UI's connection to it.
- `download/`: the download queue and its foreground service.
- `ui/`: Compose screens, themes and strings.

## Licence

GPL-3.0 (see `LICENSE`), because it links NewPipeExtractor. Parts ported from the macOS app are
MIT, © Burak Sarıkaya (see `NOTICE`).
