// StyleThief 4단계 — 속성 6축 → 영상/키프레임 프롬프트 변환.
// 전부 로컬 문자열 조립 (API 호출 0회).
//
// 규칙 출처: AI영상제작_기본가이드_v2.1 + 이미지영상_프롬프트가이드_통합본
// - "1 프롬프트 = 1 역할": I2V 영상 프롬프트에는 모션·카메라·분위기만.
//   조명·색감·구도·렌즈는 키프레임(이미지)이 이미 담당 — 다시 실으면 깜빡임·드리프트.
// - Kling: (subject) 괄호 표기, 모션은 구체적 동사, I2V 는 장면 재묘사 생략.
// - Seedance: 맨 위 샷수·길이·화면비 선언, 주 카메라 지시 하나만, 리듬 언어(slow/smooth),
//   긍정 프레이밍(부정 지시에 약함), @image_1 참조 문법.
// - Flow: 정지/사전동작(pre-action) 상태만 묘사 — 모션 금지.

const axisText = (axes, id) => {
  const v = axes?.[id]
  return v?.on && v.text?.trim() ? v.text.trim() : ''
}

// 주 카메라 무브는 하나만 (겹치면 지터).
export const CAMERA_MOVES = [
  'static camera with subtle push in',
  'slow push in',
  'slow pull back',
  'tracking shot following the subject',
  'slow orbit around the subject',
  'handheld follow with gentle sway',
  'crane up slowly revealing the space',
  'slow pan from left to right',
]

// Kling: 주체 + 움직임 + (장면) + 카메라 + 분위기
export function buildKlingPrompt({ axes, scene, cameraMove, i2v = true }) {
  const mood = axisText(axes, 'mood')
  const motion = scene?.trim() || 'subtle natural movement, breathing softly, slight weight shifts'

  if (i2v) {
    // 입력 이미지(키프레임)가 장면·조명·색감 담당 — 주체+움직임+카메라+분위기만
    return ['(the person from the input image)', motion, cameraMove, mood]
      .filter(Boolean)
      .join(', ')
  }

  return [
    '(subject)',
    motion,
    axisText(axes, 'composition'),
    cameraMove,
    axisText(axes, 'lighting'),
    axisText(axes, 'color'),
    mood,
  ]
    .filter(Boolean)
    .join(', ')
}

// Seedance: 상단 선언 → 주체·동작 → 카메라(하나) → 리듬 언어, 60~100단어 감각
export function buildSeedancePrompt({ axes, scene, cameraMove, aspect, seconds = 5, i2v = true }) {
  const head = `one shot, ${seconds} seconds, ${aspect?.id || '16:9'}.`
  const mood = axisText(axes, 'mood')
  const motion = scene?.trim() || 'subtle natural movement, calm and steady presence'

  if (i2v) {
    return (
      `${head} @image_1 is the keyframe — keep the same subject, same lighting and same palette throughout. ` +
      `${motion}. ${cameraMove} as the only camera movement, slow and smooth rhythm, natural motion` +
      (mood ? `, ${mood}` : '') +
      '.'
    )
  }

  const style = [axisText(axes, 'lighting'), axisText(axes, 'color'), mood].filter(Boolean).join(', ')
  return `${head} ${motion}. ${style ? style + '. ' : ''}${cameraMove} as the only camera movement, natural smooth motion.`
}

// Flow: 키프레임용 — 정지/사전동작 상태 + 조명·색감·카메라(렌즈) 전부 포함 (이미지 프롬프트라서)
export function buildFlowPrompt({ axes, scene }) {
  const pre = scene?.trim()
    ? `frozen in pre-action stillness, a beat before: ${scene.trim()}`
    : 'frozen in pre-action stillness'
  return [
    `the character ${pre}`,
    axisText(axes, 'pose'),
    axisText(axes, 'composition'),
    axisText(axes, 'lighting'),
    axisText(axes, 'color'),
    axisText(axes, 'camera'),
    axisText(axes, 'mood'),
  ]
    .filter(Boolean)
    .join(', ')
}
