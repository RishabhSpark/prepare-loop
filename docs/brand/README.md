# Prepare Loop brand

<p>
  <img src="lockup-light.png" alt="Prepare Loop" width="420">
</p>

The mark is a loop that's almost closed: a grey ring, an ember arc and a dot at the centre.
It's the product's promise in one shape. A problem you've solved comes back round before you
forget it.

## Files

| File | Use it for |
| --- | --- |
| [`loop-mark.svg`](loop-mark.svg) | The mark on light backgrounds |
| [`loop-mark-on-dark.svg`](loop-mark-on-dark.svg) | The mark on dark backgrounds |
| [`app-icon.svg`](app-icon.svg) / [`app-icon-512.png`](app-icon-512.png) | The app icon: the mark on a dark rounded tile |
| [`app-icon-light.svg`](app-icon-light.svg) | The app icon on a light tile, where dark won't work |
| [`app-icon-maskable.svg`](app-icon-maskable.svg) | Full-bleed icon for Android, which crops it to its own shape |
| [`lockup-light.png`](lockup-light.png) / [`lockup-dark.png`](lockup-dark.png) | Mark and name together, for headers and slides |
| [`loop-mark-1024.png`](loop-mark-1024.png) / [`loop-mark-on-dark-1024.png`](loop-mark-on-dark-1024.png) | Large PNGs of the mark, transparent |
| [`social-card.png`](social-card.png) | 1200×630 link preview (the same image as `src/app/opengraph-image.png`) |
| [`social-square.png`](social-square.png) | 1080×1080 post |

The app uses the same artwork: `src/components/brand.tsx` draws the mark in the sidebar and on
the public pages, and `src/app/` holds the favicon (`favicon.ico`, `icon.svg`), the Apple touch
icon, the link-preview images and the web manifest, with its icons in `public/`. If you change
the mark, change it in all of them.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--brand` | `#c4511e` | `#f0703a` | The ember: the mark's arc and dot, section labels, a highlighted word |
| `--brand-on-dark` | `#f0703a` | `#f0703a` | Ember on panels that are dark in both themes |
| `--background` / `--foreground` | `#ffffff` / `#0a0a0a` | `#0a0a0a` / `#fafafa` | Everything else: the app's own neutral theme |

Ember is the only accent. Everything else, buttons included, uses the app's neutral palette,
so the website and the app look like one product. The tokens are in `src/app/globals.css`.

## Type

[Geist](https://vercel.com/font) for everything, semibold with tight tracking (−0.03em) for
headings. Labels and code use a monospace face.

## Rules

- Keep the ring, arc and dot in their proportions. Don't rotate the mark, re-colour the arc or
  close the loop.
- Give it clear space of at least the dot's width on every side.
- Below 32 px, use `src/app/icon.svg` (heavier strokes) rather than scaling the mark down.
- The name is two words, **Prepare Loop**. The CLI and package are `prepareloop`, and the agent
  skill is `prepare-loop`.

## Screenshots

Product screenshots live in [`src/assets/screenshots`](../../src/assets/screenshots) and come from a demo account,
so they can be regenerated whenever the UI changes:

```bash
npm run screenshots:seed                            # builds prepare-loop-demo.db
DATABASE_URL=prepare-loop-demo.db npm run dev       # in another terminal
npm run screenshots:capture                         # writes src/assets/screenshots/*.png
```
