// WaveSpeed 경유 Higgsfield Soul — 제출 후 폴링하는 비동기 API.
// https://wavespeed.ai  (POST /api/v3/{model} → id → GET /api/v3/predictions/{id}/result)

const BASE = 'https://api.wavespeed.ai/api/v3'

// Soul 이 받는 종횡비 문자열로 매핑. 2.39:1 은 미지원이라 가장 넓은 값으로 근사
// (프롬프트에 이미 "2.39:1 cinemascope" 힌트가 들어가므로 크롭 전제).
const ASPECT_MAP = {
  '16:9': '16:9',
  '9:16': '9:16',
  '1:1': '1:1',
  '3:2': '3:2',
  '2:3': '2:3',
  '2.39:1': '16:9',
}

const toDataUri = (img) =>
  `data:${img.mimetype || 'image/png'};base64,${img.buffer.toString('base64')}`

async function submit({ modelPath, payload, apiKey }) {
  const r = await fetch(`${BASE}/${modelPath}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) {
    const msg = j.message || j.error || JSON.stringify(j).slice(0, 300)
    const err = new Error(`WaveSpeed 제출 실패 (${r.status}): ${msg}`)
    err.status = r.status
    throw err
  }
  const id = j.data?.id
  if (!id) throw new Error('WaveSpeed 응답에 작업 id 가 없습니다.')
  return id
}

async function poll({ id, apiKey, timeoutMs = 180_000 }) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const r = await fetch(`${BASE}/predictions/${id}/result`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    })
    const j = await r.json().catch(() => ({}))
    const status = j.data?.status
    if (status === 'completed') {
      const url = j.data?.outputs?.[0]
      if (!url) throw new Error('WaveSpeed 완료 응답에 출력 URL 이 없습니다.')
      return url
    }
    if (status === 'failed') {
      throw new Error(`WaveSpeed 생성 실패: ${j.data?.error || '원인 미상'}`)
    }
    await new Promise((res) => setTimeout(res, 2000))
  }
  throw new Error('WaveSpeed 생성 타임아웃 (180초).')
}

export async function generate({ prompt, aspectId, personImages = [], refImages = [], model }) {
  const apiKey = process.env.WAVESPEED_API_KEY
  if (!apiKey) throw new Error('WAVESPEED_API_KEY 가 설정되지 않았습니다.')

  const modelPath = model || process.env.WAVESPEED_SOUL_MODEL || 'higgsfield/soul'
  const payload = {
    prompt,
    enable_base64_output: false,
  }
  if (aspectId) payload.aspect_ratio = ASPECT_MAP[aspectId] || aspectId

  // 캐릭터/레퍼런스를 data URI 로 첨부. 엔드포인트가 이미지 입력을 안 받으면
  // 400 이 떨어지므로 그 경우 텍스트 전용으로 1회 강등 재시도한다.
  const images = [...personImages, ...refImages].slice(0, 4).map(toDataUri)
  let id
  try {
    id = await submit({ modelPath, payload: images.length ? { ...payload, images } : payload, apiKey })
  } catch (e) {
    if (images.length && e.status === 400) {
      id = await submit({ modelPath, payload, apiKey })
    } else {
      throw e
    }
  }

  const url = await poll({ id, apiKey })
  const imgRes = await fetch(url)
  if (!imgRes.ok) throw new Error(`결과 이미지 다운로드 실패 (${imgRes.status})`)
  const buffer = Buffer.from(await imgRes.arrayBuffer())
  const mime = imgRes.headers.get('content-type') || 'image/png'
  return { buffer, mime: mime.includes('jpeg') ? 'image/jpeg' : 'image/png' }
}
