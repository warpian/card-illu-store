// Checks the front of a card against the illu-ster design rules (reference/design-rules.md). Meant for generated
// cards: the agent's output is rejected on errors and its warnings are fed back or shown for review.
// Pure TypeScript without Vue or Nuxt, so it runs in the editor, on a server and from the command line
// (scripts/check-card.ts). Geometry is in card units (10 per mm) and uses bounding boxes, so it is approximate.
import type { Card, CardItem, ImageItem, TextItem } from './card'

export type Layout = 'single' | 'vignette' | 'frame' | 'scene'
export type Severity = 'error' | 'warning'

/** what the checker knows about one graphic of the library; every field is optional */
export interface AssetMeta {
  /** a background (vignette patch, frame or full scene) or an element placed on the card */
  role?: 'background' | 'element'
  /** for a background: the layout it makes */
  layout?: Exclude<Layout, 'single'>
  kind?: 'figure' | 'animal' | 'plant' | 'object' | 'ornament' | 'ground'
  /** the graphic's main colours (hex) */
  colors?: string[]
  /** false if the graphic may not be mirrored (e.g. it contains lettering) */
  mirror?: boolean
  /** true for things that stand (people, animals, pots): they need something to stand on */
  needsGround?: boolean
}

export interface CheckContext {
  /** metadata per image src */
  assets?: Record<string, AssetMeta>
  /** the layout the card is meant to have; otherwise derived from its background */
  layout?: Layout
}

export interface Issue {
  rule: string
  severity: Severity
  message: string
  items?: string[]
}

export interface CheckResult {
  ok: boolean
  layout: Layout
  issues: Issue[]
}

// All numbers in one place: change them when Saskia corrects the rules. Fractions are of the card size.
export const DESIGN_RULES = {
  paperColors: ['#f2ece0', '#f6efe6', '#fffaf3'],
  palette: ['#f2ece0', '#c9a93a', '#8fae8b', '#9cc7c0', '#2f5d68', '#c8553d', '#e9a59a', '#f2d16b', '#8a5a3c', '#26231f'],
  /** how far (RGB distance) a colour may be from a palette colour and still count as that colour */
  colorTolerance: 40,
  maxPaletteColors: 5,
  handFonts: ['Caveat', 'Amatic SC'],
  maxFonts: 2,
  maxTextItems: 2,
  maxWords: 7,
  maxLines: 3,
  /** cap height (about 0.7 × font size) as a fraction of the card height */
  capHeight: [0.035, 0.075] as [number, number],
  /** empty edge around everything, as a fraction of the short side */
  margin: 0.1,
  maxElements: 5,
  /** height of the main subject (or its vignette) as a fraction of the card height */
  subjectHeight: { noText: [0.5, 0.78], withText: [0.38, 0.65] } as Record<'noText' | 'withText', [number, number]>,
  /** the main subject is at least this many times larger (area) than the next element */
  focalRatio: 2,
  /** how far the centre of the subject or a text may be from the middle, as a fraction of the width */
  centreTolerance: 0.08,
  maxRotation: 15,
}

const MM = 10
interface Box { x1: number; y1: number; x2: number; y2: number }

