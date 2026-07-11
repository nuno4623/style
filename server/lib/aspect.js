// aspect id → 각 엔진이 받는 크기/힌트로 변환.
// OpenAI gpt-image-1 은 고정 크기만 지원하므로 가장 가까운 값으로 매핑한다.
const OPENAI_SIZE = {
  '1:1': '1024x1024',
  '3:2': '1536x1024',
  '2:3': '1024x1536',
  '16:9': '1536x1024', // 근사(가로)
  '9:16': '1024x1536', // 근사(세로)
}

export function openaiSize(aspectId) {
  return OPENAI_SIZE[aspectId] || '1024x1024'
}

// Gemini 는 프롬프트/설정으로 비율을 유도. 텍스트 힌트로 전달.
export function aspectHint(aspectId) {
  return aspectId ? `${aspectId} aspect ratio` : ''
}
