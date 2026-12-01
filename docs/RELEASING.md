# Releasing

## Version numbers

1. Set `version` in `app.json` and `package.json` (for example `0.2.0`).
2. Raise `android.versionCode` in `app.json` by one. Google Play and IzzyOnDroid need it to grow with every release.
3. Commit, then tag: `git tag v0.2.0 && git push origin v0.2.0`.

Pushing the tag starts the **Android release** workflow. It builds a signed APK and AAB and attaches them, with checksums, to a draft GitHub release. Write the release notes and publish the draft.

## Android signing

Release builds are signed with a keystore that lives only on your machine and in GitHub's encrypted secrets. It is never committed. `*.keystore` and `*.jks` are ignored by git.

Create the keystore once:

```sh
keytool -genkeypair -v -storetype PKCS12 \
  -keystore ~/fjalo-release.keystore -alias fjalo \
  -keyalg RSA -keysize 4096 -validity 10000
```

**Back this file and its password up somewhere safe.** If you lose it you cannot publish updates under the same app identity.

Store it for CI:

```sh
base64 -w0 ~/fjalo-release.keystore | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEYSTORE_PASSWORD
gh secret set ANDROID_KEY_ALIAS      # fjalo
gh secret set ANDROID_KEY_PASSWORD
```

Build a signed release locally:

```sh
npx expo prebuild --platform android
cd android
FJALO_KEYSTORE_FILE=~/fjalo-release.keystore \
FJALO_KEYSTORE_PASSWORD=... FJALO_KEY_ALIAS=fjalo FJALO_KEY_PASSWORD=... \
./gradlew assembleRelease bundleRelease
```

Without those variables a release build is signed with the debug key. That is fine for testing but cannot be published.

Release builds contain no `INTERNET` permission. Check with `aapt dump permissions app-release.apk`.

## Google Play

1. Create the app in the Play Console with the package name `io.github.aubergineux.fjalo`.
2. Upload the `.aab` from the GitHub release. Let Play App Signing manage the app signing key; your keystore becomes the upload key.
3. Listing text and images are in `store/`.
4. Data safety form: no data collected, no data shared.

## IzzyOnDroid

Open a request at <https://gitlab.com/IzzyOnDroid/repo/-/issues> with the repository URL. IzzyOnDroid picks up signed APKs from GitHub releases, so keep attaching the APK to every release and keep signing with the same key. The listing text in `store/android/` follows the fastlane layout they read.

## iOS

iOS builds need a Mac with Xcode and a paid Apple Developer account. Nothing in the repository has been built or tested on iOS yet; treat the first build as a test.

1. Join the Apple Developer Program and create an app in App Store Connect with the bundle identifier `io.github.aubergineux.fjalo`.
2. On the Mac:
   ```sh
   npm install
   npx expo prebuild --platform ios
   npx pod-install
   open ios/Fjalo.xcworkspace
   ```
3. In Xcode, select your team under Signing & Capabilities and let Xcode manage signing.
4. Run on a device and go through one lesson in each course. Check audio, the special-letter keys, speaking exercises (they appear only if the device has on-device recognition for the language) and reminders.
5. Product → Archive, then Distribute App → App Store Connect. The build appears in TestFlight after processing.
6. Add testers in TestFlight. When ready, submit for review with the text and screenshots from `store/ios/`.

Alternatively, use EAS Build from any machine: `npx eas-cli build --platform ios` with the profiles in `eas.json`. EAS asks for your Apple credentials and manages certificates.

Privacy answers for App Store Connect: data not collected. The microphone, speech recognition and camera usage texts are set in `app.json`.

There is no iOS home screen widget yet; it needs a native Swift target.

## Web

Every push to `main` builds the web version and deploys it to GitHub Pages. There is nothing to do by hand.
