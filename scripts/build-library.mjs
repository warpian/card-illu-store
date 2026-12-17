// Builds public/library/library.json from the folders in public/library: each folder is a category, each .svg,
// .png, .jpg or .webp in it an illustration. Labels come from categories.json (category) and the file name
// ("rode-tulp.svg" becomes "Rode tulp"). Run by npm run dev / build / generate, so new files only need to be dropped in.
//
// Per illustration it also records the natural size (so the card generator keeps proportions) and, when the folder
// has a meta.json ({ "rode-tulp.svg": { "kind": "plant", ... } }), its metadata for the design rules (see AssetMeta in
// shared/design-rules.ts).
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('../public/library/', import.meta.url).pathname
const labels = existsSync(join(root, 'categories.json')) ? JSON.parse(readFileSync(join(root, 'categories.json'), 'utf8')) : {}
const label = (name) => name.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase())

const folders = readdirSync(root).filter((f) => statSync(join(root, f)).isDirectory())
const order = Object.keys(labels)
folders.sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999) || a.localeCompare(b))

const categories = folders.map((folder) => {
  const metaFile = join(root, folder, 'meta.json')
  const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')) : {}
  return {
    id: folder,
    label: labels[folder] ?? label(folder),
    items: readdirSync(join(root, folder))
      .filter((f) => /\.(svg|png|jpe?g|webp)$/i.test(f))
      .sort()
      .map((f) => ({
        id: `${folder}/${f}`,
        label: label(f.replace(/\.[^.]+$/, '')),
        src: `/library/${folder}/${f}`,
        ...imageSize(join(root, folder, f)),
        ...(meta[f] ? { meta: meta[f] } : {}),
      })),
  }
}).filter((c) => c.items.length)

writeFileSync(join(root, 'library.json'), JSON.stringify({ categories }, null, 2) + '\n')
console.log(`library: ${categories.reduce((n, c) => n + c.items.length, 0)} illustrations in ${categories.length} categories`)

/** { width, height } of an SVG, PNG or JPEG, or {} when it can't be read */
function imageSize(file) {
  try {
    if (/\.svg$/i.test(file)) {
      const tag = readFileSync(file, 'utf8').match(/<svg\b[^>]*>/i)?.[0] ?? ''
      const attr = (n) => parseFloat(tag.match(new RegExp(`\\s${n}="([\\d.]+)`))?.[1] ?? '')
      const box = tag.match(/viewBox="[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)"/)
      const width = attr('width') || parseFloat(box?.[1] ?? ''), height = attr('height') || parseFloat(box?.[2] ?? '')
      return width && height ? { width, height } : {}
    }
    const b = readFileSync(file)
    if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) }
    if (b[0] === 0xff && b[1] === 0xd8) {
      // walk the JPEG markers to the first start-of-frame
      for (let i = 2; i < b.length - 9;) {
        if (b[i] !== 0xff) { i++; continue }
        const marker = b[i + 1]
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) }
        i += 2 + b.readUInt16BE(i + 2)
      }
    }
  } catch {
    // unreadable: no size
  }
  return {}
}
