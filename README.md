# Oopsy Beans 🫘

A Chrome extension (Manifest V3) where twenty original, very clumsy bean characters wander along the bottom of every web page.

- **Click** a bean: it has a random cartoon mishap (banana peel, falling flowerpot, big red button, balloon, faceplant). Then a little ghost floats up with a safety tip, and a new bean walks in.
- **Drag** a bean to pick it up, then throw it. A high drop ends in a splat, and a hard sideways throw splats it against the edge of the screen.
- **Shake** a bean while you hold it and it gets too dizzy to stand.
- **Ropes** hang near both sides of the screen and beans climb them now and then. Swipe fast across a rope to cut it: a bean high up goes splat. Click a climbing bean to poke it off.
- **Press and hold** a bean to pump it up like a balloon. Let go in time and it's fine; hold on and it pops.
- **Popup**: turn beans on or off, pause them on the current site, set how many (6–20) and how big, turn spontaneous mishaps on or off, and **Cause chaos!**

The characters and gags are original. They are inspired by the general "clumsy cartoon critter" genre and do not use any existing franchise's characters or art.

<img src="https://lh3.googleusercontent.com/92vDOOsARwyrG4RwOV3qiDDxDpoVk079309WPhKhkG4bbghI3-lW0Q-BgL9iXkbeHDhn7_aomzq9nboZrL4ygkPD=s1600-w1600-h1000" />


## Project layout

```
extension/            ← the extension itself (this folder gets zipped and uploaded)
  manifest.json
  characters.js       ← cast + SVG art, built with DOM APIs (works under strict CSP / Trusted Types)
  content.js          ← stage, physics, drag/throw, the gags
  popup.html/.css/.js
  icons/
store/                ← Chrome Web Store copy (LISTING.md) + screenshots and promo tiles
store-src/            ← sources for icons/store images, plus harness.html (local test page)
scripts/
  build-assets.sh     ← re-renders icons + store images with headless Chrome
  package.sh          ← builds dist/oopsy-beans-<version>.zip
PRIVACY.md
```

## Try it locally

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `extension/` folder.
4. Open any website and look at the bottom of the window.

To test without installing, open `store-src/harness.html` in Chrome. It loads the content script with a fake `chrome.*` API. Call `__chaos()` in the console to make every bean have a mishap.

## Publish to the Chrome Web Store

1. **Build the zip**
   ```bash
   ./scripts/package.sh        # → dist/oopsy-beans-<version>.zip
   ```
2. **Register as a developer** at <https://chrome.google.com/webstore/devconsole>. There is a one-time US$5 fee, and you need to verify your contact email.
3. **Host the privacy policy.** Put `PRIVACY.md` somewhere public, such as a public GitHub repo or GitHub Pages, and copy its URL.
4. In the dashboard, click **New item** and upload the zip.
5. Fill in each tab with the text in [`store/LISTING.md`](store/LISTING.md):
   - **Store listing**: description, category *Fun*, the icon, the screenshots and the promo tile from `store/`.
   - **Privacy practices**: single purpose, permission justifications, "no remote code", no data collected, the privacy policy URL.
   - **Distribution**: Public, all regions.
6. Click **Submit for review**. Because the content script runs on all sites, expect an in-depth review. That usually takes a few days, sometimes longer.

### Shipping updates
Bump `"version"` in `extension/manifest.json`, run `./scripts/package.sh` again, then go to the dashboard and choose **Package → Upload new package**.

### Other browsers
- **Edge**: the same zip works. Publish it through the [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge) (free).
- **Firefox**: this would need a `browser_specific_settings.gecko.id` in the manifest and a test pass first.

## Regenerating art
Edit `store-src/icon.svg` or `store-src/scene.html`, then run:
```bash
./scripts/build-assets.sh   # needs Google Chrome installed
```
