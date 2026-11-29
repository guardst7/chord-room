# Chordroom handoff

Updated November 29, 2026. Chordroom is an installable web app for guitar practice and music analysis. Microphone, shared audio, and local file analysis run in the browser. The working repository is `C:\Repos\chord-room`, with `master` as the current release branch. [Live app](https://guardst7.github.io/chord-room/) · [GitHub repository](https://github.com/guardst7/chord-room)

For the product decisions and source map, see [Design and architecture](DESIGN.md). For volunteer QA, share the [tester checklist](TESTING.md).

## Last verified feature release

GitHub Pages was verified serving `8f81914`, which added the guitar guide to the Circle of Fifths. The guide opened on the live site, and **Try G major on the wheel** selected G major. The preceding release, `cd84e79`, introduced the wheel. [Guitar guide commit](https://github.com/guardst7/chord-room/commit/8f81914f2c8acbd00895aeecf21b4f92ec0745b7) · [Circle of Fifths commit](https://github.com/guardst7/chord-room/commit/cd84e7950801192c49c97f0889e73239423eb4d0)

## Workspace

| Tool | What it does |
| --- | --- |
| Chord listener | Estimates guitar chords from the microphone or shared audio, shows possible fingerings and alternatives, and keeps an exportable local session history. Device audio is experimental for full mixes because it analyzes the combined notes. |
| Chord library | Shows chord tones and guitar fingerings, and plays the selected chord. |
| Scale library | Shows scales and modes, highlights each note during playback, maps notes across the guitar fretboard, and displays treble and bass key signatures and diatonic chords where applicable. |
| Circle of Fifths | Shows major and relative minor keys, shared signatures, and seven diatonic triads. The scale and chord controls open the respective libraries. **How to use the wheel** teaches I–IV–V, the sound of relative minor, and transposing a progression with a capo. |
| Key finder | Estimates major and minor keys using a live microphone or shared audio with 8, 20, 40, or 60 seconds of listening. The audio file mode analyzes a whole supported track locally and shows possible key changes. |
| Tuner | Uses the microphone to measure pitch and cents deviation. Choose automatic string detection or target a string in the current tuning. |
| Fret map | Plays tapped notes, supports simultaneous touch and chord building, and defaults to an upright neck on narrow portrait screens. |
| Capo helper | Converts an artist’s shapes and capo position into sounding chords, or suggests easier shapes and capo positions for a progression that stays in the same sounding key. |

On desktop, the tools have individual tabs. At widths up to 900 pixels, **Listen** contains Chord listener and Key finder, **Library** contains both libraries and the Circle of Fifths, **Fret map** opens directly, and **Tools** contains Tuner and Capo helper.

## Local development

Use Node.js 20 or newer. The app has no external runtime dependencies. Keep changes in `dist/`, which GitHub Pages publishes directly.

```powershell
Set-Location 'C:\Repos\chord-room'
npm.cmd start
```

Open `http://127.0.0.1:4173/` in Chrome or Edge. Use the local server for microphone and worker testing. Run `npm.cmd test` from the repository to check the recognition engine, generated voicings, and audio capture and resampling.

- [`dist/index.html`](dist/index.html) and [`dist/style.css`](dist/style.css) define the app views and responsive layout. [`dist/app.js`](dist/app.js) wires navigation, audio, playback, and the libraries.
- [`dist/engine.js`](dist/engine.js) holds shared music theory, detection, and synthesis. [`dist/worker.js`](dist/worker.js) and [`dist/capture.js`](dist/capture.js) handle off-main-thread analysis and live audio capture.
- [`dist/circle-of-fifths.js`](dist/circle-of-fifths.js), [`dist/fret-map.js`](dist/fret-map.js), and [`dist/capo.js`](dist/capo.js) handle their respective tools. The guitar guide copy lives in `dist/index.html`.
- [`dist/manifest.webmanifest`](dist/manifest.webmanifest) defines the installable app. [`dist/service-worker.js`](dist/service-worker.js) caches a complete release for offline use after a successful online visit.

## Publishing and verification

1. Push application commits to `master` with `git -C 'C:\Repos\chord-room' push origin master`.
2. Confirm the **Deploy Chordroom to GitHub Pages** workflow succeeds. It copies `dist/` into the Pages artifact and stamps the release commit into asset URLs and the offline cache name. When adding an offline module, keep its versioned import, the workflow’s release substitution, and the service worker’s precache list in sync. [GitHub Actions](https://github.com/guardst7/chord-room/actions) · [Pages workflow source](.github/workflows/pages.yml)
3. Refresh the live app and exercise the changed feature. For features inside a group, verify the compact navigation too. To verify an offline update, first load the new release online, then reopen with the network disabled.

If a deployed tab is missing, check Actions first. The original Circle of Fifths run failed with a missing `github-pages` artifact, and retrying that run reported duplicate artifacts. Starting a fresh **Run workflow** on `master` from the workflow page succeeded. [Successful recovery run](https://github.com/guardst7/chord-room/actions/runs/46235593826)

## QA and remaining checks

- The existing eight automated tests passed with the guitar guide. Chrome checks covered the wheel’s library links, keyboard navigation, touch at 320 pixels, guide scrolling and dismissal, and its G major example.
- The owner confirmed Key finder worked with a shared YouTube tab on a Windows laptop. Shared audio availability depends on the browser, OS, and selected source. For desktop tab capture, choose the music tab and enable tab audio in the browser picker.
- Real MP3 testing for whole-song analysis and phone and microphone checks for Key finder remain open. File analysis accepts browser-decodable audio up to 64 MB and 15 minutes. Codec support varies by browser, especially for WMA. Whole-song output shows estimates, including possible changes within the track.
