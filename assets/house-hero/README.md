# House of Possibilities — experimental 3D hero (preview only)

The live homepage (`bellnhammer.html`) is never changed by this experiment.
When `content/house-hero.json` has `"enabled": true`, the build writes
`public/house-preview.html`: a copy of the homepage with only the hero swapped.
That page is marked noindex, is not in the sitemap, and has no links pointing to it.

| File | Role |
|---|---|
| `hero.html` | Hero markup: copy, buttons, service links, chapter buttons, skip link, static stills |
| `hero.css` | Hero styles (scoped to `.hh`) including the static/mobile/reduced-motion layout |
| `hero.js` | Controller: picks 3D or static, reads scroll, updates chapters and labels, fallbacks |
| `story.js` | Timeline: chapter ranges, camera stops and when each part moves |
| `scene.js` | The procedural 3D house (Three.js) |
| `render.html` | Dev tool for re-rendering the poster and stills after changing the house |
| `stills/` | Poster (shown while 3D loads) and chapter stills (phones, reduced motion, no WebGL) |
| `../vendor/` | Three.js r170 and RoomEnvironment (MIT), served locally |

Review switch: add `?hh=3d` to the preview URL to keep the 3D version even on a
machine the speed check would send to the static version.

## Turn it off
Set `"enabled": false` in `content/house-hero.json` (or delete that file). The preview page
and these assets stop being published on the next build.

## Remove it completely
Delete `assets/house-hero/`, `assets/vendor/`, `content/house-hero.json`, and the
"Experimental hero preview" block at the end of `scripts/build-blog.mjs`.

## Promote it to the real homepage (only after approval)
Replace the `<header class="hero">…</header>` block in `bellnhammer.html` with `hero.html`,
add `<link rel="stylesheet" href="assets/house-hero/hero.css">` in the head and
`<script type="module" src="assets/house-hero/hero.js"></script>` before `</body>`,
then turn the preview off.
