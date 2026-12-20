// The postcard being made: one card per browser, kept in localStorage. The front is a base card with the customer's
// choices (shared/base-cards.ts, useBaseCard.ts); the back's message and address are filled in by the customer.
import { cardSize, type Card, type CardFront, type Orientation } from '#shared/card'

export type { Card, CardFront, CardItem, ImageItem, Orientation, Side, TextItem } from '#shared/card'
export { CARD_LONG, CARD_SHORT, CORNER_RADIUS, FONTS, MM } from '#shared/card'

const STORAGE_KEY = 'illu-card:v1'

function newCard(): Card {
  return {
    version: 1,
    orientation: 'portrait',
    front: { background: '#f2ece0', items: [] },
    back: {
      background: '#fffaf3',
      message: '',
      messageFont: 'Caveat',
      messageColor: '#2f2a26',
      address: ['', '', '', ''],
      items: [],
    },
  }
}

// one shared state for the page
const card = ref<Card>(newCard())
let loaded = false

/** writes the card to localStorage; call after every finished change */
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(card.value))
  } catch {
    // private mode or full: the card just isn't kept
  }
}

function size(orientation = card.value.orientation) {
  return cardSize(orientation)
}

/** a new front (another base card, or other choices) replaces the old one; the message and address on the back stay */
function setFront(orientation: Orientation, front: CardFront, base: NonNullable<Card['base']>) {
  card.value = { ...card.value, orientation, front, base }
  save()
}

const hasFront = computed(() => card.value.front.items.length > 0)

function reset() {
  card.value = newCard()
  save()
}

/** loads the saved card; once, in the browser */
function load() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    const json = localStorage.getItem(STORAGE_KEY)
    if (json) {
      const saved = JSON.parse(json) as Card
      if (saved.version === 1) {
        card.value = { ...newCard(), ...saved, back: { ...newCard().back, ...saved.back } }
        // a front not made from a base card (the old editor or the AI generator, now gone): keep only the back
        if (!saved.base) {
          const { prompt: _, ...rest } = card.value as Card & { prompt?: string }
          card.value = { ...rest, orientation: newCard().orientation, front: newCard().front }
        }
      }
    }
  } catch {
    // unreadable: start fresh
  }
}

export function useCard() {
  return { card, hasFront, size, load, save, setFront, reset }
}
