# Chordroom

Chordroom is a free guitar practice app for phones, tablets, and computers. Use it to identify a chord, find the key of a song, tune your guitar, or explore what to play next. Audio analysis runs on your device. [Open Chordroom](https://guardst7.github.io/chord-room/)

Chord Room is free to download, install and use for noncommercial purposes. The source code is publicly available, but modification, redistribution and commercial exploitation are not authorized under the PolyForm Strict License 1.0.0. See [LICENSE](LICENSE) for the full license terms.

## Start practicing

Open the live app and choose a tool. For microphone input, allow access when your browser asks, then play close to the mic and let the chord or note ring. For a song playing in another tab, choose **Device audio** in Key finder and enable audio in the browser’s sharing picker. Desktop Chrome and Edge are good starting points for tab audio. For a song you have saved, choose **Audio file** and then **Analyze whole song**.

| Tool | What you can do |
| --- | --- |
| Chord listener | Identify chords through the microphone or from shared audio. See likely names, notes, and a suggested guitar fingering. |
| Chord library | Start with a familiar fingering and hear it played. Open **Other shapes** for variations, compact shapes, and barre chords. |
| Scale library | Explore scales and modes, follow highlighted notes during playback, and see the fretboard, key signature, and chords where applicable. |
| Circle of Fifths | Find relative keys and chords in a key. Open **How to use the wheel** for three guitar exercises. |
| Key finder | Estimate the key from the mic, shared audio, or a local track. Use a longer listening time when the live estimate is unclear. |
| Tuner | Tune one string at a time with a live pitch meter. |
| Fret map | Tap the neck to hear notes or build a chord. The board turns upright on narrow portrait screens. |
| Capo helper | Convert the shapes an artist plays into sounding chords, or find a capo position that gives you easier shapes in the same key. |

On compact screens, use **Listen**, **Library**, **Fret map**, and **Tools** to find the corresponding tabs.

## Install and use offline

Open the app online first. If your browser offers **Install** or **Add to Home Screen**, use it to launch Chordroom as a standalone app. Once the app has cached a complete release, you can reopen it offline. Shared audio still needs a source your device can play and your browser can share.

Chord and key results are estimates. A clean guitar strum gives the chord listener a clearer signal than a busy mix. Local audio files must be decodable by your browser and can be up to 64 MB and 15 minutes long. Chordroom stores chord history in the browser and lets you export it as JSON.

## Run locally

With Node.js 20 or newer installed, run the app from the repository root in PowerShell.

```powershell
npm.cmd start
```

Open `http://127.0.0.1:4173/` in Chrome or Edge. On Windows, you can also double-click `Start Chordroom.cmd`. Run `npm.cmd test` to check the recognition engine, guitar voicings, and audio capture.

## Project documentation

- [Design and architecture](DESIGN.md) explains the project decisions and how the main pieces fit together.
- [Tester checklist](TESTING.md) gives volunteers concrete checks and an issue report template.
- [Maintainer handoff](HANDOFF.md) covers release history, deployment, and the remaining checks.
