// 프롬프트 조립에 쓰이는 프리셋 데이터.
// 각 항목의 token 문자열이 최종 프롬프트에 그대로 삽입된다.

export const ASPECT_RATIOS = [
  { id: '2:3', label: '2:3 세로', token: '2:3 portrait' },
  { id: '3:2', label: '3:2 가로', token: '3:2 landscape' },
  { id: '1:1', label: '1:1 정방', token: '1:1 square' },
  { id: '9:16', label: '9:16 숏폼', token: '9:16 vertical' },
  { id: '16:9', label: '16:9 와이드', token: '16:9 widescreen' },
]

export const CAMERA_ANGLES = [
  { id: 'front', label: '정면', token: 'front-facing straight-on angle, subject looking toward camera' },
  { id: 'profile', label: '측면', token: 'side profile view at a 90-degree angle' },
  { id: 'low', label: '로우앵글', token: 'dramatic low-angle shot from below looking up, powerful and dominant' },
  { id: 'high', label: '하이앵글', token: 'high-angle shot from above looking down' },
  { id: 'closeup', label: '클로즈업', token: 'tight close-up on the face, shallow depth of field, detailed skin texture' },
  { id: 'full', label: '전신', token: 'full-body shot from head to toe, entire outfit visible' },
]

// 분위기 프리셋 — 반드시 조명 + 색감 방향을 포함해 촌스러운 결과를 방지한다.
export const MOOD_PRESETS = [
  { id: 'cine-cool', label: 'Cinematic Cool', token: 'cinematic cool tone, teal and blue shadows, soft key light, filmic anamorphic contrast' },
  { id: 'golden', label: 'Golden Hour', token: 'warm golden hour sunlight, soft amber glow, backlit rim light, dreamy atmospheric haze' },
  { id: 'studio', label: 'Studio Clean', token: 'clean studio softbox lighting, neutral balanced color, crisp high-key editorial fashion look' },
  { id: 'noir', label: 'Noir', token: 'dramatic low-key noir lighting, hard chiaroscuro shadows, desaturated cool palette, single hard light source' },
  { id: 'neon', label: 'Neon Night', token: 'vibrant neon night lighting, magenta and cyan glow, urban cinematic color grade, wet reflective highlights' },
  { id: 'pastel', label: 'Pastel Soft', token: 'soft diffused pastel lighting, gentle pink and cream tones, airy low-contrast dreamy grade' },
  { id: 'vogue', label: 'Vogue Editorial', token: 'high fashion editorial lighting, dramatic beauty-dish key light, glossy magazine color grade, refined and elegant' },
  { id: 'overcast', label: 'Overcast Film', token: 'soft overcast natural daylight, muted cinematic color, subtle teal-green film emulation, understated realism' },
]
