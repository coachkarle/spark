# Spark promo videos

Short, wordless promo videos built from the app's own paper art (`../art`, `../scenes.js`,
`../questions.js`). Each page is an animation driven by one function, `setTime(seconds)`.
`render.js` steps that function frame by frame in headless Chromium and pipes the frames to
ffmpeg, so every frame is exact (no screen recording, no dropped frames).

No sound: music is added afterwards in Canva.

## Make a video

Needs Node with Playwright and ffmpeg (both are pre-installed in Claude Code cloud sessions).
Run these from the repo root:

```bash
node promo/render.js 169 spark-16x9.mp4
```

```bash
node promo/render.js 916L spark-9x16.mp4
```

Formats:

| Format | Size | Page | What it is |
|---|---|---|---|
| `169` | 1920×1080 | `landscape.html` | **Main promo.** 4 landscapes, fold into a card, 5 cards pop up with a blurb, closing fan |
| `916L` | 1080×1920 | `landscape.html?fmt=916` | Same as above, vertical (cards in a 3×2 grid) |
| `916` | 1080×1920 | `cards.html` | Earlier version: all 9 categories as cards, one after another |
| `45` | 1080×1350 | `cards.html?fmt=45` | Same as `916`, feed size |

To check frames before a full render, add a frame rate and still times (seconds). It writes PNGs
instead of a video:

```bash
node promo/render.js 169 check 30 1.0 12.4 16.3 22
```

## Change it

All of these are near the top of `landscape.html`:

- **Questions and categories:** the `CARDS` list. The first `NL` (4) become landscapes; the rest are dealt as cards.
- **Timing:** `D` = seconds per landscape (3.5 = 7 beats at 120 BPM); `BUILD` slows the build-up inside each scene. `DEAL` / `FIN` / `TOTAL` set the card and closing sections.
- **Landscape art:** the `LAND` table: which art, where (x in px on a 1920-wide frame), how big, which hill it sits behind, and how it moves in.
- **Blurb, tagline, small print:** search for `blurb` and `outro`.
- **Fan order:** `SLOT` (place in the fan, 4 = middle) and `ROWSLOT` (place in the dealt row).

## The recipe (what worked)

1. **Build, don't cut.** Things assemble on screen: hills rise with a small bounce, the motif pops up from behind a hill, then the question fades in word by word. That's the paper pop-up feel.
2. **Few scenes, more time each.** 9 scenes at 2.5 s was too fast. 4 hero scenes at 3.5 s, then the rest shown together as cards, reads much better.
3. **One idea per section:** scenes (feel) → cards + one blurb (what it is) → logo, tagline, address, small print (where to get it).
4. **Small print stays small.** "Free · No sign-up": light, uppercase, last thing to appear.
5. **Only claim what the code shows.** Checked before writing: no account system, favorites stay on the device. Don't say "works offline": the site is on GitHub Pages, so you need to be online to open it the first time. Visit counts exist (GoatCounter), so the video doesn't claim "no tracking". Question count comes from `questions.js` (521 when written → "500+"). The blurb says "thoughtful", not "hand-written", so it doesn't imply how the questions were written.
6. **Cuts on the beat.** Times are multiples of 0.5 s so music at 120 BPM lines up in Canva.
7. **Check stills before rendering.** Render 6–10 PNGs at key moments (mid-build, mid-transition, final) and look at them; a full render takes a few minutes.

## Gotchas

- Custom CSS properties (`--c`) must be set with `style.setProperty`, not `Object.assign`. This once made every star invisible.
- Hide finished scenes with `display: none`, not `visibility: hidden`. A child with `visibility: visible` still shows through a hidden parent.
- Fonts load from Google Fonts, so rendering needs network access.
