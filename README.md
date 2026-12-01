<div align="center">

<img src="docs/images/icon.png" width="128" height="128" alt="Fjalo app icon: Kami, a young chamois with a scarf">

# Fjalo

**Learn Albanian and Slovak, one word at a time.**

Short daily lessons with smart review. Free, open source and fully offline.

[![CI](https://img.shields.io/github/actions/workflow/status/aubergine-ux/fjalo/ci.yml?branch=main&style=flat-square&label=build&logo=github)](https://github.com/aubergine-ux/fjalo/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/aubergine-ux/fjalo?style=flat-square&label=release&color=6C3BAA)](https://github.com/aubergine-ux/fjalo/releases)
[![Code: MIT](https://img.shields.io/badge/code-MIT-6C3BAA?style=flat-square)](LICENSE)
[![Content: CC BY-SA 4.0](https://img.shields.io/badge/content-CC%20BY--SA%204.0-6C3BAA?style=flat-square)](content/LICENSE)
[![Android](https://img.shields.io/badge/Android-7.0%2B-3DDC84?style=flat-square&logo=android&logoColor=white)](https://github.com/aubergine-ux/fjalo/releases)
[![iOS](https://img.shields.io/badge/iOS-planned-8E8E93?style=flat-square&logo=apple&logoColor=white)](docs/RELEASING.md#ios)
[![Web](https://img.shields.io/badge/web-live-0B7A6E?style=flat-square&logo=pwa&logoColor=white)](https://armd.one/fjalo/)

<br>

<a href="https://armd.one/fjalo/"><img src="https://img.shields.io/badge/Start%20learning%20in%20your%20browser-6C3BAA?style=for-the-badge&logo=googlechrome&logoColor=white" height="44" alt="Start learning in your browser"></a>
&nbsp;
<a href="https://github.com/aubergine-ux/fjalo/releases"><img src="https://img.shields.io/badge/Download%20for%20Android-GitHub%20Releases-2A2233?style=for-the-badge&logo=android&logoColor=white" height="44" alt="Download the Android app from GitHub Releases"></a>

<br><br>

<img src="docs/images/hero.gif" width="300" alt="A Slovak lesson in Fjalo: matching pairs, then choosing and typing answers">

</div>

<br>

The name blends *fjalë* and *slovo*, the Albanian and Slovak words for "word". Fjalo teaches just these two languages to English speakers and tries to do it properly: lessons are written for each language's grammar, checked by a validator, and marked as drafts until a native speaker has reviewed them.

## Screenshots

<table>
  <tr>
    <td align="center" width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/framed-phone-path-dark.png">
        <img src="docs/images/framed-phone-path-light.png" width="200" alt="The learning path with units, skills and a checkpoint">
      </picture>
      <br><sub><b>Path</b></sub>
    </td>
    <td align="center" width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/framed-phone-lesson-dark.png">
        <img src="docs/images/framed-phone-lesson-light.png" width="200" alt="A lesson: building a Slovak sentence from word tiles">
      </picture>
      <br><sub><b>Lesson</b></sub>
    </td>
    <td align="center" width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/framed-phone-tip-dark.png">
        <img src="docs/images/framed-phone-tip-light.png" width="200" alt="A grammar tip card with colour-coded adjective endings">
      </picture>
      <br><sub><b>Grammar tip</b></sub>
    </td>
    <td align="center" width="25%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/framed-phone-feedback-dark.png">
        <img src="docs/images/framed-phone-feedback-light.png" width="200" alt="Feedback on a wrong answer that explains the genitive case">
      </picture>
      <br><sub><b>Feedback that explains</b></sub>
    </td>
  </tr>
</table>

<div align="center">
  <img src="docs/images/widget.png" width="240" alt="Home screen widget showing a 12 day streak and today's goal">
  <br><sub><b>Home screen widget</b> (Android)</sub>
</div>

<br>

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/desktop-path-dark.png">
    <img src="docs/images/desktop-path-light.png" width="49%" alt="Desktop layout with side navigation, the path and a panel for streak, goal and review">
  </picture>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/desktop-lesson-dark.png">
    <img src="docs/images/desktop-lesson-light.png" width="49%" alt="A lesson in the desktop browser, in a centred column">
  </picture>
  <br><sub><b>In the browser</b>, with keyboard shortcuts</sub>
</div>

## Features

<table>
  <tr>
    <td width="30%">🧭 <b>A path to A2</b></td>
    <td>Six units per language: greetings, numbers, family, food, travel and daily routine, with a checkpoint test after each.</td>
  </tr>
  <tr>
    <td width="30%">🧩 <b>Nine kinds of exercise</b></td>
    <td>Translate by typing or with word tiles, multiple choice, match pairs, listen and type, listen and choose, fill in the blank, choose the right ending, reorder a sentence, and speak.</td>
  </tr>
  <tr>
    <td width="30%">✍️ <b>Fair answer checking</b></td>
    <td>Missing diacritics and small typos are accepted and the correct spelling is shown. Every listed alternative counts. Wrong answers say why: <i>"After z the noun is in the genitive: Slovenska, not Slovensko."</i></td>
  </tr>
  <tr>
    <td width="30%">🎨 <b>Grammar you can see</b></td>
    <td>Tip cards with colour-coded endings before the skills that need them, plus declension and conjugation tables in a reference section.</td>
  </tr>
  <tr>
    <td width="30%">🧠 <b>Review that adapts</b></td>
    <td>Spaced repetition with <a href="https://github.com/open-spaced-repetition/ts-fsrs">FSRS</a>. Words and grammar patterns you struggle with come back sooner. Daily review, a weak-words mode and a strength meter for every word.</td>
  </tr>
  <tr>
    <td width="30%">🗣️ <b>Albanian, north and south</b></td>
    <td>Learn Standard Albanian, or northern Gheg as spoken in Kosovo (beta). Both forms are always accepted, and the differences are taught as patterns.</td>
  </tr>
  <tr>
    <td width="30%">🔊 <b>Audio for everything</b></td>
    <td>Every word and sentence has audio with a slow-playback button. Native speakers can replace synthesized audio from a built-in recording mode.</td>
  </tr>
  <tr>
    <td width="30%">🔥 <b>Motivation without pressure</b></td>
    <td>XP, daily goals, streaks with streak freezes, unit trophies, achievements, reminders at a time you choose, and Kami the chamois.</td>
  </tr>
  <tr>
    <td width="30%">🔒 <b>Private by design</b></td>
    <td>No account, no ads, no analytics, no server. The Android release does not even request internet access. See <a href="PRIVACY.md">PRIVACY.md</a>.</td>
  </tr>
  <tr>
    <td width="30%">📲 <b>Phone, tablet and browser</b></td>
    <td>Android, a web app that installs and works offline, and iOS once it can be built and tested. Move progress with a backup file or QR codes.</td>
  </tr>
  <tr>
    <td width="30%">♿ <b>Accessible</b></td>
    <td>Screen reader labels, dynamic text size, feedback that never relies on colour alone, light and dark themes, reduced motion.</td>
  </tr>
  <tr>
    <td width="30%">🌍 <b>Translated interface</b></td>
    <td>English, Albanian and Slovak.</td>
  </tr>
</table>

### What each course teaches

**Albanian** (Standard, Tosk-based): the sounds of *ë* and *ç*, noun gender, definite forms as endings (*libër → libri*), the cases in small steps, and present, past and future verbs. Optional Gheg forms throughout, with tip cards on the r/n difference (*emër → emën*), *ua/ue* (*punuar → punue*), nasal vowels, and the Gheg infinitive (*me punue*).

**Slovak**: diacritics and soft consonants, three genders, the six cases introduced one at a time, verb aspect pairs, and the rhythmic rule.

## Get Fjalo

| Platform | How | Status |
| :-- | :-- | :-- |
| **Web** | [armd.one/fjalo](https://armd.one/fjalo/). Use "Install" or "Add to Home Screen" to keep it offline | Live |
| **Android** | Signed APK from [GitHub Releases](https://github.com/aubergine-ux/fjalo/releases) | First release in preparation |
| **Google Play, IzzyOnDroid** | | Planned |
| **iOS** | | Planned, see [docs/RELEASING.md](docs/RELEASING.md#ios) |

## Help with the course

**Every lesson in Fjalo is currently a draft.** The courses were written carefully, but none of the content has been reviewed by a native speaker yet, and the app says so. The Gheg forms in particular are a best effort and need a native Gheg speaker. Current numbers are in each CI run's summary and in the app's Profile tab.

If you speak Albanian or Slovak natively, you can make a real difference:

- **Spot a mistake?** [Report a wrong translation](https://github.com/aubergine-ux/fjalo/issues/new?template=wrong-translation.yml). No technical knowledge needed.
- **Review a unit.** Course files are plain text. [docs/CONTENT_GUIDE.md](docs/CONTENT_GUIDE.md) explains the format, how to write good accepted answers and how to mark what you have checked.
- **Record audio.** The app has a recording mode that saves files under the right names. Gheg has no synthesized audio at all, so Gheg recordings matter most.
- **Add lessons.** The guide covers that too.

See [CONTRIBUTING.md](CONTRIBUTING.md) for everything else.

## Development

<details>
<summary><b>Set up and run</b></summary>

<br>

Requirements: Node 22 and npm. For Android builds also JDK 17 or 21 and the Android SDK.

```sh
git clone https://github.com/aubergine-ux/fjalo.git
cd fjalo
npm install            # also builds the course content
npm run web            # run in the browser
npm run android        # build and run on a connected Android device or emulator
```

Fjalo uses native modules (SQLite, audio, speech recognition, widgets), so it runs as a development build, not in Expo Go.

</details>

<details>
<summary><b>Tests and checks</b></summary>

<br>

```sh
npm test                    # unit tests: answer checking, FSRS scheduling, content validation, QR transfer
npm run typecheck
npm run content:validate    # every sentence has a translation, tags, audio and correct diacritics
npm run content:report      # native review progress per course
npm run web:build && npm run test:web   # browser tests in Chrome, Firefox and WebKit, including offline mode
maestro test e2e/maestro/lesson-sq.yaml # full lesson on an Android device
```

</details>

<details>
<summary><b>Project layout</b></summary>

<br>

```
app/            screens (Expo Router)
src/engine/     lesson logic with no UI: answer checking, FSRS, lesson queue, streaks, QR transfer
src/storage/    one storage interface; SQLite on phones, IndexedDB in the browser
src/platform/   audio, speech, notifications, haptics, widget (native and web versions)
src/exercises/  one component per exercise type
content/        the courses (YAML) and their audio, licensed CC BY-SA 4.0
scripts/        content validation and build, audio generation, screenshots
widgets/        Android home screen widget
e2e/            Playwright (web) and Maestro (Android) tests
store/          store listing text and screenshots
```

</details>

<details>
<summary><b>Audio</b></summary>

<br>

`npm run audio` synthesizes speech for new or changed items with Microsoft's neural voices for Albanian (`sq-AL`) and Slovak (`sk-SK`). Human recordings placed in `content/audio/recordings/` replace the synthesized file with the same name. Gheg items are never synthesized. Details are in the [content guide](docs/CONTENT_GUIDE.md#audio).

</details>

<details>
<summary><b>Releases</b></summary>

<br>

Pushing a version tag builds a signed APK and AAB and attaches them to a GitHub release. Every push to `main` deploys the web version. Signing, Google Play, IzzyOnDroid and the iOS steps are described in [docs/RELEASING.md](docs/RELEASING.md).

</details>

## Licence

Code is released under the [MIT License](LICENSE). Course content in `content/`, including audio, is released under [CC BY-SA 4.0](content/LICENSE).

<div align="center">
<br>
<sub>Kami is a chamois. Chamois live in the Tatras and in the Albanian Alps, so Kami is at home in both courses.</sub>
</div>
