# card-illu-store

illu-card, the postcard maker at https://card.illu.store, for the customers of illu-ster.nl.
Until card.illu.store works, it runs behind a password at https://card.refactorzen.nl.
Source: git@github.com:warpian/card-illu-store.git

The customer chooses one of Illu-ster's base cards (a camper van, for now), makes it their own (the van's colours,
the greeting), writes a message and address on the back and downloads an A6 PDF to print or PNGs to share.
Interface in Dutch, English, German and French; URL paths and source code are in English.

No account, no server-side logic. The card is kept in the browser's `localStorage` (one card per browser, key
`illu-card:v1`).

## Stack

- Nuxt 4 (`npm run build`, server in `.output/server`), Vue 3, TypeScript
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
    npm run dev        # http://localhost:3000
    npm run build      # server and site in .output (node .output/server/index.mjs)
    npm run check-card -- card.json [--assets assets.json]   # test a card against the design rules

## Base cards

`shared/base-cards.ts` defines them (`BASE_CARDS`). A base card has:

- `layers`: its illustrations (`image`, at a position and size in card units) and its text (`text`, placed by the
  designer: font, size, colour, box), in drawing order;
- `options`, what the customer may change:
  - `colors`: the colour versions of an illustration (the camper van in red, mint, ...), each with a two-colour
    swatch; the chosen one replaces the layer's picture.
  - `text`: suggested greetings per language (the first is the default), or the customer's own text up to
    `maxLength` characters, or no text.

The page (`app/pages/index.vue`) shows the cards and their options; `app/composables/useBaseCard.ts` turns a card
and the choices into the front. The card in `localStorage` keeps the base card's id and the choices (`card.base`).

### The art

Saskia Heijmans' original drawings go in `originals/` (print files: 300 dpi with 3 mm bleed). They are never in git
or in the image. `npm run prepare-art` makes the web versions from them: it crops off the bleed, scales the art down
to 1200 px across the card, and writes WebP files to `public/cards/<id>/` plus the layout (where the layers sit, the
swatch colours) to `shared/art/<id>.json`. Run it again after the originals change; which files make which card is
in `scripts/prepare-art.ts`. The print files for orders are to be made from the originals, not from these.

The paper the cards are printed on is a scan too (`originals/PW_background.png`); `prepare-art` cuts it card-sized
to `public/cards/paper-landscape.webp` and `paper-portrait.webp`. The editor draws each side and then multiplies the
paper over it, so the art looks printed on that paper (as on the mock-ups on illu-ster.nl). A print file leaves the
paper out.

## Card format

A6, 148 × 105 mm, landscape or portrait. Internally 10 units per millimetre (1480 × 1050). Exports are rendered at
1.2 px per unit (about 305 dpi): 1776 × 1260 px per side; the PDF has the front and back as two A6 pages.

## Structure

    app/pages/index.vue                 the card maker (the start page): base cards, options, the back's message and
                                        address (the landing page belongs on illu-ster.nl)
    app/composables/useCard.ts          card state and localStorage
    app/composables/useBaseCard.ts      a base card plus choices → the front
    app/composables/useImages.ts        shared image cache
    app/components/CardSide.client.vue  one side of the card on a Konva stage, PNG export
    app/components/ExportDialog.vue     previews, PNG and PDF download
    app/components/RulesCheck.vue       the design-rule check of the front (menu: Ontwerpregels)
    shared/base-cards.ts                the base cards and their options
    public/cards/<id>/                  each base card's illustrations
    shared/card.ts                      the card format
    shared/design-rules.ts              checks a card against Saskia's design rules
    scripts/check-card.ts               the checker from the command line
    reference/                          design rules (design-rules.md) and the reference cards they come from
                                        (cards.json; the photos themselves are not in git)

## Languages

Dutch (at `/`), English (`/en`), German (`/de`) and French (`/fr`), with `@nuxtjs/i18n`. Every visible text is in
`i18n/locales/<code>.json`; add a text to all four files. A first visit to `/` goes to the browser's language, and the
choice is kept in the cookie `illu-card-lang`. The base cards' own texts (titles, option labels, colour names,
greetings) are in `shared/base-cards.ts`, per language. The design-rule messages stay in English. The German and French texts still need a check by a native speaker.

## Deploy

As a container site of the transip project (`~/Projects/RefactorZen/websites/transip`, `sites/card-illu-store`):
`./deploy.sh card.illu.store` there builds the image from this folder's `Dockerfile` (it runs `npm ci` and
`npm run build` itself, so no build is needed first), ships it to the VPS and starts it behind Caddy.

To try the image here: `docker build -t card-illu-store .` and `docker run --rm -p 3000:3000 card-illu-store`.

## Ideas

- More base cards, and options like a name on the number plate or a background per season
- Share link of a card (card JSON in the URL or stored server-side)
- Order printed cards (a print partner's API)
- Statistics with Umami (stats.refactorzen.nl), like the other sites
