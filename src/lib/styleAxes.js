// StyleThief — 미감 속성 6축 정의와 프롬프트 조립.
// 분석 JSON 의 en 텍스트를 유저가 편집하면 그 편집값이 그대로 조립에 들어간다.

export const AXES = [
  { id: 'lighting', label: '조명', en: 'LIGHTING' },
  { id: 'composition', label: '구도', en: 'COMPOSITION' },
  { id: 'pose', label: '포즈', en: 'POSE' },
  { id: 'camera', label: '카메라', en: 'CAMERA' },
  { id: 'color', label: '색감', en: 'COLOR' },
  { id: 'mood', label: '무드', en: 'MOOD' },
]

// 영상 스틸 공급용 종횡비 프리셋.
export const ST_ASPECTS = [
  { id: '16:9', label: '16:9', token: '16:9 widescreen' },
  { id: '9:16', label: '9:16', token: '9:16 vertical' },
  { id: '2.39:1', label: '2.39:1', token: '2.39:1 anamorphic cinemascope widescreen' },
]

// 분석 결과 → UI 상태 초기값. 각 축: 온·오프 + 강도(0~100) + 편집 가능한 텍스트.
export function toAxisState(attributes) {
  return Object.fromEntries(
    AXES.map((ax) => {
      const v = attributes?.[ax.id] || {}
      return [ax.id, { on: true, intensity: 70, text: v.en || '', ko: v.ko || '' }]
    })
  )
}

// 강도 슬라이더 값을 적용 강도 문구로 변환.
function intensityPhrase(v) {
  if (v >= 80) return 'strictly replicate'
  if (v >= 50) return 'clearly apply'
  if (v >= 25) return 'subtly apply'
  return 'add only a faint hint of'
}

const IDENTITY_BASE =
  'the exact same person from the character image(s), keeping identity, face and body perfectly consistent'

export function buildStylePrompt({ axes, scene, aspect, personMeta }) {
  const lines = [IDENTITY_BASE]
  if (personMeta?.trim()) lines.push(`character notes: ${personMeta.trim()}`)

  for (const ax of AXES) {
    const v = axes?.[ax.id]
    if (!v?.on || !v.text?.trim()) continue
    lines.push(`${ax.en} — ${intensityPhrase(v.intensity)} (${v.intensity}/100): ${v.text.trim()}`)
  }

  if (scene?.trim()) lines.push(`SCENE: ${scene.trim()}`)
  if (aspect?.token) lines.push(`${aspect.token} aspect ratio`)
  return lines.join('\n')
}

// ---- 미감 프리셋 (localStorage + JSON 파일 내보내기/가져오기) ----
const PRESET_KEY = 'stylethief-presets'

export function loadPresets() {
  try {
    return JSON.parse(localStorage.getItem(PRESET_KEY)) || []
  } catch {
    return []
  }
}

export function savePreset(name, axes, aspectId) {
  const list = loadPresets().filter((p) => p.name !== name) // 같은 이름은 덮어쓰기
  list.unshift({ name, axes, aspectId, createdAt: new Date().toISOString() })
  localStorage.setItem(PRESET_KEY, JSON.stringify(list))
  return list
}

export function deletePreset(name) {
  const list = loadPresets().filter((p) => p.name !== name)
  localStorage.setItem(PRESET_KEY, JSON.stringify(list))
  return list
}

export function exportPresets() {
  const blob = new Blob([JSON.stringify({ presets: loadPresets() }, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'stylethief-presets.json'
  a.click()
  URL.revokeObjectURL(a.href)
}

// 파일 내용 문자열 → 병합 (같은 이름은 가져온 쪽 우선)
export function importPresets(jsonText) {
  const incoming = JSON.parse(jsonText).presets || []
  const names = new Set(incoming.map((p) => p.name))
  const merged = [...incoming, ...loadPresets().filter((p) => !names.has(p.name))]
  localStorage.setItem(PRESET_KEY, JSON.stringify(merged))
  return merged
}
