import { GoogleGenAI } from '@google/genai'
import { aspectHint } from '../lib/aspect.js'

const toPart = (img) => ({
  inlineData: {
    mimeType: img.mimetype || 'image/png',
    data: img.buffer.toString('base64'),
  },
})

// Google Gemini (Nano Banana) — generateContent 멀티모달.
// 이미지 역할을 텍스트 라벨로 명시해 신원(캐릭터)과 스타일(레퍼런스)이 섞이지 않게 한다.
export async function generate({ prompt, aspectId, personImages = [], refImages = [], model }) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY 가 설정되지 않았습니다.')

  const ai = new GoogleGenAI({ apiKey })

  const parts = []

  if (personImages.length) {
    parts.push({
      text:
        `CHARACTER IDENTITY (the next ${personImages.length} image(s)): ` +
        'this is the person to generate. Keep this exact face, identity and body. ' +
        'Do NOT use any face from the style reference images.',
    })
    parts.push(...personImages.map(toPart))
  }

  if (refImages.length) {
    parts.push({
      text:
        `STYLE REFERENCES (the next ${refImages.length} image(s)): ` +
        'copy ONLY the look, pose, styling, wardrobe, lighting and composition from these. ' +
        'Ignore the identity and face of any person in them.',
    })
    parts.push(...refImages.map(toPart))
  }

  parts.push({ text: `${prompt}, ${aspectHint(aspectId)}`.trim() })

  const res = await ai.models.generateContent({
    model: model || 'gemini-3.1-flash-image',
    contents: [{ role: 'user', parts }],
  })

  const outParts = res.candidates?.[0]?.content?.parts || []
  const imgPart = outParts.find((p) => p.inlineData?.data)
  if (!imgPart) {
    const text = outParts.find((p) => p.text)?.text
    throw new Error(`Gemini 응답에 이미지가 없습니다.${text ? ' ' + text.slice(0, 200) : ''}`)
  }
  return {
    buffer: Buffer.from(imgPart.inlineData.data, 'base64'),
    mime: imgPart.inlineData.mimeType || 'image/png',
  }
}

// ---- StyleThief: 레퍼런스 이미지 → 미감 6축 속성 JSON ----
const ANALYZE_PROMPT = `You are a cinematography and photography analyst.
Analyze the aesthetic of the reference image(s) and decompose it into exactly these 6 attributes:
lighting, composition, pose, camera, color, mood.

Return STRICT JSON only (no markdown fence), with this shape:
{
  "lighting":    { "en": "...", "ko": "..." },
  "composition": { "en": "...", "ko": "..." },
  "pose":        { "en": "...", "ko": "..." },
  "camera":      { "en": "...", "ko": "..." },
  "color":       { "en": "...", "ko": "..." },
  "mood":        { "en": "...", "ko": "..." }
}

Rules for each attribute:
- "en": a prompt-ready English description, 15~40 words, concrete and reproducible
  (light direction/quality/ratio, framing & negative space, body language, lens/angle/DOF,
  palette & grading, emotional tone). No people's identity, no clothing brand names.
- "ko": 한 줄 한국어 요약 (유저가 빠르게 훑는 용도).`

export async function analyze({ refImages = [], model }) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY 가 설정되지 않았습니다.')

  const ai = new GoogleGenAI({ apiKey })
  const parts = [...refImages.map(toPart), { text: ANALYZE_PROMPT }]

  const res = await ai.models.generateContent({
    model: model || process.env.GEMINI_ANALYZE_MODEL || 'gemini-3.5-flash',
    contents: [{ role: 'user', parts }],
    config: { responseMimeType: 'application/json' },
  })

  const text = res.candidates?.[0]?.content?.parts?.find((p) => p.text)?.text
  if (!text) throw new Error('분석 응답이 비어 있습니다.')

  // 모델이 코드펜스를 붙이는 경우 방어.
  const clean = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
  try {
    return JSON.parse(clean)
  } catch {
    throw new Error(`분석 JSON 파싱 실패: ${clean.slice(0, 200)}`)
  }
}
