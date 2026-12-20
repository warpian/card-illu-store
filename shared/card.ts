// The card format, shared by the browser (rendering, export) and the server (generation, design rules).
// Sizes are in card units: 10 units per millimetre, so an A6 card (148 x 105 mm) is 1480 x 1050.

export type Orientation = 'landscape' | 'portrait'
export type Side = 'front' | 'back'

interface BaseItem {
  id: string
  x: number
  y: number
  rotation: number
  scaleX: number
  scaleY: number
  opacity: number
}

export interface ImageItem extends BaseItem {
  type: 'image'
  src: string
  width: number
  height: number
}

export interface TextItem extends BaseItem {
  type: 'text'
  text: string
  fontFamily: string
  fontSize: number
  fill: string
  align: 'left' | 'center' | 'right'
  width: number
}

export type CardItem = ImageItem | TextItem

export interface CardFront {
  background: string
  items: CardItem[]
}

export interface Card {
  version: 1
  orientation: Orientation
  /** the base card the front is made from, and the customer's choices (shared/base-cards.ts) */
  base?: { id: string; choices: Record<string, string> }
  front: CardFront
  back: {
    background: string
    message: string
    messageFont: string
    messageColor: string
    address: string[]
    items: CardItem[]
  }
}

export const MM = 10
export const CARD_LONG = 148 * MM
export const CARD_SHORT = 105 * MM
/** Illu-ster's cards have round corners: about 4 mm, measured on the product photos (reference/illu-wholesale) */
export const CORNER_RADIUS = 4 * MM

/** the paper the cards are printed on (a scan, made card-sized by scripts/prepare-art.ts). The editor draws it under
 * both sides and multiplies everything else onto it, as ink on paper; a print file leaves it out. */
export function paperFor(orientation: Orientation) {
  return `/cards/paper-${orientation}.webp`
}

export function cardSize(orientation: Orientation) {
  return orientation === 'landscape' ? { width: CARD_LONG, height: CARD_SHORT } : { width: CARD_SHORT, height: CARD_LONG }
}

/** the fonts the card can use (all bundled via Fontsource) */
export const FONTS = [
  { value: 'Caveat', title: 'Handschrift' },
  { value: 'Amatic SC', title: 'Getekend' },
  { value: 'Playfair Display', title: 'Klassiek' },
  { value: 'Nunito', title: 'Eenvoudig' },
]
