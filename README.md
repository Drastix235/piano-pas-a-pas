# Piano Pas à Pas

An Android app that teaches you piano. It listens to your real piano through the microphone, follows what you play, and picks songs that match your level.

**[Download the APK](https://github.com/Drastix235/piano-pas-a-pas/releases/latest/download/PianoPasAPas.apk)** (about 100 KB, Android 8 or later)

> The app interface is in French. Version 1.0 has been tested on a PC only, not yet on a physical phone: bug reports are welcome.

![Sheet music, falling notes and keyboard](docs/game.png)

| Home | Song page |
| --- | --- |
| ![Home screen](docs/home.png) | ![Song page](docs/song.png) |

## Features

- **Listens to your piano**: recognises several notes at once, chords included. You can also plug in a USB MIDI keyboard or play on the screen.
- **Adapts to you**: a short placement test, then five skills (agility, reading, rhythm, chords, two hands) updated after every run and used to recommend songs.
- **46 songs, 179 versions**: most songs come in several difficulties, from a one-hand melody to a full arrangement.
- **Step-by-step learning**: listen, practise each section (hands separately when needed), then play it all at increasing speed. Bars you miss come back for review.
- **38 lessons**, from finding middle C to the Turkish March.
- **Exercises**: note reading, sight reading generated at your level, rhythm, ear training, scales, chords and free play with recording.
- **MIDI import**: turns your own MIDI files into playable songs, with easier versions when possible.
- **Private and offline**: no ads, no account, no internet permission. Microphone audio is analysed on the device and is never recorded or sent.

![Sheet music view](docs/sheet.png)

## Install on your phone

1. Open this page on your phone and tap **Download the APK** above.
2. Open the downloaded file. If Android asks, allow your browser to install apps.
3. Start the app and allow the microphone. Put the phone on or next to the piano.
4. Check that your notes are heard: *Profil > Réglages > Vérifier le micro*.

## Music

The songs are public-domain works (including tunes made famous by games, such as *Korobeiniki* from Tetris) and original pieces written for this app. Copyrighted game soundtracks are not included. Game titles are mentioned for reference only; this project is not affiliated with their owners.

## How it works

- `android/src`: Java shell, microphone capture, USB MIDI, and `NoteDetector.java`, a real-time polyphonic detector (non-negative matrix factorisation with fixed piano templates, plus attack detection).
- `android/assets/web`: the interface and game engine in plain JavaScript, with no dependencies. Piano sounds are synthesised at startup.
- `tools`: automated checks.

### Build

On Windows with Git Bash. Requires a JDK, Python, and the Android SDK build tools with a platform `android.jar`. No Gradle.

```bash
BT=/absolute/path/to/build-tools JAR=/absolute/path/to/android.jar bash android/build.sh
```

A signing key is created on the first build.

### Tests

```bash
node tools/check_songs.js     # bar lengths, both hands aligned
node tools/check_levels.js    # difficulty and recommendations, simulated players
node tools/check_session.js   # scoring, simulated pianist
node tools/check_lessons.js   # every lesson step
cd tools && python test_detector.py   # note detection (Windows, needs numpy and scipy)
```
