// Checks a card against the design rules: npm run check-card -- card.json [--assets assets.json] [--layout vignette] [--json]
// card.json is a card as the editor keeps it (the value of localStorage "illu-card:v1"). assets.json maps an image
// src to its metadata (see AssetMeta in shared/design-rules.ts). Exits with 1 when the card breaks a rule.
import { readFileSync } from 'node:fs'
import { checkCard, type Layout } from '../shared/design-rules.ts'

const args = process.argv.slice(2)
const opt = (name: string) => {
  const i = args.indexOf(name)
  return i >= 0 ? args.splice(i, 2)[1] : undefined
}
const json = args.includes('--json') && args.splice(args.indexOf('--json'), 1).length > 0
const assets = opt('--assets')
const layout = opt('--layout') as Layout | undefined
const file = args[0]
if (!file) {
  console.error('usage: npm run check-card -- card.json [--assets assets.json] [--layout single|vignette|frame|scene] [--json]')
  process.exit(2)
}

const card = JSON.parse(readFileSync(file, 'utf8'))
const result = checkCard(card, { layout, assets: assets ? JSON.parse(readFileSync(assets, 'utf8')) : undefined })

if (json) {
  console.log(JSON.stringify(result, null, 2))
} else {
  const errors = result.issues.filter((i) => i.severity === 'error').length
  console.log(`${file}: ${result.layout} layout, ${errors} errors, ${result.issues.length - errors} warnings`)
  for (const i of result.issues) console.log(`  ${i.severity === 'error' ? 'ERROR' : 'warn '}  ${i.rule.padEnd(14)} ${i.message}`)
}
process.exit(result.ok ? 0 : 1)
