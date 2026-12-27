# Clavelune

An Android app that teaches you piano (formerly *Piano Pas à Pas*). It follows what you play on your real piano, through the microphone or a USB‑C cable, and picks songs that match your level.

**[Download the APK](https://github.com/Drastix235/piano-pas-a-pas/releases/latest/download/Clavelune.apk)** (less than 1 MB, Android 8 or later)

> The app interface is in French. Version 2.2 has been tested on a PC only (simulated players and simulated phone-microphone sound), not yet on a physical phone or with a real USB keyboard: bug reports are welcome.

![Falling notes and keyboard](docs/game.png)

| Home | Library | Song page | Coach |
| --- | --- | --- | --- |
| ![Home screen](docs/home.png) | ![Song library](docs/library.png) | ![Song page](docs/song.png) | ![Coach](docs/coach.png) |

## Features

- **The music goes back when you miss a note**: playback rewinds a couple of beats and tries again. After three misses it stops on that note and waits for you. You can also play in *wait* mode, or straight through in *concert* mode.
- **615 songs, each in 3 levels**: Easy, Medium and Hard, sorted by difficulty from 1 to 10. Classical, ragtime, folk, old standards, Christmas, and tunes heard in video games.
- **Left hand, right hand or both** for every song.
- **Listens to your piano**: recognises several notes at once, chords included. Before rewinding, the app double-checks whether the "missed" key is actually sounding.
- **USB‑C keyboards**: plug in a MIDI keyboard and the app switches to it by itself, then back to the microphone when you unplug it.
- **On-device AI that learns your level**: a small recurrent neural network re-reads your past runs, predicts how well you would play any song at any speed, and uses that to pick songs and speeds. It runs offline and was trained on simulated players.
- **Shelves**: video games, films, famous intros, classical, ragtime, folk, Christmas. Well-known copyrighted titles are listed by name only, never included: import your own MIDI file and it takes its place on the shelf.
- **Luna, the coach**: a free, offline chat. She finds the bars that resist, says which hand is weaker, builds a short exercise, and suggests what to play. Suggestions come from the AI; the conversation is rule-based, with pre-written sentences.
- **38 lessons and endless exercises**: note reading, sight reading generated at your level, rhythm, ear training, scales, chords, free play with recording.
- **MIDI import**: turns your own MIDI files into songs with the same three levels, one by one, many at once, or from a ZIP.
- **Private and offline**: no ads, no account, no internet permission. Microphone audio is analysed on the device and is never recorded or sent.

![Results screen](docs/result.png)

## Install on your phone

1. Open this page on your phone and tap **Download the APK** above.
2. Open the downloaded file. If Android asks, allow your browser to install apps. Version 2.2 installs over earlier versions and keeps your progress.
3. Microphone: allow it, and put the phone on or next to the piano.
4. USB‑C: connect the keyboard with a cable that carries data (add an OTG adapter if the keyboard has a square USB plug).
5. Check that your notes arrive: *Profil > Réglages > Tester mon piano*.

## Music

All compositions are in the public domain or written for this app. Scores come from the [Mutopia Project](https://www.mutopiaproject.org/) (CC0, public domain and CC BY 4.0 only) and [OpenEWLD](https://github.com/00sapo/OpenEWLD); the full list with credits is in [SOURCES.md](SOURCES.md). Copyrighted game soundtracks are not included. Game titles are mentioned for reference only; this project is not affiliated with their owners.

## How it works

- `android/src`: Java shell, microphone capture, USB MIDI, and `NoteDetector.java`, a real-time polyphonic detector (non-negative matrix factorisation with fixed piano templates, plus attack detection).
- `android/assets/web`: the interface and game engine in plain JavaScript, with no dependencies. `session.js` is the engine (rewind, wait, scoring), `arrange.js` computes the easier levels, `lib.js` is the generated library, `brain.js` runs the neural network (`weights.js`). Piano sounds are synthesised at startup.
- `tools`: library builder, neural network training (`sim_players.js`, `train_brain.py`, numpy only) and automated checks.

### Build

On Windows with Git Bash. Requires a JDK, Python, and the Android SDK build tools with a platform `android.jar`. No Gradle.

```bash
BT=/absolute/path/to/build-tools JAR=/absolute/path/to/android.jar bash android/build.sh
```

A signing key is created on the first build.

### Tests

```bash
node tools/check_library.js   # every song and level: playable, ordered, consistent
node tools/check_songs.js     # hand-written songs: bar lengths, both hands aligned
node tools/check_levels.js    # recommendations, simulated players
node tools/check_catalog.js   # shelves and recognition of imported file names
node tools/check_coach.js     # what the coach answers
node tools/check_brain.js     # neural network against a fixed formula, unseen players
node tools/check_session.js   # rewind, wait, scoring, simulated pianist
node tools/check_lessons.js   # every lesson step
cd tools && python test_detector.py               # note detection (Windows, needs numpy and scipy)
cd tools && python test_detector.py --songs 0 3   # unjustified rewinds on real songs (part 0 of 3)
```