export function checkCard(card: Card, ctx: CheckContext = {}): CheckResult {
  const R = DESIGN_RULES
  const issues: Issue[] = []
  const add = (rule: string, severity: Severity, message: string, items?: string[]) => issues.push({ rule, severity, message, items })

  const W = (card.orientation === 'landscape' ? 148 : 105) * MM
  const H = (card.orientation === 'landscape' ? 105 : 148) * MM
  const short = Math.min(W, H)
  const meta = (it: CardItem) => (it.type === 'image' ? ctx.assets?.[it.src] : undefined) ?? {}

  const items = card.front.items
  const images = items.filter((i): i is ImageItem => i.type === 'image')
  const texts = items.filter((i): i is TextItem => i.type === 'text')
  const backgrounds = images.filter((i) => meta(i).role === 'background')
  const elements = images.filter((i) => meta(i).role !== 'background')
  const bg = backgrounds[0]
  const layout: Layout = ctx.layout ?? (bg ? (meta(bg).layout ?? 'vignette') : 'single')
  const box = (it: CardItem) => bounds(it)
  const ids = (list: CardItem[]) => list.map((i) => i.id)

  // 2. paper
  if (!R.paperColors.some((c) => near(card.front.background, c, R.colorTolerance))) {
    add('paper', 'error', `The base must be the cream paper, not ${card.front.background}.`)
  }

  // 3. layout
  if (backgrounds.length > 1) add('layout', 'error', `One background per card, not ${backgrounds.length}.`, ids(backgrounds))
  if (layout !== 'single' && !bg) add('layout', 'error', `Layout "${layout}" needs a background graphic.`)
  if (layout === 'single' && bg) add('layout', 'error', 'A single-subject card has no background graphic.', ids([bg]))
  if (texts.length && (layout === 'scene' || layout === 'frame')) {
    add('text-layout', 'error', `Text only goes on single-subject and vignette cards, not on a ${layout}.`, ids(texts))
  }

  // 4. composition: something to look at, not too much of it
  if (!elements.length && layout !== 'scene') add('focal-point', 'error', 'The card needs a main subject.')
  if (elements.length > R.maxElements) {
    add('element-count', 'error', `At most ${R.maxElements} illustrations (one subject and a few small extras), not ${elements.length}.`, ids(elements))
  }

  // the main subject: the largest element that is not a ground patch or an ornament
  const ranked = elements
    .filter((i) => !['ground', 'ornament'].includes(meta(i).kind ?? ''))
    .map((i) => ({ it: i, area: area(box(i)) }))
    .sort((a, b) => b.area - a.area)
  const subject = ranked[0]?.it
  if (ranked.length > 1 && ranked[0]!.area < R.focalRatio * ranked[1]!.area) {
    add('focal-point', 'warning', 'No clear main subject: the two largest illustrations are about the same size.', [ranked[0]!.it.id, ranked[1]!.it.id])
  }

  // the block that is "the picture": the vignette or frame if there is one, otherwise the subject
  const block = layout === 'vignette' || layout === 'frame' ? bg : subject
  const sideBySide = card.orientation === 'landscape' && texts.length > 0 && !!block && texts.every((t) => !overlapsX(box(t), box(block)))

  if (block && layout !== 'scene') {
    const b = box(block)
    const [lo, hi] = R.subjectHeight[texts.length ? 'withText' : 'noText']
    const h = (b.y2 - b.y1) / H
    if (h < lo) add('subject-size', 'warning', `The ${block === bg ? 'background' : 'subject'} is small: ${pct(h)} of the card height, aim for ${pct(lo)}–${pct(hi)}.`, [block.id])
    if (h > hi) add('subject-size', 'warning', `The ${block === bg ? 'background' : 'subject'} is large: ${pct(h)} of the card height, aim for ${pct(lo)}–${pct(hi)}.`, [block.id])
    const off = Math.abs((b.x1 + b.x2) / 2 - W / 2) / W
    if (!sideBySide && off > R.centreTolerance) add('centred', 'warning', `The ${block === bg ? 'background' : 'subject'} is ${pct(off)} off centre; centre it.`, [block.id])
  }
  if (subject && bg && (layout === 'vignette' || layout === 'frame') && inside(box(subject), box(bg)) < 0.8) {
    add('in-vignette', 'warning', `The subject should sit in the ${layout}.`, [subject.id])
  }

  // margins: nothing cut off, nothing in the empty edge (a full scene background may run to the edge)
  const m = R.margin * short
  for (const it of items) {
    const b = box(it)
    const isSceneBg = it === bg && layout === 'scene'
    if (isSceneBg) continue
    if (b.x1 < 0 || b.y1 < 0 || b.x2 > W || b.y2 > H) add('margin', 'error', `${label(it)} runs off the card.`, [it.id])
    else if (b.x1 < m || b.y1 < m || b.x2 > W - m || b.y2 > H - m) add('margin', 'warning', `${label(it)} comes within ${Math.round(m / MM)} mm of the edge.`, [it.id])
  }
  if (bg && layout === 'scene') {
    const b = box(bg)
    const bleed = b.x1 <= 0 && b.y1 <= 0 && b.x2 >= W && b.y2 >= H
    const even = Math.abs(b.x1 - (W - b.x2)) < 0.02 * W && Math.abs(b.y1 - (H - b.y2)) < 0.02 * H && b.x1 > 0 && b.y1 > 0
    if (!bleed && !even) add('scene-border', 'warning', 'A scene either fills the card or has an even cream border.', [bg.id])
  }

  // overlaps: a pile-up of illustrations is never intended
  for (const it of elements) {
    const others = elements.filter((o) => o !== it && overlapArea(box(it), box(o)) > 0.1 * Math.min(area(box(it)), area(box(o))))
    if (others.length >= 2) add('overlap', 'warning', `${label(it)} overlaps ${others.length} other illustrations; keep elements apart unless they belong together.`, [it.id, ...ids(others)])
  }

  // standing things stand on something (the background of a vignette or scene is assumed to have ground)
  if (layout === 'single') {
    for (const it of elements.filter((i) => meta(i).needsGround)) {
      const b = box(it)
      const base = elements.some((o) => o !== it && overlapsX(b, box(o)) && box(o).y1 <= b.y2 + 0.03 * H && box(o).y2 >= b.y2 - 0.05 * H)
      if (!base) add('grounded', 'warning', `${label(it)} floats: give it something to stand on (grass, a rug, a shadow).`, [it.id])
    }
  }

  // how elements are handled
  for (const it of images) {
    if (meta(it).mirror === false && it.scaleX < 0) add('mirror', 'error', `${label(it)} may not be mirrored.`, [it.id])
  }
  for (const it of items) {
    if (it.opacity < 1) add('opacity', 'warning', `${label(it)} is see-through (${Math.round(it.opacity * 100)}%); the style has no transparency.`, [it.id])
    const rot = ((it.rotation % 360) + 360) % 360
    const tilt = Math.min(rot, 360 - rot)
    if (tilt > R.maxRotation && meta(it).kind !== 'ornament' && it !== bg) add('upright', 'warning', `${label(it)} is tilted ${Math.round(tilt)}°; keep things upright.`, [it.id])
  }

  // 5. text
  if (texts.length > R.maxTextItems) add('text-count', 'error', `At most ${R.maxTextItems} text parts, not ${texts.length}.`, ids(texts))
  const words = texts.reduce((n, t) => n + t.text.trim().split(/\s+/).filter(Boolean).length, 0)
  if (words > R.maxWords) add('text-length', 'error', `The text is ${words} words; keep it to ${R.maxWords}.`, ids(texts))
  const lines = texts.reduce((n, t) => n + lineCount(t), 0)
  if (lines > R.maxLines) add('text-length', 'error', `The text takes about ${lines} lines; keep it to ${R.maxLines}.`, ids(texts))
  const fonts = new Set(texts.map((t) => t.fontFamily))
  if (fonts.size > R.maxFonts) add('text-fonts', 'error', `At most ${R.maxFonts} lettering styles, not ${fonts.size}.`, ids(texts))

  for (const t of texts) {
    if (!t.text.trim()) { add('text-empty', 'error', 'Empty text.', [t.id]); continue }
    if (!R.handFonts.includes(t.fontFamily)) add('text-font', 'warning', `"${t.fontFamily}" is not a hand-lettered font.`, [t.id])
    if (near(t.fill, '#000000', 60)) add('text-color', 'error', 'No pure black text: use the ink colour.', [t.id])
    else if (!R.palette.some((c) => near(t.fill, c, R.colorTolerance)) || R.paperColors.some((c) => near(t.fill, c, R.colorTolerance))) {
      add('text-color', 'error', `Text colour ${t.fill} is not one of the palette's colours.`, [t.id])
    }
    const cap = (0.7 * t.fontSize * Math.abs(t.scaleY)) / H
    if (cap < R.capHeight[0]) add('text-size', 'warning', `The text is small (capitals ${pct(cap)} of the card height, aim for ${pct(R.capHeight[0])}–${pct(R.capHeight[1])}).`, [t.id])
    if (cap > R.capHeight[1]) add('text-size', 'warning', `The text is large (capitals ${pct(cap)} of the card height, aim for ${pct(R.capHeight[0])}–${pct(R.capHeight[1])}); it should be quieter than the picture.`, [t.id])

    const tb = box(t)
    const hit = elements.filter((e) => overlapArea(tb, box(e)) > 0.1 * area(tb))
    if (hit.length) add('text-overlap', 'error', 'Text is never placed across an illustration.', [t.id, ...ids(hit)])
    if (bg && layout === 'vignette' && overlapArea(tb, box(bg)) > 0.1 * area(tb)) add('text-on-paper', 'warning', 'Text normally sits on the cream paper, outside the vignette.', [t.id, bg.id])

    if (!sideBySide) {
      const off = Math.abs((tb.x1 + tb.x2) / 2 - W / 2) / W
      if (off > R.centreTolerance || t.align !== 'center') add('text-centred', 'warning', 'Centre the text (or put it beside the picture on a landscape card).', [t.id])
      if (block) {
        const b = box(block)
        const above = tb.y2 <= b.y1 + 0.02 * H
        const below = tb.y1 >= b.y2 - 0.02 * H
        if (!above && !below) add('text-place', 'warning', 'Put the text below the picture (or above it).', [t.id])
      }
    }
  }

  // 6. colour (only known for graphics with metadata)
  const used = new Set<string>()
  for (const it of images) {
    for (const c of meta(it).colors ?? []) {
      const p = R.palette.find((p) => near(c, p, R.colorTolerance))
      if (p) used.add(p)
      else add('palette', 'warning', `${label(it)} has colour ${c}, which is not in the palette.`, [it.id])
    }
  }
  for (const t of texts) {
    const p = R.palette.find((p) => near(t.fill, p, R.colorTolerance))
    if (p) used.add(p)
  }
  for (const p of R.paperColors) used.delete(p)
  used.delete('#26231f') // ink does not count as a colour
  if (used.size > R.maxPaletteColors) add('color-count', 'warning', `${used.size} colours on the card; one main colour and a few accents read calmer.`)

  return { ok: !issues.some((i) => i.severity === 'error'), layout, issues }
}

