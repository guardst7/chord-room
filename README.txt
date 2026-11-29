CHORDROOM
Browser-local guitar chord recognition, version 1.0

GET STARTED
Use the hosted HTTPS site, or install Node.js 20+ and run:
  npm start
Open http://127.0.0.1:4173 in current Chrome or Edge.
Do not open index.html directly: microphone and worker access need HTTP(S).
No dependency installation, API key, or audio service is required.

Click Start listening and allow microphone access. The OS default microphone
is used. Strum near the mic and let the chord ring for about a second.
Stop listening releases the microphone. Hidden tabs stop capture automatically.
Try a demo plays a generated progression through the same detection worker,
with the microphone off. Demo results are not stored in session history.

FEATURES
43 chord qualities across 12 roots (516 full pitch-class templates), estimated
bass/slash names, detected pitches, alternate matches, generated fret diagrams,
standard and alternate/custom six-string tunings, sharp/flat spelling, response
speed and noise gate controls, local session history and JSON export.
No external runtime dependencies or analytics; no microphone audio is uploaded.
Session history stores names, notes and timestamps in localStorage (100 entries).

RECOGNITION LIMITS
This is a working personal-use release candidate, not a validated claim of
production accuracy. Tests use generated guitar-like sounds, not your actual
guitar/mic. There is no trained guitar source-separation model. When singing or
other music is audible, the detector sees the combined notes. Strong distortion,
missing fundamentals, omitted chord tones, fast transitions, low signal level,
and dense mixes can confuse it. It cannot recognize every possible chord.
Template match is a heuristic fit score, NOT an accuracy probability.
Alternate tunings affect generated diagrams; detection is based on audio notes.
Pitch analysis assumes approximately equal temperament and A=440 Hz, and
estimates fundamentals from C2 through E6. Very low alternate tunings and large
reference-pitch offsets are outside its intended range. Extended templates
require all their pitch classes; many common guitar voicings omit some tones.
Generated diagrams show one possible shape, not the fingering you actually
played. Check stretches and barres for physical playability.

ARCHITECTURE
Static HTML/CSS/ES modules. AudioWorklet captures mono input, filters before
downsampling to 12 kHz, and supplies 8192-sample windows every 1024 samples.
Worker performs Hann-window FFT, spectral peak estimation, sparse harmonic
dictionary fitting with nonnegative coordinate descent, pitch-class scoring,
and chord ranking. Main thread stabilizes readings and updates the UI.
The 683 ms window plus stability/hardware latency usually means approximately
0.7-1.3 seconds before a settled reading; actual latency varies by device.

VERIFY
  npm test
Tests cover all template pitch sets, equivalent chord naming, silence/noise
rejection, synthetic guitar fixtures, voicing pitch membership, and microphone
capture/resampling at 44.1/48/96 kHz. These do not establish real-world accuracy.
Browser QA checks the demo, library, alternate tunings, controls, responsive
layout, cancellation, and permission errors. Live accuracy needs user testing.

DEPLOY
Host dist/ at an HTTPS origin. Keep all files on the same origin and serve .js
with a JavaScript MIME type. The browser must permit microphone access for this
origin. If embedding the app, the host must allow microphone access in its
Permissions-Policy and iframe allow attribute. Opening the HTTPS URL directly
in Chrome or Edge is recommended if an embedded browser cannot capture audio.
server.mjs is a loopback-only development server, not an internet-facing server.

The analysis design uses standard harmonic/pitch-class techniques. Background:
https://essentia.upf.edu/reference/std_HPCP.html
Browser microphone requirements:
https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
