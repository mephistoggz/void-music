<p align="right"><b>English</b>　·　<a href="README.tr.md">Türkçe</a></p>

<h1><img src="docs/readme/void-music-adaptive.png" width="100%" alt="Void Music for Windows and macOS"></h1>

<p align="center">Your YouTube Music library, synced lyrics and listening recap in one window.</p>

<p align="center">
  <a href="https://github.com/mephistoggz/void-music/releases/latest/download/Void-Music-Setup.exe"><img width="238" src="docs/readme/windows-adaptive.svg" alt="Download for Windows x64"></a>
  <a href="https://github.com/mephistoggz/void-music/releases/latest/download/Void.dmg"><img width="238" src="docs/readme/macos-adaptive.svg" alt="Download for Mac, Intel and Apple Silicon"></a>
  <a href="https://github.com/mephistoggz/void-mobile"><img width="238" src="docs/readme/android-adaptive.svg" alt="Open the Void Mobile Android repository on GitHub"></a>
</p>
<p align="center"><a href="#installation">Installation</a> &nbsp;·&nbsp; <a href="https://github.com/mephistoggz/void-music/releases/latest">Release&nbsp;notes</a> &nbsp;·&nbsp; <a href="#build-from-source">Build&nbsp;from&nbsp;source</a></p>

<img src="docs/screenshots/home.png" width="100%" alt="Void Music home with a daily mix, featured song, suggested tracks and most-played artists">

## Start with a song

Search for a song, artist or playlist. Click the lyrics to follow along, jump to a line or translate it on your device. **Adaptive** takes its colors from the current album cover.

| Your library | Discover |
| --- | --- |
| [![Playlists and downloads](docs/screenshots/archive.png)](docs/screenshots/archive.png) | [![Browse releases and moods](docs/screenshots/explore.png)](docs/screenshots/explore.png) |
| Reorder playlists, crop a cover or bring a playlist over from Spotify. Playlist edits sync to YouTube Music. Custom artwork stays on this device. | Explore new releases and recommendations shaped by the tracks you play. Sign in and select the YouTube channel you use for music. |

## Your listening recap

Choose this month, the current year or all time. Guess your busiest hour, flip through your top artists and save a shareable card. Recaps use listening time recorded on this device.

<p align="center"><a href="docs/screenshots/quiz.png"><img width="32%" src="docs/screenshots/quiz.png" alt="Interactive recap question"></a> <a href="docs/screenshots/artist.png"><img width="32%" src="docs/screenshots/artist.png" alt="Top artist card"></a> <a href="docs/screenshots/hours.png"><img width="32%" src="docs/screenshots/hours.png" alt="Hourly listening chart"></a></p>

## Installation

- **Windows x64** — Run the installer and choose the installation folder. This build has no publisher certificate.
- **macOS** — Open the DMG and drag **Void Music** into Applications. The universal app is ad hoc signed and has no Apple notarization.

**Moving from v1.6?** Version 1.7 is a new Electron and React app. Keep the [older Mac version](https://github.com/mephistoggz/void-music/releases/tag/v1.6) if you still use local audio files. Its local library and sign-in do not migrate. In 1.7, use the top-right sign-in button for your YouTube Music library. Existing Void Desktop profiles on the same computer are reused.

<details>
<summary><b>Playback, downloads and privacy</b></summary>

- Under Settings → Equalizer, turn on Smart Mix to prepare the next song near the end of the current one. If the next stream is slow to load, playback falls back to a regular track change.
- Only download music you have permission to save. Availability varies by track and region. Downloads stay on the computer, including after sign-out.
- Automatic lyric lookup sends the track title and artist to LRCLIB. You can disable it in Settings. Translation uses local Mozilla language packs after the initial download. Automatic translation can miss figurative meanings.
- The embedded player depends on the YouTube Music web interface. Changes to that service can affect playback or sync. Screenshots use sample listening history.

</details>

## Build from source

Use Node.js 24 and pnpm 11.25. The tools step downloads the pinned yt-dlp helpers and verifies their SHA-256 hashes.

```sh
pnpm install --frozen-lockfile
pnpm tools
pnpm test
pnpm start
```

Run `pnpm pack:win` for Windows x64 or `pnpm pack:mac` on macOS for a universal DMG. After building, use `node tests/stream-mix.mjs` to exercise two streams with synthetic audio.

[GPL-3.0](LICENSE) · [Credits and third-party notices](NOTICE) · [Design reference by Shakuro](https://dribbble.com/shots/22791298-Music-Streaming-Website) · [Security](SECURITY.md)

Void Music is an independent project. It is not affiliated with YouTube, Google or Spotify.
