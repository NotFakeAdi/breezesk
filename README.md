# breezesk

Personal site, built as a trading terminal. Monospace throughout, dark by
default, light by choice.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
```

## Structure

Each section is printed as a shell command and its output:

```
./init                 boot screen, generated candle band
whoami                 identity + env table
cat desks.tsv          the four desks, as a table
cat ~/lore/*.txt       the posts, as a wired scatter
tail -f channel.log    channel status + pipeline
./subscribe            email capture + links
```

## The lore section

The five cards are **real screenshots of real posts**, in `public/lore/`.
They float at fixed XY coordinates from `notes[]` in `lib/site.ts` and are
wired together by `noteEdges[]`, drawn as dotted elbow connectors.

The SVG uses a `0 0 100 100` viewBox with `preserveAspectRatio="none"` so path
coordinates match the cards' percentage positions exactly — and every stroke
carries `vector-effect="non-scaling-stroke"`, or that stretch would smear them
into wedges.

Below `lg` the canvas collapses to a vertical list; absolute positioning at
phone widths would overlap into mush.

**The post text in `notes[]` is verbatim and doubles as each image's alt text.
Do not paraphrase or "improve" it — it is the only real voice on the site.**

## Editing content

`lib/site.ts` is the single source of truth. Anything marked `pending` renders
`––` plus a red `NULL` flag rather than a fabricated figure. A terminal that
prints invented numbers is worse than one that prints none.

## Theming

Dark by default, following the OS until the visitor picks. An inline script in
`app/layout.tsx` applies the stored or system theme before first paint.

Every semantic token is a **literal** in both themes. Never write
`--color-x: var(--other)` inside `@theme` — it is emitted on `:root`, resolves
once there, and inherits as a frozen value that can never flip.

Three accent tokens, and the distinction is what keeps light mode legible:

| Token | Dark | Light | Use |
|---|---|---|---|
| `signal` | `#C6F432` | `#C6F432` | **fills only** |
| `signal-ink` | `#C6F432` | `#4A6605` | accent **text**, rules, dots |
| `on-signal` | `#0B0D0B` | `#0B0D0B` | text **on** a lime fill |

## Notes

- `components/Candles.tsx` generates its series from a seeded LCG, not
  `Math.random` — a random series would hydrate mismatched every load.
- `components/Fade.tsx` is polymorphic via `as`. Inside a `<tbody>` it must
  *be* the `<tr>`; a wrapper `<div>` there is invalid markup and fails
  hydration outright.
- `scripts/prep-art.js` remains for preparing line art: it trims the margin and
  emits pre-tinted transparent PNGs, deriving alpha from darkness.
