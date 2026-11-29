# Chordroom tester checklist

Open Chordroom on the device you actually use to practice. Record the device, operating system, browser, and whether you used the browser tab or the installed app. Start with the quick checks, then try the audio and offline checks that fit your setup. [Open Chordroom](https://guardst7.github.io/chord-room/)

Mark each check **Pass**, **Issue**, **Unavailable**, or **Skipped**. For device sharing, note whether the browser offered audio in its sharing picker.

## Quick checks

| Check | Try this | What to look for |
| --- | --- | --- |
| Chord library | Open G major, then try its four-finger and barre versions in **Other shapes**. Play each preview. | The default is `3 2 0 0 0 3` from low to high. Selecting another shape changes the diagram and plays that shape. |
| Scale library | Open G major, play the scale, and scroll to the fretboard. | Note highlights move with playback. The signature shows F♯ on the treble and bass staves. String 1 is at the top of the fretboard. |
| Circle of Fifths | Open **How to use the wheel**, then choose **Try G major on the wheel**. | The guide closes and the wheel selects G major, with E minor and F♯ shown. The scale button and chord choices open the expected library entries. |
| Fret map | Open it in portrait, then turn your phone sideways. Tap a note and try **Build a chord**. | The board is upright on a narrow portrait screen. Notes play on tap, and chord mode can hold and play several notes. |
| Capo helper | Enter `A E F#m D` as sounding chords and allow suggestions through at least fret 2. | Among the choices, look for capo fret 2 with shapes `G D Em C`. The sounding progression stays in A. |
| Navigation | On a phone, open **Listen**, **Library**, and **Tools**. On desktop, scan the tabs. | Each tool is reachable and the labels fit the screen. |

## Audio and offline checks

| Check | Try this | What to look for |
| --- | --- | --- |
| Chord listener via mic | In a quiet room, strum a known open chord such as G or Em and let it ring. | The chord appears among the results. **Stop listening** releases the mic. |
| Tuner | Pluck one open string, let it ring, and try both automatic detection and a manual string target. | The detected note and sharp or flat direction agree with what you expect. |
| Key finder via mic | Play a short progression in a known key near the mic, such as G–C–D–G. Try a longer listening time if the estimate is unclear. | An estimate appears and the expected key ranks among the candidates. Record other candidates too. |
| Key finder via shared audio | On desktop, play music of a known key in another tab. Choose **Device audio**, click **Start listening**, and share that tab with audio enabled. | The input meter moves and the app estimates the key. End sharing and check that listening stops. |
| Whole-song MP3 | Choose **Audio file**, select a known-key MP3, and click **Analyze whole song**. Try canceling and starting again. | Progress appears, analysis can be restarted, and the result gives a key estimate. Record the track length, expected key, and any reported changes. |
| Offline | Load the app online. Install it if offered, then disconnect and reopen it. Try the wheel and a chord preview. | The app opens, the wheel responds, and the preview plays. Reconnect and refresh afterward if you’re checking a new release. |

## Report an issue

Copy and fill this in. A short description of the audio source and the point in the song is usually enough to reproduce a key or chord issue.

```text
Device and operating system:
Browser and version:
Browser tab or installed app:
Tool and audio source:
Steps I took:
Expected result:
Actual result or error message:
How often it happens:
```
