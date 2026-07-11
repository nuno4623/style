// 백엔드 호출 헬퍼.

export async function fetchHealth() {
  const r = await fetch('/api/health')
  if (!r.ok) throw new Error('health 실패')
  return r.json()
}

export async function fetchJobs() {
  const r = await fetch('/api/jobs')
  if (!r.ok) throw new Error('jobs 실패')
  return (await r.json()).jobs || []
}

export async function openFolder() {
  await fetch('/api/open-folder', { method: 'POST' })
}

// StyleThief: 레퍼런스 이미지 → 미감 6축 속성 JSON.
export async function analyzeReference(refFiles) {
  const fd = new FormData()
  for (const f of refFiles || []) fd.append('refs', f)
  const r = await fetch('/api/analyze', { method: 'POST', body: fd })
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || '분석 실패')
  return data.attributes
}

// 한 건 생성. person/ref 는 File 객체 배열.
export async function generateOne({ prompt, aspectId, provider, angleLabel, moodLabel, personFiles, refFiles, purpose }) {
  const fd = new FormData()
  fd.append('prompt', prompt)
  fd.append('aspectId', aspectId || '')
  if (provider) fd.append('provider', provider)
  if (purpose) fd.append('purpose', purpose)
  fd.append('angleLabel', angleLabel || '')
  fd.append('moodLabel', moodLabel || '')
  for (const f of personFiles || []) fd.append('person', f)
  for (const f of refFiles || []) fd.append('refs', f)

  const r = await fetch('/api/generate', { method: 'POST', body: fd })
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || '생성 실패')
  return data
}
