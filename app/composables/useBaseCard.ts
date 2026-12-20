// Turns a base card (shared/base-cards.ts) and the customer's choices into the card's front: an image layer with a
// colour option shows the chosen colour version, a text layer the chosen text.
import type { BaseCard, Choices, ColorOption } from '#shared/base-cards'
import type { CardFront, CardItem } from '#shared/card'

const base = { rotation: 0, scaleX: 1, scaleY: 1, opacity: 1 }

export function buildFront(card: BaseCard, choices: Choices): CardFront {
  const items: CardItem[] = []
  for (const [i, layer] of card.layers.entries()) {
    const id = `${card.id}-${i}`
    if (layer.type === 'image') {
      const option = card.options.find((o): o is ColorOption => o.type === 'colors' && o.id === layer.colors)
      const set = option?.sets.find((s) => s.id === choices[option.id]) ?? option?.sets[0]
      const src = set?.src ?? layer.src
      items.push({ ...base, id, type: 'image', src, x: layer.x, y: layer.y, width: layer.width, height: layer.height })
    } else {
      const text = (choices[layer.option] ?? '').trim()
      if (!text) continue
      items.push({
        ...base, id, type: 'text', text, fontFamily: layer.fontFamily, fontSize: layer.fontSize, fill: layer.fill,
        align: 'center', x: layer.x, y: layer.y, width: layer.width,
      })
    }
  }
  return { background: card.background, items }
}
