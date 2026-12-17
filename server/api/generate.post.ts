// POST /api/generate { prompt, orientation?, locale? } → the generated front of a card plus its design-rule check.
// Errors carry data.code (and data.max for tooLong): the page shows the text errors.<code> in the visitor's language
// (i18n/locales); statusMessage is the English text, for logs.
// Needs Anthropic credentials on the server: ANTHROPIC_API_KEY (or `ant auth login` when developing).
import Anthropic from '@anthropic-ai/sdk'
import type { LibraryCategory, Orientation } from '#shared/card'
import { generateCard, GenerateError } from '../utils/card-generator'
// bundled at build time (npm run build regenerates it first), so the server needs no file access
import library from '../../public/library/library.json'

const MAX_PROMPT = 500
const LIMIT = { requests: 20, perMs: 60 * 60 * 1000 } // per visitor (IP address)
const recent = new Map<string, number[]>()
// the site's languages (nuxt.config.ts > i18n), named in English for Claude
const LANGUAGES: Record<string, string> = { nl: 'Dutch', en: 'English', de: 'German', fr: 'French' }

type Code = 'noPrompt' | 'tooLong' | 'tooMany' | 'refused' | 'failed' | 'unavailable' | 'busy'
const fail = (statusCode: number, code: Code, statusMessage: string, extra: Record<string, unknown> = {}) =>
  createError({ statusCode, statusMessage, data: { code, ...extra } })

export default defineEventHandler(async (event) => {
  const body = await readBody<{ prompt?: unknown; orientation?: unknown; locale?: unknown }>(event)
  const prompt = typeof body?.prompt === 'string' ? body.prompt.trim() : ''
  if (!prompt) throw fail(400, 'noPrompt', 'Describe the card you would like.')
  if (prompt.length > MAX_PROMPT) throw fail(400, 'tooLong', `At most ${MAX_PROMPT} characters.`, { max: MAX_PROMPT })
  const language = typeof body?.locale === 'string' ? LANGUAGES[body.locale] : undefined
  const orientation = body?.orientation === 'portrait' || body?.orientation === 'landscape' ? (body.orientation as Orientation) : undefined

  // a simple brake on cost: this server runs as one process, so memory is enough
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  const now = Date.now()
  const times = (recent.get(ip) ?? []).filter((t) => now - t < LIMIT.perMs)
  if (times.length >= LIMIT.requests) throw fail(429, 'tooMany', 'Too many cards from this address; try again in an hour.')
  recent.set(ip, [...times, now])

  try {
    return await generateCard({ prompt, orientation, language }, (library as { categories: LibraryCategory[] }).categories)
  } catch (e) {
    if (e instanceof GenerateError) {
      throw e.kind === 'refused' ? fail(422, 'refused', 'No card for this request.') : fail(502, 'failed', 'Making the card failed.')
    }
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error('generate: no valid Anthropic credentials', e.message)
      throw fail(503, 'unavailable', 'Card generation is not available.')
    }
    if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) {
      console.error('generate: Anthropic busy', e.message)
      throw fail(503, 'busy', 'Busy; try again shortly.')
    }
    if (e instanceof Anthropic.APIError) {
      console.error('generate: Anthropic API error', e.status, e.message)
      throw fail(502, 'failed', 'Making the card failed.')
    }
    if (e instanceof Error && /credentials|api key|apiKey|authToken/i.test(e.message)) {
      console.error('generate: no Anthropic credentials configured', e.message)
      throw fail(503, 'unavailable', 'Card generation is not available.')
    }
    throw e
  }
})
