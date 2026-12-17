# card-illu-store

illu-card, the postcard maker at https://card.illu.store, for the customers of illu-ster.nl.
Until card.illu.store works, it runs behind a password at https://card.refactorzen.nl.
Source: git@github.com:warpian/card-illu-store.git

The customer describes the card they want in a sentence ("a birthday card for my grandmother, who loves her
garden"). Claude composes the front from Saskia Heijmans' illustrations, following her design rules
(`reference/design-rules.md`); the customer writes a message and address on the back and downloads an A6 PDF to
print or PNGs to share. Dutch interface; URL paths and source code are in English.

No account. The card is kept in the browser's `localStorage` (one card per browser, key `illu-card:v1`). Only the
request goes to the server, which generates the front and keeps nothing.

## Stack

- Nuxt 4 with a Nitro server (`npm run build`, server in `.output/server`), Vue 3, TypeScript
- Claude (`claude-opus-5-5`, `@anthropic-ai/sdk`) for composing the card: `server/utils/card-generator.ts`
- Vuetify 4 (via `vite-plugin-vuetify`, theme "paper" in `app/plugins/vuetify.ts`)
- Konva + vue-konva to draw the card (`app/components/CardSide.client.vue`)
- jsPDF for the PDF export (loaded only when the PDF is made)
- Fonts from Fontsource (bundled, no Google Fonts requests): Special Elite for the site (as on illu-ster.nl); Caveat,
  Amatic SC, Playfair Display and Nunito on the card
- The look of illu-ster.nl: its logo (`public/brand/illu-ster-logo.webp`) and favicon, copied from
  `~/Projects/IlluSter/illu-store`; colours in `app/plugins/vuetify.ts`, fonts in `app/assets/main.scss`

## Develop

    nvm use        # Node 22
    npm install
    ant auth login     # or set ANTHROPIC_API_KEY: the server needs Anthropic credentials to generate cards
    npm run dev        # http://localhost:3000
    npm run build      # server and site in .output (node .output/server/index.mjs)
    npm run check-card -- card.json [--assets assets.json]   # test a card against the design rules

## Card generation

`POST /api/generate { prompt, orientation? }` (`server/api/generate.post.ts`):

1. Claude gets the design rules and the library catalogue (id, label, aspect ratio, metadata) as its system prompt
   and the customer's request, and answers with a composition (JSON schema: layout, illustrations by id with
   position and height in mm, texts).
2. The composition becomes the front of a `Card`, and `shared/design-rules.ts` checks it.
3. If the check finds errors, they go back to Claude for a correction, at most twice. The best attempt is returned.

Requests are limited to 500 characters and 20 per hour per IP address (in memory). Typical time: about half a
minute.

## Graphics library

`public/library/<category>/<file>` — every folder is a category, every `.svg`, `.png`, `.jpg` or `.webp` in it an
illustration. Folder and file names are in English (they are URL paths and what Claude reads):
`flowers/red-tulip.svg`. `scripts/build-library.mjs` turns the folders into `public/library/library.json`, with each
illustration's natural size; it runs before `dev`, `build` and `generate`, so new illustrations only need to be
dropped in (restart the dev server).

- Labels come from the file name: `red-tulip.svg` becomes "Red tulip".
- Category labels and order: `public/library/categories.json`.
- Metadata for the design rules, per folder in `meta.json`: `{ "red-tulip.svg": { "kind": "plant", "colors": ["#c8553d"] } }`,
  see `AssetMeta` in `shared/design-rules.ts`. Backgrounds (vignettes, frames, scenes) need
  `{ "role": "background", "layout": "vignette" }`.
- SVGs need a `width` and `height` (not only a `viewBox`), otherwise some browsers can't draw them on the canvas.
- PNG/WebP with a transparent background work best. For print, make bitmaps at least ~1000 px on the long side.

The 22 starter illustrations are simple placeholders, to be replaced by Saskia's.

## Card format

A6, 148 × 105 mm, landscape or portrait. Internally 10 units per millimetre (1480 × 1050). Exports are rendered at
1.2 px per unit (about 305 dpi): 1776 × 1260 px per side; the PDF has the front and back as two A6 pages.

## Structure

    app/pages/index.vue                 landing page
    app/pages/create.vue                the request, the generated card, the back's message and address
    app/composables/useCard.ts          card state and localStorage
    app/composables/useImages.ts        shared image cache
    app/components/CardSide.client.vue  one side of the card on a Konva stage, PNG export
    app/components/ExportDialog.vue     previews, PNG and PDF download
    app/components/RulesCheck.vue       the design-rule check of the front (menu: Ontwerpregels)
    server/api/generate.post.ts         the generation endpoint
    server/utils/card-generator.ts      prompt, schema, check-and-correct loop
    shared/card.ts                      the card format (browser and server)
    shared/design-rules.ts              checks a card against Saskia's design rules
    scripts/check-card.ts               the checker from the command line
    reference/                          design rules (design-rules.md) and the reference cards they come from
                                        (cards.json; the photos themselves are not in git)

## Languages

Dutch (at `/`), English (`/en`), German (`/de`) and French (`/fr`), with `@nuxtjs/i18n`. Every visible text is in
`i18n/locales/<code>.json`; add a text to all four files. A first visit to `/` goes to the browser's language, and the
choice is kept in the cookie `illu-card-lang`. The page sends its language to `/api/generate`: Claude writes the
card's text in the language of the request, or the site's language when the request does not make that clear. The
server's errors are codes (`data.code`) that the page shows as `errors.<code>`. The design-rule messages stay in
English. The German and French texts still need a check by a native speaker.

## Deploy

As a container site of the transip project (`~/Projects/RefactorZen/websites/transip`, `sites/card-illu-store`):
`./deploy.sh card.illu.store` there builds the image from this folder's `Dockerfile` (it runs `npm ci` and
`npm run build` itself, so no build is needed first), ships it to the VPS and starts it behind Caddy. The Anthropic
key goes in `sites/card-illu-store/.env` in the transip project (see the `.env.example` there).

To try the image here: `docker build -t card-illu-store .` and
`docker run --rm -p 3000:3000 -e ANTHROPIC_API_KEY=... card-illu-store`.

## Ideas

- Show the customer a few variants to choose from
- Let Claude look at the rendered card (vision) and correct what the checker can't see
- Share link of a card (card JSON in the URL or stored server-side)
- Order printed cards (a print partner's API)
- Statistics with Umami (stats.refactorzen.nl), like the other sites
