import OpenAI, { toFile } from 'openai'
import { openaiSize } from '../lib/aspect.js'

// OpenAI gpt-image-1 — images/edits 로 다중 이미지 편집.
// (별도 라벨링 API가 없어 person 을 앞에 두고 프롬프트로 역할을 설명한다)
export async function generate({ prompt, aspectId, personImages = [], refImages = [], model }) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY 가 설정되지 않았습니다.')

  const client = new OpenAI({ apiKey })

  const images = [...personImages, ...refImages]
  const files = await Promise.all(
    images.map((img, i) =>
      toFile(img.buffer, img.originalname || `img-${i}.png`, { type: img.mimetype || 'image/png' })
    )
  )

  const rolePrefix =
    `The first ${personImages.length} image(s) define the person's identity, face and body — keep them exactly. ` +
    `The remaining image(s) are style references — copy only look, pose, styling and composition, never their faces. `

  const res = await client.images.edit({
    model: model || 'gpt-image-1',
    image: files,
    prompt: rolePrefix + prompt,
    size: openaiSize(aspectId),
    n: 1,
  })

  const b64 = res.data?.[0]?.b64_json
  if (!b64) throw new Error('OpenAI 응답에 이미지가 없습니다.')
  return { buffer: Buffer.from(b64, 'base64'), mime: 'image/png' }
}