// --- geometry -------------------------------------------------------------------------------------------------

/** axis-aligned bounds of an item, including scale (negative when mirrored) and rotation around its origin */
export function bounds(it: CardItem): Box {
  const w = it.width
  const h = it.type === 'image' ? it.height : lineCount(it) * it.fontSize * 1.1
  const rad = (it.rotation * Math.PI) / 180
  const cos = Math.cos(rad), sin = Math.sin(rad)
  const pts = [[0, 0], [w, 0], [w, h], [0, h]].map(([px, py]) => {
    const sx = px! * it.scaleX, sy = py! * it.scaleY
    return [it.x + sx * cos - sy * sin, it.y + sx * sin + sy * cos] as const
  })
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
}

/** lines a text takes: its own line breaks plus an estimate of the wrapping (handwriting fonts are narrow: ~0.45 em per character) */
export function lineCount(t: TextItem): number {
  const perLine = Math.max(1, Math.floor(t.width / (0.45 * t.fontSize)))
  return t.text.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0)
}

const area = (b: Box) => Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1)
const overlapsX = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2
function overlapArea(a: Box, b: Box) {
  return Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1))
}
/** the part of a that lies inside b (0..1) */
const inside = (a: Box, b: Box) => (area(a) ? overlapArea(a, b) / area(a) : 0)

// --- colour and labels -----------------------------------------------------------------------------------------

function rgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const v = parseInt(h.slice(0, 6), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}
function near(a: string, b: string, tolerance: number) {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b)
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) <= tolerance
}
/** a fraction as a percentage, with one decimal below 10% so close values stay distinguishable */
const pct = (f: number) => `${f < 0.1 ? (Math.round(f * 1000) / 10).toString() : Math.round(f * 100)}%`
function label(it: CardItem) {
  return it.type === 'text' ? `Text "${it.text.slice(0, 20)}"` : `"${it.src.split('/').pop()}"`
}
