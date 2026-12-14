# Store screens

The generator behind the Apple and Play screenshot sets, plus one token sheet per app.

## What is here

- `gen.js` renders the screenshot frames. Usage: `node gen.js screens/<app>.json apple,play <outdir>`.
- `gen-assets.js` renders the two Apple page assets per locale, the product page header (3840x1646) and the search results asset (3840x2560). Usage: `node gen-assets.js screens/<app>.json <outdir>`.
- `drive.js` is the capture driver that produced the raw screenshots in the first place. It runs a Flutter web build in a headless browser and walks a small step plan (`goto`, `wait`, `click`, `clickAt`, `type`, `scroll`, `shot`).
- `build_web.sh` builds an app repo for web in a scratch copy, leaving the repo untouched.
- `runapp.sh` serves that build and runs a capture plan against it.
- `screens/<app>.json` is the token sheet: ground colour, accent, text colours, app name and tagline in both locales, font paths, icon path, the directory of raw captures, and one entry per frame with its headline and pill.

## How a set is made

1. Build the app for web with `build_web.sh <repo> <shortname>`.
2. Capture the real screens at 440x956 logical with `runapp.sh` and a step plan. Apple frames come from the same captures; Play uses the 360x640 viewport.
3. Write the token sheet for the app: one entry per distinct screen, headline and pill read off the app, no invented UI.
4. Render with `gen.js` and `gen-assets.js`, then look at the result before it goes anywhere.
5. The raw captures and the rendered frames go into the app repo under `fastlane/`. This repo only holds the system.

## Notes for whoever picks this up

- The layout is ours, not the platform skill's 3D props: matte brand ground, one measured headline, one keyword pill, a small app-name lockup, and the device bleeding off the bottom edge. The skill that defines the contract is `RoidNet-Ai/skills`, `store-screenshot-prompts`.
- The vignette measures the background: light grounds get 0.13, dark grounds 0.45.
- Fonts are embedded as base64 data URIs because `file://` font URLs do not load under `page.setContent`. The Latin headline font is Noto Sans ExtraBold from the system; Arabic is each app's own Almarai-Bold.
- The absolute paths inside the token sheets point at the machine the sets were built on. Adjust `font_en`, `font_ar`, `icon_file` and `shot_dir` before re-rendering elsewhere.
- Rules that came from the user and are not negotiable: distinct real screens only, never the same screen twice under two headlines, no price, paywall or subscription term in a frame, no ad banner in a frame, and never invent a screen the app does not have.
- Capturing an empty screen is a harness limit, not an app limit. In the Flutter web build, mouse clicks on some buttons do not register (they do in the app), so a screen that needs a tap to populate stays in its default state; keyboard traversal lands on the back arrow or the glossary instead of the answer options, and a single capture session dies at about 100 seconds. When a frame cannot be populated that way, drop the frame and note it rather than shipping a zeroed screen.
