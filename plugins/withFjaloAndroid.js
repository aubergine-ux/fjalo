const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const RELEASE_MANIFEST = `<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">
  <!-- Fjalo is fully offline. Release builds cannot open network connections at all. -->
  <uses-permission android:name="android.permission.INTERNET" tools:node="remove"/>
  <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" tools:node="remove"/>
  <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" tools:node="remove"/>
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE" tools:node="remove"/>
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" tools:node="remove"/>
  <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" tools:node="remove"/>
  <uses-permission android:name="android.permission.WAKE_LOCK" tools:node="remove"/>
</manifest>
`;

const SIGNING = `
        release {
            // Supplied by the environment (CI secrets or your shell). Never stored in the repository.
            if (System.getenv("FJALO_KEYSTORE_FILE")) {
                storeFile file(System.getenv("FJALO_KEYSTORE_FILE"))
                storePassword System.getenv("FJALO_KEYSTORE_PASSWORD")
                keyAlias System.getenv("FJALO_KEY_ALIAS")
                keyPassword System.getenv("FJALO_KEY_PASSWORD")
            }
        }`;

/**
 * Android build settings that live outside app.json:
 * - release builds are signed with a keystore taken from environment variables
 * - release builds drop the network permission, so "no data leaves the device" is enforced by the system
 */
module.exports = function withFjaloAndroid(config) {
  config = withAppBuildGradle(config, (mod) => {
    let gradle = mod.modResults.contents;
    if (!gradle.includes('FJALO_KEYSTORE_FILE')) {
      gradle = gradle.replace(/signingConfigs \{\n(\s+)debug \{[\s\S]*?\n\1\}/, (block) => block + SIGNING);
      gradle = gradle.replace(
        /(release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
        '$1signingConfig System.getenv("FJALO_KEYSTORE_FILE") ? signingConfigs.release : signingConfigs.debug',
      );
    }
    mod.modResults.contents = gradle;
    return mod;
  });

  return withDangerousMod(config, [
    'android',
    (mod) => {
      const dir = path.join(mod.modRequest.platformProjectRoot, 'app', 'src', 'release');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), RELEASE_MANIFEST);
      return mod;
    },
  ]);
};
