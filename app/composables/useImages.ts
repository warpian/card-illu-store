// Loaded illustrations, shared by the editor and the exports, so each file is fetched once.
const cache = new Map<string, Promise<HTMLImageElement>>()
const ready = reactive(new Map<string, HTMLImageElement>())

export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = cache.get(src)
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => {
        ready.set(src, img)
        resolve(img)
      }
      img.onerror = () => {
        cache.delete(src)
        reject(new Error(`could not load ${src}`))
      }
      img.src = src
    })
    cache.set(src, p)
  }
  return p
}

export function useImages() {
  return { ready, loadImage }
}
