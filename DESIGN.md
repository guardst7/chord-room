# Chordroom design and architecture

Chordroom is a guitar practice companion. A player should be able to identify a sound, understand how it relates to the key or fretboard, and get back to playing with a shape they can hear and try. The app runs in a browser or as an installed web app on a phone, tablet, or computer.

## Design decisions

### Keep practice tools connected

Chord library and Scale library are the places to inspect and hear a chord or scale. Key finder, Scale library, and Circle of Fifths share chord-in-key calculations and open chord results in Chord library. The wheel also opens the corresponding scale. This keeps names, note spelling, and fingerings consistent as a player moves through a practice session. The guitar guide lets the player follow an example directly to G major on the wheel.

### Give each audio source a clear purpose

- **Microphone** supports a nearby guitar or speaker. Chord listener works best with a clean strum, and Tuner expects one string at a time.
- **Shared audio** lets players analyze music from a browser tab or an audio-capable screen source. YouTube practice uses the browser’s sharing picker and the tab’s audio. Availability depends on the browser, operating system, and selected source.
- **Local file** lets Key finder analyze a whole track silently. The browser’s decoder determines which files work. To limit memory and processing time, whole-song analysis accepts files up to 64 MB and 15 minutes long.

Live chord, pitch, and key readings are estimates. Show useful alternatives where the evidence is ambiguous. Mixed audio can produce combined pitch classes from several instruments. Chord listener’s template match describes how closely the observed pitches fit a template. Longer listening can give Key finder more musical context, and whole-song analysis can surface possible key changes.

### Fit the way people hold their devices

Desktop widths expose the individual tools. At 900 pixels and below, related tools live in **Listen**, **Library**, and **Tools**. **Fret map** stays directly accessible and uses an upright fretboard at widths up to 600 pixels in portrait orientation. Touch and keyboard interaction both matter for the wheel and fretboard. When adding a tool, check whether it fits an existing group and test the result at narrow widths.

### Keep hosting simple and audio local

GitHub Pages serves the static app with HTTPS. The browser captures, decodes, analyzes, and plays audio. The app uses local storage for a limited history of chord names, notes, and timestamps, and remembers the last tool used in each navigation group. The installable shell supports practice when connectivity is intermittent. Live microphone or shared input still depends on browser permission and device support.

## Architecture

### Audio and results

```mermaid
flowchart LR
    Mic["Microphone"] --> Worklet["AudioWorklet capture"]
    Shared["Shared tab or system audio"] --> Worklet
    Worklet --> Live["Live analysis worker"]
    Live --> Results["App UI and results"]
    File["Local audio file"] --> Decode["Browser decode and mono mix"]
    Decode --> Scan["Whole-song analysis worker"]
    Scan --> Results
    Theory["Shared engine"] -.-> Live
    Theory -.-> Scan
    Theory -.-> Results
```

1. **Live input.** `app.js` starts the browser permission flow. `capture.js` mixes the incoming channels, filters and downsamples to 12 kHz, and emits 8,192-sample frames every 1,024 samples. The graph stays silent. `app.js` dispatches frames to `worker.js` and renders the applicable chord, key, or tuner result.
2. **Whole-song input.** `app.js` reads the selected file, decodes it via `OfflineAudioContext` at 12 kHz, mixes to mono, and transfers the sample buffer to a dedicated worker using the same `worker.js` entry point. The worker sends progress, key candidates, and possible changes. Canceling or switching tools terminates that job’s worker.
3. **Session lifecycle.** Live messages carry a generation ID so results from a stopped session can be ignored. Transitioning to a different tool releases capture. Browser-tab visibility changes stop microphone capture and playback. Explicit device sharing can continue while you switch to the music tab.
4. **Music theory and playback.** `engine.js` supplies pitches, guitar voicings, scales, key signatures, diatonic chords, and synthesized playback. Tool modules render their own controls and pass users into the shared libraries when applicable.

### Source map

| Location | Responsibility |
| --- | --- |
| [`dist/index.html`](dist/index.html) and [`dist/style.css`](dist/style.css) | Workspace, tools, guide copy, responsive layout, and dialogs |
| [`dist/app.js`](dist/app.js) | Tab state, audio and playback lifecycle, results, library routing, and local history |
| [`dist/capture.js`](dist/capture.js) | AudioWorklet capture, filtering, downsampling, and frame delivery |
| [`dist/worker.js`](dist/worker.js) and [`dist/engine.js`](dist/engine.js) | Worker dispatch and shared analysis, theory, and synthesis |
| [`dist/guitar-shapes.js`](dist/guitar-shapes.js) | Familiar standard-tuning fingerings, alternatives, and pitch mapping for the selected shape |
| [`dist/circle-of-fifths.js`](dist/circle-of-fifths.js), [`dist/fret-map.js`](dist/fret-map.js), and [`dist/capo.js`](dist/capo.js) | Wheel and guitar guide interactions, interactive fretboard, and capo calculation and UI |
| [`dist/manifest.webmanifest`](dist/manifest.webmanifest) and [`dist/service-worker.js`](dist/service-worker.js) | Installation metadata and offline app shell |
| [`server.mjs`](server.mjs) and [`test/`](test/) | Local HTTP server and automated engine and capture tests |

### Release and offline cache

The Pages workflow copies `dist/` and replaces `CHORDROOM_RELEASE` with the Git commit SHA in the files that use it. That ties the HTML, JavaScript imports, worker and worklet URLs, and precache to a specific release. The service worker precaches that release before activating, then removes older Chordroom caches. Navigations try the network first and use the cached page when offline. Versioned assets use the cache when available.

When adding a module that should work offline, check its versioned imports, add it to the precache list, and include it in the workflow’s SHA substitution if the module contains `CHORDROOM_RELEASE`. Verify both an online update and an offline reopen. [Pages workflow](.github/workflows/pages.yml) · [Deployment and recovery](HANDOFF.md#publishing-and-verification) · [Tester checklist](TESTING.md)
