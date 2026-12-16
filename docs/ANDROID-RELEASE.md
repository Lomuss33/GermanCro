# Google Play release

GerManCro uses a Trusted Web Activity (TWA) so the Play Store app runs the
existing site at `https://germancro.live` in Chrome without browser controls.
The installed app stays current with the website and uses its service worker
cache for repeat and offline launches.

## Before generating the Android app

Merge and deploy the PWA changes first. Verify these URLs return successfully:

- `https://germancro.live/manifest.webmanifest`
- `https://germancro.live/sw.js`
- `https://germancro.live/assets/icons/icon-512.png`

They currently are not deployed on the live site. The Play package cannot be
verified until the site and its Digital Asset Links file are published.

## Build the Play bundle

The checked-in `android/twa-manifest.json` contains application ID
`io.github.Lomuss33.germancro` and the app settings. It is the Bubblewrap
project configuration; do not run `bubblewrap init` interactively. Configure an
upload key and store its keystore and passwords securely outside the
repository. Never commit signing keys or passwords. Enable Play App Signing
when creating the app in Play Console.

Build the signed Android App Bundle:

```sh
cd android
npx --yes @bubblewrap/cli@1.28.1 update --manifest=. --skipVersionUpgrade
npx --yes @bubblewrap/cli@1.28.1 build --manifest=.
```

Upload `android/app-release-bundle.aab` to the Play Console internal testing
track first. Install and test it on a physical Android device before requesting
review.

## Verify the TWA domain

After uploading the first bundle, copy the **app signing key** SHA-256
fingerprint from Play Console (not the upload key fingerprint). Add that
fingerprint to the Bubblewrap project, then regenerate the site's verification
file:

```sh
npx --yes @bubblewrap/cli@1.28.1 fingerprint add "PLAY_APP_SIGNING_SHA256" \
  --manifest=android
npx --yes @bubblewrap/cli@1.28.1 fingerprint generateAssetLinks \
  --manifest=android --output=.well-known/assetlinks.json
```

Deploy that file and verify
`https://germancro.live/.well-known/assetlinks.json` before testing the app
again. The checked-in `assetlinks.json` uses a placeholder fingerprint and does
not verify the Android app. Replace it with the matching app-signing
fingerprint before deployment; until then Chrome will show its browser toolbar.

## Build with GitHub Actions

Run the **build-aab** workflow manually. Add `ANDROID_KEYSTORE_PASSWORD` and
`ANDROID_KEY_PASSWORD` repository secrets before the first run. If
`ANDROID_KEYSTORE_BASE64` is not set, the workflow creates a new upload key and
includes the keystore with the first bundle artifact for one day. Save that
keystore securely and add its base64-encoded contents as
`ANDROID_KEYSTORE_BASE64` before subsequent builds (for example, run
`base64 -w0 android/android.keystore`). The signing key is sensitive: restrict
access to workflow artifacts and do not leave the generated keystore in the
repository.

## Store listing blockers

The Play Console still needs the publisher's completed developer profile,
privacy-policy URL and Data safety answers, content rating, store description,
screenshots and feature graphic. Those cannot be truthfully completed from
repository data alone; review the live app's data flows and provide the
publisher-owned listing materials before requesting production review.
