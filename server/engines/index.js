import * as openai from './openai.js'
import * as gemini from './gemini.js'
import * as wavespeed from './wavespeed.js'

const ENGINES = {
  openai: {
    generate: openai.generate,
    model: () => process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1',
    ready: () => Boolean(process.env.OPENAI_API_KEY),
    maxRefs: 14,
  },
  gemini: {
    generate: gemini.generate,
    model: () => process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image',
    // 캐릭터 시트는 신원 보존이 중요하므로 상위 모델 사용 (미설정 시 기본 모델)
    sheetModel: () => process.env.GEMINI_SHEET_MODEL || process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image',
    ready: () => Boolean(process.env.GEMINI_API_KEY),
    maxRefs: 14,
  },
  // StyleThief 고급 생성 — Higgsfield Soul (WaveSpeed 경유)
  wavespeed: {
    generate: wavespeed.generate,
    model: () => process.env.WAVESPEED_SOUL_MODEL || 'higgsfield/soul',
    ready: () => Boolean(process.env.WAVESPEED_API_KEY),
    maxRefs: 4,
  },
}

export function defaultProvider() {
  const p = (process.env.IMAGE_PROVIDER || 'openai').toLowerCase()
  return ENGINES[p] ? p : 'openai'
}

// 요청이 지정한 provider(없으면 기본값)를 고르되, 유효성 검증.
export function getEngine(provider) {
  const key = (provider || defaultProvider()).toLowerCase()
  const engine = ENGINES[key]
  if (!engine) throw new Error(`알 수 없는 provider: ${provider}`)
  return { key, ...engine }
}

export function engineStatus() {
  return Object.fromEntries(
    Object.entries(ENGINES).map(([k, e]) => [k, { ready: e.ready(), model: e.model() }])
  )
}
