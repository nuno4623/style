import { useEffect, useMemo, useState } from 'react'
import ReferencePanel from './components/ReferencePanel'
import StyleThief from './components/StyleThief'
import PersonPanel from './components/PersonPanel'
import ChipGroup from './components/ChipGroup'
import GalleryPanel from './components/GalleryPanel'
import Lightbox from './components/Lightbox'
import { ASPECT_RATIOS, CAMERA_ANGLES, MOOD_PRESETS } from './lib/presets'
import { buildPrompt, buildMatrix } from './lib/prompt'
import { fetchHealth, fetchJobs, openFolder, generateOne } from './lib/api'

let uid = 0
const nextId = () => `id-${Date.now()}-${uid++}`

export default function App() {
  // 'cast' = 기존 Copy Cast, 'thief' = StyleThief (미감 추출)
  const [mode, setMode] = useState('cast')
  const [refImages, setRefImages] = useState([])
  const [personImages, setPersonImages] = useState([])
  const [personMeta, setPersonMeta] = useState({ name: '', age: '', notes: '' })
  const [sheetBusy, setSheetBusy] = useState(false)

  const [aspect, setAspect] = useState(ASPECT_RATIOS[0])
  const [angle, setAngle] = useState(null)
  const [mood, setMood] = useState(null)
  const [extra, setExtra] = useState('')

  const [batchMode, setBatchMode] = useState('single')
  const [batchCount, setBatchCount] = useState(10)
  const [matrixAngles, setMatrixAngles] = useState([])
  const [matrixMoods, setMatrixMoods] = useState([])

  const [jobs, setJobs] = useState([])
  const [running, setRunning] = useState(false)
  const [viewJob, setViewJob] = useState(null)

  // 엔진 상태 / 선택
  const [health, setHealth] = useState(null)
  const [provider, setProvider] = useState('openai')

  useEffect(() => {
    fetchHealth()
      .then((h) => {
        setHealth(h)
        setProvider(h.defaultProvider)
      })
      .catch(() => {})
    fetchJobs()
      .then((saved) =>
        setJobs(saved.map((j) => ({ ...j, status: 'done', thumb: j.file, angleLabel: j.angleLabel, moodLabel: j.moodLabel })))
      )
      .catch(() => {})
  }, [])

  const engineReady = health?.engines?.[provider]?.ready
  const engineModel = health?.engines?.[provider]?.model

  const metaString = [personMeta.name, personMeta.age && `${personMeta.age}세`, personMeta.notes]
    .filter(Boolean)
    .join(', ')

  const previewPrompt = useMemo(
    () => buildPrompt({ aspect, angle, mood, extra, personMeta: metaString }),
    [aspect, angle, mood, extra, metaString]
  )

  function toImage(file) {
    return { id: nextId(), name: file.name, url: URL.createObjectURL(file), file }
  }
  function addRefs(files) {
    setRefImages((prev) => [...prev, ...files.map(toImage)].slice(0, 14))
  }
  function addPersons(files) {
    setPersonImages((prev) => [...prev, ...files.map(toImage)].slice(0, 3))
  }

  // 갤러리 결과를 File 로 받아 Person 앵커에 추가 (캐릭터 시트 재투입용)
  async function useAsPerson(job) {
    const url = job.file || job.thumb
    const blob = await fetch(url).then((r) => r.blob())
    const file = new File([blob], url.split('/').pop() || 'person.png', { type: blob.type })
    addPersons([file])
    setViewJob(null)
  }

  // 다각도 캐릭터 시트 생성 — 업로드된 얼굴만으로 (레퍼런스 미포함)
  const SHEET_PROMPT =
    'a professional photorealistic character reference sheet of the exact same person from the character image(s), ' +
    'laid out as a clean grid: large front view headshot, three-quarter view headshot, side profile headshot, ' +
    'and one standing full body shot, all views showing the identical face, hairstyle, and body, ' +
    'plain light grey seamless studio background, soft even lighting with no shadows, ' +
    'neutral relaxed expression, photographed like a casting/model comp card, ultra sharp facial detail'

  async function makeSheet() {
    setSheetBusy(true)
    const job = {
      id: nextId(),
      status: 'running',
      prompt: SHEET_PROMPT,
      angleLabel: '캐릭터 시트',
      moodLabel: '',
      aspectId: '3:2',
      thumb: null,
      placeholder: '#1b1e26',
    }
    setJobs((prev) => [job, ...prev])
    try {
      const res = await generateOne({
        prompt: SHEET_PROMPT + (metaString ? `, character notes: ${metaString}` : ''),
        aspectId: '3:2',
        provider,
        purpose: 'sheet',
        angleLabel: '캐릭터 시트',
        moodLabel: '',
        personFiles: personImages.map((p) => p.file),
        refFiles: [],
      })
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'done', thumb: res.file, file: res.file } : j)))
    } catch (e) {
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'error', error: String(e.message || e) } : j)))
    }
    setSheetBusy(false)
  }

  // 스펙 목록 → 순차 실제 생성
  async function runBatch(specs) {
    const queued = specs.map((s) => ({
      id: nextId(),
      status: 'queued',
      prompt: s.prompt,
      angleLabel: s.angle?.label || '',
      moodLabel: s.mood?.label || '',
      aspectId: aspect.id,
      thumb: null,
      placeholder: '#1b1e26',
    }))
    setJobs((prev) => [...queued, ...prev])
    setRunning(true)

    const personFiles = personImages.map((p) => p.file)
    const refFiles = refImages.map((r) => r.file)

    for (const job of queued) {
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'running' } : j)))
      try {
        const res = await generateOne({
          prompt: job.prompt,
          aspectId: job.aspectId,
          provider,
          angleLabel: job.angleLabel,
          moodLabel: job.moodLabel,
          personFiles,
          refFiles,
        })
        setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'done', thumb: res.file, file: res.file } : j)))
      } catch (e) {
        setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'error', error: String(e.message || e) } : j)))
      }
    }
    setRunning(false)
  }

  function onGenerate() {
    const base = { aspect, angle, mood, extra, personMeta: metaString }
    let specs = []
    if (batchMode === 'matrix') {
      const angles = matrixAngles.length ? matrixAngles : CAMERA_ANGLES
      const moods = matrixMoods.length ? matrixMoods : MOOD_PRESETS
      specs = buildMatrix({ angles, moods, base })
    } else {
      const n = batchMode === 'count' ? Math.max(1, batchCount) : 1
      specs = Array.from({ length: n }, () => ({ angle, mood, prompt: previewPrompt }))
    }
    runBatch(specs)
  }

  async function refreshGallery() {
    const saved = await fetchJobs()
    setJobs(saved.map((j) => ({ ...j, status: 'done', thumb: j.file })))
  }

  const canGenerate = personImages.length > 0 && refImages.length > 0 && engineReady && !running
  const matrixTotal = (matrixAngles.length || CAMERA_ANGLES.length) * (matrixMoods.length || MOOD_PRESETS.length)

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-line px-5 py-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-lg font-bold tracking-tight">Copy Cast</h1>
          <span className="text-xs text-slate-500">
            {mode === 'thief' ? '미감 추출 · 속성 단위 스타일 이식' : '레퍼런스 룩 · 동일 인물 이미지 생성'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {/* 모드 탭 */}
          <div className="flex items-center gap-1.5 rounded-lg border border-line bg-panel2 p-1">
            {[['cast', 'Cast'], ['thief', '🎨 StyleThief']].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setMode(id)}
                className={`rounded-md px-3 py-1 text-xs transition ${
                  mode === id ? 'bg-accent/20 text-accent' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {/* 엔진 스위치 (Cast 모드 전용 — StyleThief 는 자체 토글 사용) */}
          {mode === 'cast' && (
          <div className="flex items-center gap-1.5 rounded-lg border border-line bg-panel2 p-1">
            {['openai', 'gemini'].map((p) => {
              const ready = health?.engines?.[p]?.ready
              return (
                <button
                  key={p}
                  onClick={() => setProvider(p)}
                  title={ready ? '키 설정됨' : '.env 키 없음'}
                  className={`rounded-md px-3 py-1 text-xs transition ${
                    provider === p ? 'bg-accent/20 text-accent' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${ready ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                  {p === 'openai' ? 'OpenAI' : 'Gemini'}
                </button>
              )
            })}
          </div>
          )}
          {mode === 'cast' && <span className="text-xs text-slate-500">{engineModel || '—'}</span>}
        </div>
      </header>

      {mode === 'thief' && <StyleThief health={health} />}

      {mode === 'cast' && (
      <div className="grid flex-1 grid-cols-1 gap-4 overflow-auto p-4 lg:grid-cols-[340px_minmax(340px,420px)_1fr]">
        {/* 1열: 입력 */}
        <div className="flex flex-col gap-4">
          <ReferencePanel images={refImages} onAdd={addRefs} onRemove={(id) => setRefImages((p) => p.filter((i) => i.id !== id))} />
          <PersonPanel
            images={personImages}
            onAdd={addPersons}
            onRemove={(id) => setPersonImages((p) => p.filter((i) => i.id !== id))}
            meta={personMeta}
            onMeta={setPersonMeta}
            onMakeSheet={makeSheet}
            sheetBusy={sheetBusy}
            canMakeSheet={personImages.length > 0 && engineReady && !running}
          />
        </div>

        {/* 2열: 컨트롤 */}
        <div className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-4">
          <ChipGroup title="Aspect Ratio" options={ASPECT_RATIOS} value={aspect} onChange={(v) => setAspect(v || ASPECT_RATIOS[0])} />
          <ChipGroup title="카메라 앵글" hint="단일 선택" options={CAMERA_ANGLES} value={angle} onChange={setAngle} />
          <ChipGroup title="분위기 프리셋" hint="조명·색감 포함" options={MOOD_PRESETS} value={mood} onChange={setMood} />

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Extra Direction</h3>
            <textarea
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              rows={2}
              placeholder="추가 지시 (예: 빗속, 가죽 재킷, 무표정...)"
              className="w-full resize-none rounded-md border border-line bg-panel2 px-2.5 py-2 text-sm outline-none focus:border-accent"
            />
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">배치</h3>
            <div className="mb-2 flex gap-1.5">
              {[['single', '단건'], ['count', 'N개'], ['matrix', '앵글×분위기']].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setBatchMode(id)}
                  className={`flex-1 rounded-md border px-2 py-1.5 text-xs transition ${
                    batchMode === id ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-panel2 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {batchMode === 'count' && (
              <input
                type="number"
                min={1}
                max={50}
                value={batchCount}
                onChange={(e) => setBatchCount(Number(e.target.value))}
                className="w-full rounded-md border border-line bg-panel2 px-2.5 py-2 text-sm outline-none focus:border-accent"
              />
            )}
            {batchMode === 'matrix' && (
              <div className="space-y-2 rounded-md border border-line bg-panel2 p-2.5">
                <ChipGroup title="앵글 선택" hint="비우면 전체" options={CAMERA_ANGLES} value={matrixAngles} onChange={setMatrixAngles} multi />
                <ChipGroup title="분위기 선택" hint="비우면 전체" options={MOOD_PRESETS} value={matrixMoods} onChange={setMatrixMoods} multi />
                <div className="text-[11px] text-slate-500">총 {matrixTotal}개 생성 예정</div>
              </div>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">조립된 프롬프트</h3>
            <div className="max-h-32 overflow-auto rounded-md border border-line bg-black/30 p-2.5 text-[11px] leading-relaxed text-slate-400">
              {previewPrompt}
            </div>
          </div>

          <button
            onClick={onGenerate}
            disabled={!canGenerate}
            className="mt-auto rounded-lg bg-gradient-to-r from-accent to-accent2 py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            {running
              ? '생성 중…'
              : !engineReady
              ? `${provider} 키 없음 (.env)`
              : personImages.length === 0 || refImages.length === 0
              ? '레퍼런스 + 캐릭터 이미지를 넣어주세요'
              : batchMode === 'matrix'
              ? `Generate · ${matrixTotal}개`
              : batchMode === 'count'
              ? `Generate · ${batchCount}개`
              : 'Generate'}
          </button>
        </div>

        {/* 3열: 결과 */}
        <div className="min-h-[400px]">
          <GalleryPanel
            jobs={jobs}
            onRefresh={refreshGallery}
            onOpenFolder={openFolder}
            onSelect={(job) => {
              if (job.status === 'done') setViewJob(job)
            }}
          />
        </div>
      </div>
      )}

      <Lightbox job={viewJob} onClose={() => setViewJob(null)} onUseAsPerson={useAsPerson} />
    </div>
  )
}
