// 최종 프롬프트 자동조립.
// base(동일 인물 유지 + 레퍼런스 룩/포즈/스타일) + 카메라앵글 + 분위기 + extra direction

const BASE =
  'the exact same person from the character image, keeping identity, face and body consistent, ' +
  'rendered in the look, pose, styling and composition of the reference image(s)'

export function buildPrompt({ aspect, angle, mood, extra, personMeta }) {
  const parts = [BASE]

  if (personMeta?.trim()) parts.push(`character notes: ${personMeta.trim()}`)
  if (aspect?.token) parts.push(`${aspect.token} aspect ratio`)
  if (angle?.token) parts.push(angle.token)
  if (mood?.token) parts.push(mood.token)
  if (extra?.trim()) parts.push(extra.trim())

  return parts.join(', ')
}

// 배치 매트릭스: 선택된(또는 전체) 카메라앵글 × 분위기 조합을 만든다.
export function buildMatrix({ angles, moods, base }) {
  const jobs = []
  for (const angle of angles) {
    for (const mood of moods) {
      jobs.push({
        angle,
        mood,
        prompt: buildPrompt({ ...base, angle, mood }),
      })
    }
  }
  return jobs
}
