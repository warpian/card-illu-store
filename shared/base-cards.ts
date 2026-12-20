// The base cards: Illu-ster designs in which the customer may change a few things. Each card has layers (its
// illustrations and its text, placed by the designer) and options:
// - colors: the colour versions of an illustration (e.g. the camper van in red, mint, ...); the customer picks one.
// - text: a greeting, chosen from presets per language, typed by the customer, or left off.
// Sizes are card units (10 per mm, see shared/card.ts). The art is Saskia Heijmans' original drawings made smaller
// for the web by scripts/prepare-art.ts: the files are in public/cards/<id>/, their layout in shared/art/<id>.json.
import type { Orientation } from './card'
import camperArt from './art/camper.json'

export type Locale = 'nl' | 'en' | 'de' | 'fr'
export type Localized = Record<Locale, string>

export interface ColorSet {
  id: string
  name: Localized
  /** the illustration in these colours */
  src: string
  /** the colours for the swatch: top and bottom (as on a two-tone van) */
  swatch: [string, string]
}

export interface ColorOption {
  type: 'colors'
  id: string
  label: Localized
  sets: ColorSet[]
}

export interface TextOption {
  type: 'text'
  id: string
  label: Localized
  /** suggestions per language; the first is the default */
  presets: Record<Locale, string[]>
  maxLength: number
}

export type BaseCardOption = ColorOption | TextOption

export interface ImageLayer {
  type: 'image'
  src: string
  x: number
  y: number
  width: number
  height: number
  /** the colors option whose chosen set gives this layer its picture (src is then the default) */
  colors?: string
}

export interface TextLayer {
  type: 'text'
  /** the text option whose value this layer shows */
  option: string
  fontFamily: string
  fontSize: number
  fill: string
  x: number
  y: number
  width: number
}

export interface BaseCard {
  id: string
  title: Localized
  orientation: Orientation
  /** the colour under the art */
  background: string
  /** a small picture of the whole card, for the card chooser */
  thumbnail: string
  layers: (ImageLayer | TextLayer)[]
  options: BaseCardOption[]
}

/** the customer's choices: option id → colour set id (colors) or the text itself (text; '' is no text) */
export type Choices = Record<string, string>

/** the choices a card starts with: the first colour set, the first greeting in the customer's language */
export function defaultChoices(card: BaseCard, locale: Locale): Choices {
  return Object.fromEntries(
    card.options.map((o) => [o.id, o.type === 'colors' ? o.sets[0]!.id : o.presets[locale][0] ?? '']),
  )
}

/** saved choices with what the card no longer offers (a colour set it dropped) replaced by the default */
export function validChoices(card: BaseCard, saved: Choices, locale: Locale = 'nl'): Choices {
  const defaults = defaultChoices(card, locale)
  return Object.fromEntries(
    card.options.map((o) => {
      const v = saved[o.id]
      const ok = o.type === 'colors' ? o.sets.some((s) => s.id === v) : typeof v === 'string' && v.length <= o.maxLength
      return [o.id, ok ? v! : defaults[o.id]!]
    }),
  )
}

// ---------------------------------------------------------------- the cards

type Art = typeof camperArt

/** the colour sets of an illustration, from its prepared art, with their names */
function sets(art: Art, names: Record<string, Localized>): ColorSet[] {
  return art.variants.map((v) => ({ id: v.id, name: names[v.id]!, src: v.src, swatch: v.swatch as [string, string] }))
}

/** the camper van by a campfire under the mountains at night; the van comes in the colour of the customer's own */
const camper: BaseCard = {
  id: 'camper',
  title: { nl: 'Camperbusje', en: 'Camper van', de: 'Campingbus', fr: 'Combi camping-car' },
  orientation: 'landscape',
  background: camperArt.background.color,
  thumbnail: camperArt.thumbnail,
  layers: [
    { type: 'image', src: camperArt.background.src, x: 0, y: 0, width: 1480, height: 1050 },
    { type: 'image', src: camperArt.variants[0]!.src, ...camperArt.variantBox, colors: 'van' },
  ],
  options: [
    {
      type: 'colors',
      id: 'van',
      label: { nl: 'Kleur van de bus', en: 'Colour of the van', de: 'Farbe des Busses', fr: 'Couleur du combi' },
      sets: sets(camperArt, {
        red: { nl: 'Rood', en: 'Red', de: 'Rot', fr: 'Rouge' },
        orange: { nl: 'Oranje', en: 'Orange', de: 'Orange', fr: 'Orange' },
        pink: { nl: 'Roze', en: 'Pink', de: 'Rosa', fr: 'Rose' },
        sand: { nl: 'Zand', en: 'Sand', de: 'Sand', fr: 'Sable' },
        olive: { nl: 'Olijfgroen', en: 'Olive green', de: 'Olivgrün', fr: 'Vert olive' },
        mint: { nl: 'Mintgroen', en: 'Mint green', de: 'Mintgrün', fr: 'Vert menthe' },
        brown: { nl: 'Bruin', en: 'Brown', de: 'Braun', fr: 'Marron' },
      }),
    },
  ],
}

export const BASE_CARDS: BaseCard[] = [camper]
