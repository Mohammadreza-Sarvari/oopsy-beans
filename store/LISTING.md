# Chrome Web Store listing — copy & paste

## Store listing tab

**Name** (comes from manifest): Oopsy Beans – Clumsy Critters for Every Page

**Summary** (comes from manifest, max 132 chars):
Clumsy little beans wander along the bottom of your web pages. Poke one and watch it have a (cartoon) accident.

**Category:** Fun

**Language:** English

**Description:**

```
Meet the Oopsy Beans: twenty tiny, well-meaning, spectacularly clumsy critters who wander along the bottom of every web page you visit.

They're sure nothing can go wrong. Something always goes wrong.

👆 POKE A BEAN and watch it have a cartoon mishap:
• 🍌 Slip on a banana peel
• 🪴 Get bonked by a falling flowerpot
• 🔴 Press a mysterious big red button (ZZZAP!)
• 🎈 Float away on a balloon… until it pops
• 💨 Run way too fast and faceplant
• ⚒️ Stand right where an anvil is about to land
• 🧹 Step on a rake (WHACK!)
• 📖 Noodle reads while walking… straight off a cliff

Each oops ends with a little ghost floating up with a safety tip ("Watch your step!"), and then a fresh bean strolls back in.

✋ PLAY WITH THEM
• Drag a bean and throw it. Gentle drops are fine. High drops… SPLAT.
• Throw one hard at the side of the screen and it sticks to the edge.
• Drop a bean on another bean. Double oops.
• Shake a bean while you hold it and it gets too dizzy to stand.
• Press and hold a bean to pump it up like a balloon. Let go in time, or… POP.
• 🔪 Swipe fast across a bean to slice it in half (cartoon jellybean juice only).

🪢 CLIMBING ROPES
Ropes hang at both sides of the screen and the beans love to climb them. Swipe across a rope to snip it. A bean near the top goes splat; one near the bottom lands just fine. Click a climbing bean to poke it off.

🎛️ YOU'RE IN CONTROL
• Choose how many beans (6–20) and how big
• Pick a scene: meadow, sky, beach, sunset, night or snow
• Pause them on any site with one click
• Turn ropes, slicing and spontaneous mishaps on or off
• Hit "Cause chaos!" when you need a laugh
• Count every oopsy you've witnessed

MEET THE CAST
Pip – thinks every banana peel is a skateboard
Gloop – picks up radio signals, ignores warning signs
Mabel – has never met a red button she didn't press
Thud – named after the sound he makes. Often.
Noodle – reads every manual, follows none of them
Bix – cap on backwards, life on fast-forward
Ziggy – jumps first, looks never
Rosie – believes every ladder leads somewhere fun
Moss – waters plants, forgets to look up at them
Pudge – frowns at danger, then walks right into it
Indi – tuned in to everything except common sense
Marsh – has a plan for everything; the plans are bad
Fizz – shakes every soda before opening it
Peach – naps in the middle of the road
Slate – very serious, very, very clumsy
Mint – fresh ideas (terrible ones, but fresh)
Cocoa – hears danger coming and walks over to say hi
Zest – read about gravity once, didn't believe it
Berry – grows a little braver after every oopsy
Frost – chill about everything, including cliffs

PRIVATE BY DESIGN
No accounts, no tracking, no analytics, no network requests. Your settings stay in your browser.

All violence is strictly cartoon. No beans were permanently harmed.
```

**Graphic assets** (all in this folder):
- Store icon: `../extension/icons/icon128.png`
- Screenshots (1280×800), in this order: `screenshot-1.png`, `screenshot-2.png`, `screenshot-3.png` (ropes, anvil, pop, cliff), `screenshot-4.png` (the full cast)
- Small promo tile (440×280): `promo-small-440x280.png`
- Marquee promo tile (1400×560, optional): `promo-marquee-1400x560.png`

## Privacy practices tab

**Single purpose:**
Displays animated cartoon characters that walk along the bottom of web pages and react when the user clicks, drags or swipes at them.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Saves the user's settings (on/off, number and size of characters, sites where they're paused) and a local count of mishaps witnessed. |
| `activeTab` | Lets the popup read the current tab's hostname so the user can pause the characters on that site, and send the "Cause chaos!" command to that tab. |
| `scripting` | When the popup is opened on a tab that was already open before installation, injects the extension's own character script into that tab so the characters appear without a reload. Only runs on user action. |
| Host permission (content script on `http://*/*`, `https://*/*`) | The characters are drawn on top of whatever page the user is viewing, so the content script must run on all regular web pages. It does not read, collect, or modify page content; it only adds its own isolated overlay element. |

**Remote code:** No, I am not using remote code. (All JavaScript ships inside the package.)

**Data usage:** Tick **none** of the data categories. Then certify:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** host `PRIVACY.md` (e.g. as a GitHub Pages page or a public GitHub file link) and paste the URL.

## Distribution tab
- Visibility: Public
- Regions: All regions
- Pricing: Free
