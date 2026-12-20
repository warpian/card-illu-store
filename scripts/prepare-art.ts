// Makes the web versions of Saskia Heijmans' original drawings: npm run prepare-art
// The originals (originals/, never in git or the image) are print files: the card at 300 dpi with 3 mm bleed on
// every side. For each card this crops off the bleed, scales the art down to WEB_WIDTH pixels across the card (so
// the site never serves print resolution), writes WebP files to public/cards/<id>/ and the layout the editor needs
// (where each layer sits, in card units, and a swatch per variant) to shared/art/<id>.json.
// It also makes the paper the cards are printed on (PAPER, a scan of the sheet) card-sized for the web: the editor
// lays it under every card and multiplies the art onto it, as ink on paper.
import { mkdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const ORIGINALS = 'originals'
const DPI = 300
const BLEED_MM = 3
/** pixels across the card in the web versions: enough for a sharp preview on a big screen, too few for print */
const WEB_WIDTH = 1200
/** card units across a landscape card (shared/card.ts: 10 per mm, 148 mm) */
const CARD_UNITS = 1480

interface Variant {
  id: string
  file: string
  /** where to sample the swatch colours, as fractions of the variant's box: the top (roof) and bottom (body) */
  top: [number, number]
  bottom: [number, number]
}

interface ArtCard {
  id: string
  background: string
  variants: Variant[]
}

const camperPoints = { top: [0.54, 0.08], bottom: [0.61, 0.4] } as const
const CARDS: ArtCard[] = [
  {
    id: 'camper',
    background: 'camper background 01.png',
    variants: [
      ['red', 'camper rood creme.png'],
      ['orange', 'camper oranje creme.png'],
      ['pink', 'camper roze creme.png'],
      ['sand', 'camper zand creme.png'],
      ['olive', 'camper olijf creme.png'],
      ['mint', 'camper mint creme.png'],
      ['brown', 'camper bruin beige.png'],
    ].map(([id, file]) => ({ id: id!, file: file!, top: [...camperPoints.top], bottom: [...camperPoints.bottom] })),
  },
]

/** a scan of the paper, at DPI; any size of at least one card */
const PAPER = 'PW_background.png'

const bleed = Math.round((BLEED_MM / 25.4) * DPI)

/** the original without its bleed, as raw RGBA */
async function trimmed(file: string) {
  const img = sharp(`${ORIGINALS}/${file}`)
  const { width, height } = await img.metadata()
  const area = { left: bleed, top: bleed, width: width! - 2 * bleed, height: height! - 2 * bleed }
  const { data, info } = await img.extract(area).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  return { data, width: info.width, height: info.height }
}

/** the box around everything that is not transparent */
function opaqueBox({ data, width, height }: { data: Buffer; width: number; height: number }) {
  let x0 = width, y0 = height, x1 = -1, y1 = -1
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3]! > 8) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }
}

/** the average colour of the opaque pixels around a point, as #rrggbb */
function sample({ data, width }: { data: Buffer; width: number }, cx: number, cy: number, r = 6) {
  const sum = [0, 0, 0]
  let n = 0
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      const i = (y * width + x) * 4
      if (data[i + 3]! < 200) continue
      for (let c = 0; c < 3; c++) sum[c]! += data[i + c]!
      n++
    }
  return '#' + sum.map((s) => Math.round(s / Math.max(n, 1)).toString(16).padStart(2, '0')).join('')
}

/** raw RGBA as a sharp image, cut to a box if given */
const webp = (raw: { data: Buffer; width: number; height: number }, box?: ReturnType<typeof opaqueBox>) => {
  const img = sharp(raw.data, { raw: { width: raw.width, height: raw.height, channels: 4 } })
  return box ? img.extract(box) : img
}

for (const card of CARDS) {
  const out = `public/cards/${card.id}`
  mkdirSync(out, { recursive: true })
  mkdirSync('shared/art', { recursive: true })

  const bg = await trimmed(card.background)
  const toUnits = CARD_UNITS / bg.width
  const scale = WEB_WIDTH / bg.width
  const webSize = (px: number) => Math.round(px * scale)

  await webp(bg).resize(WEB_WIDTH).webp({ quality: 80 }).toFile(`${out}/background.webp`)
  const backgroundColor = sample(bg, 20, 20, 10)

  // one box for all variants, so the van stays in place when the customer changes its colour
  const raws = await Promise.all(card.variants.map((v) => trimmed(v.file)))
  const boxes = raws.map(opaqueBox)
  const left = Math.min(...boxes.map((b) => b.left)), top = Math.min(...boxes.map((b) => b.top))
  const right = Math.max(...boxes.map((b) => b.left + b.width)), bottom = Math.max(...boxes.map((b) => b.top + b.height))
  const box = { left, top, width: right - left, height: bottom - top }

  const variants = []
  for (const [i, v] of card.variants.entries()) {
    const raw = raws[i]!
    await webp(raw, box).resize(webSize(box.width)).webp({ quality: 82, alphaQuality: 90 }).toFile(`${out}/${v.id}.webp`)
    const at = ([fx, fy]: [number, number]) => [Math.round(box.left + fx * box.width), Math.round(box.top + fy * box.height)] as const
    variants.push({ id: v.id, src: `/cards/${card.id}/${v.id}.webp`, swatch: [sample(raw, ...at(v.top)), sample(raw, ...at(v.bottom))] })
  }

  // a small picture of the whole card for the card chooser
  // (sharp resizes before it composites, so composite first)
  const whole = await sharp(await webp(bg).png().toBuffer())
    .composite([{ input: await webp(raws[0]!).png().toBuffer() }])
    .png()
    .toBuffer()
  await sharp(whole)
    .resize(360)
    .webp({ quality: 75 })
    .toFile(`${out}/thumbnail.webp`)

  const layout = {
    note: 'Made by scripts/prepare-art.ts from the originals; do not edit.',
    background: { src: `/cards/${card.id}/background.webp`, color: backgroundColor },
    thumbnail: `/cards/${card.id}/thumbnail.webp`,
    variantBox: {
      x: Math.round(box.left * toUnits),
      y: Math.round(box.top * toUnits),
      width: Math.round(box.width * toUnits),
      height: Math.round(box.height * toUnits),
    },
    variants,
  }
  writeFileSync(`shared/art/${card.id}.json`, JSON.stringify(layout, null, 2) + '\n')
  console.log(`${card.id}: background + ${variants.length} variants → ${out}, layout → shared/art/${card.id}.json`)
}

// the paper, cut card-sized from the middle of the scan, once across and once upright
{
  const img = sharp(`${ORIGINALS}/${PAPER}`)
  const { width, height } = await img.metadata()
  const long = Math.round((148 / 25.4) * DPI), short = Math.round((105 / 25.4) * DPI)
  for (const [name, w, h] of [['landscape', long, short], ['portrait', short, long]] as const) {
    const area = { left: Math.round((width! - w) / 2), top: Math.round((height! - h) / 2), width: w, height: h }
    await sharp(`${ORIGINALS}/${PAPER}`)
      .extract(area)
      .flatten({ background: '#ffffff' })
      .resize(name === 'landscape' ? WEB_WIDTH : Math.round((WEB_WIDTH * 105) / 148))
      .webp({ quality: 80 })
      .toFile(`public/cards/paper-${name}.webp`)
  }
  console.log('paper → public/cards/paper-landscape.webp, paper-portrait.webp')
}
