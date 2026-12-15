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

Install Node.js and Bubblewrap's supported JDK 17 and Android command-line
tools, then run from the repository root:

```sh
npx --yes @bubblewrap/cli@1.28.1 init \
  --manifest=https://germancro.live/manifest.webmanifest \
  --directory=android
```

When prompted, use application ID `nauci.njemacki.besplatno` and confirm
GerManCro as the app name. Configure an upload key and store its keystore and
passwords securely outside the repository. Never commit signing keys or
passwords. Enable Play App Signing when creating the app in Play Console.

Build the signed Android App Bundle:

```sh
npx --yes @bubblewrap/cli@1.28.1 build --manifest=android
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
again. The checked-in empty JSON array is only a placeholder; it does not
verify the Android app. Until the matching app-signing fingerprint is deployed,
Chrome will show its browser toolbar.

## Store listing blockers

The Play Console still needs the publisher's completed developer profile,
privacy-policy URL and Data safety answers, content rating, store description,
screenshots and feature graphic. Those cannot be truthfully completed from
repository data alone; review the live app's data flows and provide the
publisher-owned listing materials before requesting production review.
