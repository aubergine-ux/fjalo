# Privacy

Fjalo does not collect, send or share any data.

- **No accounts.** There is nothing to sign up for.
- **No analytics, no ads, no trackers.** The app contains no code for any of them.
- **No server.** Courses, audio and your progress are stored on your device. Fjalo has no backend to send anything to.
- **Your progress stays with you.** It is kept in a local database on your phone, or in your browser's storage on the web. It leaves the device only when you export a backup file or show a transfer QR code yourself, and then it goes only where you send it.

## Permissions on Android and iOS

| Permission | Why | When |
| --- | --- | --- |
| Microphone | Speaking exercises and the recording mode for native speakers | Only after you start one |
| Speech recognition | Checking speaking exercises | Only on-device recognition is used; if your phone cannot recognize the language offline, speaking exercises are hidden |
| Camera | Scanning progress transfer QR codes | Only while the scanner is open. Images are read on the device and not stored |
| Notifications | The daily reminder | Only if you turn reminders on. Reminders are scheduled on the device itself |

Recordings made in recording mode are saved on the device and leave it only when you export them.

The Android release build does not include the internet permission, so the system itself prevents the app from opening network connections.

## The web version

The web version is a static site. After the first visit it works offline, and it sends nothing back.

Two things are outside Fjalo's control:

- The site is hosted on GitHub Pages. Like any web host, GitHub sees the request for the page, including your IP address. See the [GitHub privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- Speaking exercises in the browser use the browser's own speech recognition. Some browsers, including Chrome, process speech on their vendor's servers. Fjalo never receives the audio. If you prefer not to use this, turn off speaking exercises in Settings.

## Questions

Open an issue at <https://github.com/aubergine-ux/fjalo/issues>.
