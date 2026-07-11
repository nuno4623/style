import { useMemo, useRef, useState } from 'react'
import Uploader from './Uploader'
import Lightbox from './Lightbox'
import {
  AXES, ST_ASPECTS, toAxisState, buildStylePrompt,
  loadPresets, savePreset, deletePreset, exportPresets, importPresets,
} from '../lib/styleAxes'
import { CAMERA_MOVES, buildKlingPrompt, buildSeedancePrompt, buildFlowPrompt } from '../lib/videoPrompt'
import { analyzeReference, generateOne } from '../lib/api'

let uid = 0
const nextId = () => `st-${Date.now()}-${uid++}`
const toImage = (file) => ({ id: nextId(), name: file.name, url: URL.createObjectURL(file), file })

// 썸네일 그리드 (레퍼/캐릭터 공용)
function Thumbs({ images, onRemove }) {
  if (!images.length) return null
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {images.map((img) => (
        <div key={img.id} className="group relative aspect-square overflow-hidden rounded-lg border border-line">
          <img src={img.url} alt={img.name} className="h-full w-full object-cover" />
          <button
            onClick={() => onRemove(img.id)}
            className="absolute right-1 top-1 hidden rounded bg-black/70 px-1.5 text-xs text-white group-hover:block"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}

// 속성 1축 카드: 온·오프 + 강도 슬라이더 + 편집 가능한 분석 텍스트
function AxisCard({ axis, value, onChange }) {
  return (
    <div className={`rounded-lg border border-line bg-panel2 p-2.5 transition ${value.on ? '' : 'opacity-50'}`}>
      <div className="flex items-center justify-between">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
          <input
            type="checkbox"
            checked={value.on}
            onChange={(e) => onChange({ ...value, on: e.target.checked })}
            className="accent-accent"
          />
          {axis.label} <span className="font-normal text-slate-500">{axis.en.toLowerCase()}</span>
        </label>
        <span className="text-[11px] tabular-nums text-slate-400">{value.intensity}</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={value.intensity}
        disabled={!value.on}
        onChange={(e) => onChange({ ...value, intensity: Number(e.target.value) })}
        className="mt-1.5 w-full accent-accent"
      />
      <textarea
        value={value.text}
        disabled={!value.on}
        onChange={(e) => onChange({ ...value, text: e.target.value })}
        rows={3}
        placeholder="분석 결과가 여기에 표시됩니다 (직접 편집 가능)"
        className="mt-1.5 w-full resize-none rounded-md border border-line bg-black/30 px-2 py-1.5 text-[11px] leading-relaxed text-slate-300 outline-none focus:border-accent disabled:cursor-not-allowed"
      />
      {value.ko && <div className="mt-1 truncate text-[11px] text-slate-500" title={value.ko}>{value.ko}</div>}
    </div>
  )
}

const STATUS = {
  running: { label: '생성 중', cls: 'text-amber-300 bg-amber-500/10 animate-pulse' },
  done: { label: '완료', cls: 'text-emerald-300 bg-emerald-500/10' },
  error: { label: '실패', cls: 'text-rose-300 bg-rose-500/10' },
}

export default function StyleThief({ health }) {
  const [refImages, setRefImages] = useState([])
  const [personImages, setPersonImages] = useState([])
  const [personNotes, setPersonNotes] = useState('')

  const [axes, setAxes] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [analyzeError, setAnalyzeError] = useState('')

  const [scene, setScene] = useState('')
  const [aspect, setAspect] = useState(ST_ASPECTS[0])
  const [engine, setEngine] = useState('gemini')
  const [attachRef, setAttachRef] = useState(false)

  const [results, setResults] = useState([])
  const [running, setRunning] = useState(false)
  const [view, setView] = useState(null)

  // 3단계: 프리셋 / 씬 일관성 / 첫·끝 프레임 페어
  const [presets, setPresets] = useState(loadPresets)
  const [presetName, setPresetName] = useState('')
  const importInput = useRef(null)
  const [sceneMode, setSceneMode] = useState(false)
  const [framePair, setFramePair] = useState(false)

  // 4단계: 영상 프롬프트 변환 (로컬 조립 — API 호출 없음)
  const [showVideo, setShowVideo] = useState(false)
  const [vTarget, setVTarget] = useState('kling') // kling | seedance | flow
  const [vI2V, setVI2V] = useState(true)
  const [vMove, setVMove] = useState(CAMERA_MOVES[1])
  const [vMoveCustom, setVMoveCustom] = useState('')
  const [vSeconds, setVSeconds] = useState(5)
  const [copied, setCopied] = useState('')

  const engineReady = health?.engines?.[engine]?.ready

  const preview = useMemo(
    () => buildStylePrompt({ axes, scene, aspect, personMeta: personNotes }),
    [axes, scene, aspect, personNotes]
  )

  async function runAnalyze(files) {
    if (!files.length) return
    setAnalyzing(true)
    setAnalyzeError('')
    try {
      const attributes = await analyzeReference(files)
      setAxes(toAxisState(attributes))
    } catch (e) {
      setAnalyzeError(String(e.message || e))
    }
    setAnalyzing(false)
  }

  // 레퍼런스 업로드 → 자동 분석
  function addRefs(files) {
    const next = [...refImages, ...files.map(toImage)].slice(0, 3)
    setRefImages(next)
    runAnalyze(next.map((i) => i.file))
  }
  function addPersons(files) {
    setPersonImages((prev) => [...prev, ...files.map(toImage)].slice(0, 3))
  }

  // 결과 → 캐릭터(신원 앵커)로 재투입 (얼굴 고정 강화용)
  async function useAsPerson(job) {
    const url = job.file || job.thumb
    const blob = await fetch(url).then((r) => r.blob())
    const file = new File([blob], url.split('/').pop() || 'person.png', { type: blob.type })
    addPersons([file])
    setView(null)
  }

  const activeAxes = axes ? AXES.filter((ax) => axes[ax.id]?.on && axes[ax.id]?.text.trim()) : []
  const canGenerate = personImages.length > 0 && activeAxes.length > 0 && engineReady && !running

  // 씬 일관성 모드: 줄마다 1씬. 아니면 전체 텍스트가 1씬.
  const sceneList = sceneMode
    ? scene.split('\n').map((s) => s.trim()).filter(Boolean)
    : scene.trim()
    ? [scene.trim()]
    : []

  // 생성 스펙: 씬 × (페어 시 첫/끝 프레임 2장)
  function buildSpecs() {
    const scenes = sceneList.length ? sceneList : ['']
    const specs = []
    for (const sc of scenes) {
      if (framePair) {
        specs.push({
          scene: [sc, 'the very FIRST frame of this shot: pre-action stillness, the motion is about to begin'].filter(Boolean).join(' — '),
          tag: 'A·첫프레임',
        })
        specs.push({
          scene: [sc, 'the very LAST frame of this shot: the action has just completed, settled final composition'].filter(Boolean).join(' — '),
          tag: 'B·끝프레임',
        })
      } else {
        specs.push({ scene: sc, tag: '' })
      }
    }
    return specs
  }
  const totalSpecs = (sceneList.length || 1) * (framePair ? 2 : 1)

  async function onGenerate() {
    const specs = buildSpecs()
    const personFiles = personImages.map((p) => p.file)
    const refFiles = attachRef ? refImages.map((r) => r.file) : []
    setRunning(true)

    for (const [i, sp] of specs.entries()) {
      const prompt = buildStylePrompt({ axes, scene: sp.scene, aspect, personMeta: personNotes })
      const job = {
        id: nextId(),
        status: 'running',
        prompt,
        aspectId: aspect.id,
        angleLabel: sp.tag ? `StyleThief ${sp.tag}` : specs.length > 1 ? `StyleThief 씬${i + 1}` : 'StyleThief',
        moodLabel: activeAxes.map((a) => a.label).join('·'),
      }
      setResults((prev) => [job, ...prev])
      try {
        const res = await generateOne({
          prompt,
          aspectId: aspect.id,
          provider: engine,
          angleLabel: job.angleLabel,
          moodLabel: job.moodLabel,
          personFiles,
          refFiles,
        })
        setResults((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'done', file: res.file, thumb: res.file } : j)))
      } catch (e) {
        setResults((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: 'error', error: String(e.message || e) } : j)))
      }
    }
    setRunning(false)
  }

  // ---- 프리셋 ----
  function onSavePreset() {
    const name = presetName.trim()
    if (!name || !axes) return
    setPresets(savePreset(name, axes, aspect.id))
    setPresetName('')
  }
  function applyPreset(name) {
    const p = presets.find((x) => x.name === name)
    if (!p) return
    setAxes(JSON.parse(JSON.stringify(p.axes)))
    const asp = ST_ASPECTS.find((a) => a.id === p.aspectId)
    if (asp) setAspect(asp)
  }
  async function onImportFile(file) {
    try {
      setPresets(importPresets(await file.text()))
    } catch {
      setAnalyzeError('프리셋 JSON 파싱 실패 — 파일을 확인하세요.')
    }
  }

  // ---- 영상 프롬프트 변환 (전부 로컬 조립) ----
  const cameraMove = vMoveCustom.trim() || vMove
  const videoOutputs = useMemo(() => {
    const scenes = sceneList.length ? sceneList : ['']
    return scenes.map((sc, i) => {
      let text
      if (vTarget === 'kling') text = buildKlingPrompt({ axes, scene: sc, cameraMove, i2v: vI2V })
      else if (vTarget === 'seedance') text = buildSeedancePrompt({ axes, scene: sc, cameraMove, aspect, seconds: vSeconds, i2v: vI2V })
      else text = buildFlowPrompt({ axes, scene: sc })
      return { key: `${vTarget}-${i}`, label: scenes.length > 1 ? `씬 ${i + 1}` : '', text }
    })
  }, [sceneList, vTarget, vI2V, cameraMove, vSeconds, axes, aspect])

  async function copyText(key, text) {
    await navigator.clipboard.writeText(text)
    setCopied(key)
    setTimeout(() => setCopied(''), 1500)
  }

  const latest = results.find((j) => j.status === 'done')

  return (
    <div className="grid flex-1 grid-cols-1 gap-4 overflow-auto p-4 xl:grid-cols-[300px_360px_1fr]">
      {/* 1열: 레퍼런스 + 캐릭터 */}
      <div className="flex flex-col gap-4">
        <section className="rounded-xl border border-line bg-panel p-4">
          <header className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-wide text-slate-200">
              Reference <span className="text-slate-500">미감 원본</span>
            </h2>
            <span className="text-xs text-slate-500">{refImages.length}/3</span>
          </header>
          <Uploader multiple compact label="레퍼런스 사진 (업로드 시 자동 분석)" onFiles={addRefs} />
          <Thumbs images={refImages} onRemove={(id) => setRefImages((p) => p.filter((i) => i.id !== id))} />
          <button
            onClick={() => runAnalyze(refImages.map((i) => i.file))}
            disabled={!refImages.length || analyzing}
            className="mt-3 w-full rounded-md border border-accent/40 bg-accent/10 py-2 text-xs font-medium text-accent transition hover:bg-accent/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {analyzing ? '분석 중…' : '🔍 미감 재분석'}
          </button>
          {analyzeError && <div className="mt-2 text-[11px] text-rose-400">{analyzeError}</div>}
        </section>

        <section className="rounded-xl border border-line bg-panel p-4">
          <header className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-wide text-slate-200">
              Character <span className="text-slate-500">내 캐릭터</span>
            </h2>
            <span className="text-xs text-slate-500">{personImages.length}/3 · 신원 앵커</span>
          </header>
          {personImages.length < 3 && <Uploader multiple compact label="캐릭터 사진" onFiles={addPersons} />}
          <Thumbs images={personImages} onRemove={(id) => setPersonImages((p) => p.filter((i) => i.id !== id))} />
          <textarea
            value={personNotes}
            onChange={(e) => setPersonNotes(e.target.value)}
            placeholder="캐릭터 특징 메모 (헤어, 체형 등)"
            rows={2}
            className="mt-3 w-full resize-none rounded-md border border-line bg-panel2 px-2 py-1.5 text-sm outline-none focus:border-accent"
          />
        </section>
      </div>

      {/* 2열: 속성 사이드바 + 생성 컨트롤 */}
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-4">
        {/* 프리셋 바 */}
        <div className="rounded-lg border border-line bg-panel2 p-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">미감 프리셋</span>
            <div className="flex gap-1">
              <button onClick={exportPresets} disabled={!presets.length} title="JSON 파일로 내보내기"
                className="rounded border border-line px-1.5 py-0.5 text-[11px] text-slate-400 hover:border-slate-500 disabled:opacity-40">⬇</button>
              <button onClick={() => importInput.current?.click()} title="JSON 파일 가져오기"
                className="rounded border border-line px-1.5 py-0.5 text-[11px] text-slate-400 hover:border-slate-500">⬆</button>
              <input ref={importInput} type="file" accept=".json" hidden
                onChange={(e) => { if (e.target.files[0]) onImportFile(e.target.files[0]); e.target.value = '' }} />
            </div>
          </div>
          <div className="flex gap-1.5">
            <input
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onSavePreset()}
              placeholder="프리셋 이름"
              className="min-w-0 flex-1 rounded-md border border-line bg-black/30 px-2 py-1 text-xs outline-none focus:border-accent"
            />
            <button onClick={onSavePreset} disabled={!axes || !presetName.trim()}
              className="rounded-md border border-accent/40 bg-accent/10 px-2.5 py-1 text-xs text-accent hover:bg-accent/20 disabled:opacity-40">
              저장
            </button>
          </div>
          {presets.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {presets.map((p) => (
                <span key={p.name} className="group flex items-center overflow-hidden rounded-md border border-line bg-black/30 text-[11px]">
                  <button onClick={() => applyPreset(p.name)} title="이 프리셋 적용"
                    className="px-2 py-1 text-slate-300 hover:bg-accent/15 hover:text-accent">{p.name}</button>
                  <button onClick={() => setPresets(deletePreset(p.name))} title="삭제"
                    className="hidden px-1 py-1 text-slate-600 hover:text-rose-400 group-hover:block">✕</button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">속성 6축 — 훔칠 것만 선택</h3>
          {axes && (
            <button
              onClick={() => setAxes(toAxisState(null))}
              className="text-[11px] text-slate-500 hover:text-slate-300"
              title="분석 텍스트 전체 비우기"
            >
              초기화
            </button>
          )}
        </div>

        {!axes && !analyzing && (
          <div className="rounded-lg border border-dashed border-line py-8 text-center text-xs text-slate-600">
            레퍼런스를 업로드하면 6축 속성이 자동 분석됩니다
          </div>
        )}
        {analyzing && (
          <div className="animate-pulse rounded-lg border border-line bg-panel2 py-8 text-center text-xs text-amber-300">
            Gemini 가 미감을 분해하는 중…
          </div>
        )}
        {axes && !analyzing && (
          <div className="grid grid-cols-1 gap-2">
            {AXES.map((ax) => (
              <AxisCard key={ax.id} axis={ax} value={axes[ax.id]} onChange={(v) => setAxes((p) => ({ ...p, [ax.id]: v }))} />
            ))}
          </div>
        )}

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Scene 설명</h3>
            <div className="flex gap-3">
              <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-400" title="미감+캐릭터 고정, 씬만 바꿔 연속 생성 (한 줄 = 1씬)">
                <input type="checkbox" checked={sceneMode} onChange={(e) => setSceneMode(e.target.checked)} className="accent-accent" />
                씬 일관성
              </label>
              <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-400" title="씬마다 첫프레임/끝프레임 2장 생성 (Kling 시작→끝 프레임용)">
                <input type="checkbox" checked={framePair} onChange={(e) => setFramePair(e.target.checked)} className="accent-accent" />
                첫/끝 페어
              </label>
            </div>
          </div>
          <textarea
            value={scene}
            onChange={(e) => setScene(e.target.value)}
            rows={sceneMode ? 4 : 2}
            placeholder={sceneMode
              ? '한 줄에 씬 하나씩 — 미감·캐릭터는 고정되고 씬만 바뀝니다\n예)\n밤거리를 걷다가 뒤를 돌아본다\n창가에 앉아 편지를 읽는다'
              : '씬 내용 (예: 밤거리를 걷다가 뒤를 돌아본다)'}
            className="w-full resize-none rounded-md border border-line bg-panel2 px-2.5 py-2 text-sm outline-none focus:border-accent"
          />
        </div>

        <div className="flex items-center gap-4">
          <div>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">종횡비</h3>
            <div className="flex gap-1.5">
              {ST_ASPECTS.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setAspect(a)}
                  className={`rounded-md border px-2.5 py-1.5 text-xs transition ${
                    aspect.id === a.id ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-panel2 text-slate-300'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1">
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">엔진</h3>
            <div className="flex gap-1.5">
              {[['gemini', 'Nano Banana 2'], ['wavespeed', 'Soul (고급)']].map(([id, label]) => {
                const ready = health?.engines?.[id]?.ready
                return (
                  <button
                    key={id}
                    onClick={() => setEngine(id)}
                    title={ready ? '키 설정됨' : '.env 키 없음'}
                    className={`flex-1 rounded-md border px-2 py-1.5 text-xs transition ${
                      engine === id ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-panel2 text-slate-300'
                    }`}
                  >
                    <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${ready ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
          <input type="checkbox" checked={attachRef} onChange={(e) => setAttachRef(e.target.checked)} className="accent-accent" />
          레퍼런스 이미지도 첨부 (충실도↑ · 미선택 속성이 새어들 수 있음)
        </label>

        <div>
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">조립된 프롬프트</h3>
          <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded-md border border-line bg-black/30 p-2.5 text-[11px] leading-relaxed text-slate-400">
            {preview}
          </pre>
        </div>

        {/* 영상 프롬프트 변환 — 로컬 조립, API 호출 없음 */}
        <div className="rounded-lg border border-line bg-panel2 p-2.5">
          <button onClick={() => setShowVideo((v) => !v)} className="flex w-full items-center justify-between text-xs font-semibold text-slate-300">
            <span>🎬 영상 프롬프트 변환 <span className="font-normal text-slate-500">(Kling · Seedance · Flow, 과금 없음)</span></span>
            <span className="text-slate-500">{showVideo ? '▾' : '▸'}</span>
          </button>

          {showVideo && (
            <div className="mt-2.5 space-y-2.5">
              <div className="flex items-center gap-1.5">
                {[['kling', 'Kling'], ['seedance', 'Seedance'], ['flow', 'Flow 키프레임']].map(([id, label]) => (
                  <button key={id} onClick={() => setVTarget(id)}
                    className={`flex-1 rounded-md border px-2 py-1.5 text-xs transition ${
                      vTarget === id ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-black/30 text-slate-300'
                    }`}>
                    {label}
                  </button>
                ))}
              </div>

              {vTarget !== 'flow' && (
                <>
                  <div className="flex items-center gap-2">
                    <label className="flex cursor-pointer items-center gap-1 text-[11px] text-slate-400"
                      title="I2V: 키프레임이 조명·색감·구도를 담당 — 영상 프롬프트엔 모션·카메라만 (1 프롬프트 = 1 역할)">
                      <input type="checkbox" checked={vI2V} onChange={(e) => setVI2V(e.target.checked)} className="accent-accent" />
                      I2V (키프레임 첨부 전제)
                    </label>
                    {vTarget === 'seedance' && (
                      <label className="ml-auto flex items-center gap-1 text-[11px] text-slate-400">
                        길이
                        <select value={vSeconds} onChange={(e) => setVSeconds(Number(e.target.value))}
                          className="rounded border border-line bg-black/30 px-1 py-0.5 text-[11px] outline-none">
                          {[5, 10, 15].map((s) => <option key={s} value={s}>{s}초</option>)}
                        </select>
                      </label>
                    )}
                  </div>
                  <div>
                    <div className="mb-1 text-[11px] text-slate-500">카메라 무브 (주 무브 하나만 — 겹치면 지터)</div>
                    <select value={vMove} onChange={(e) => setVMove(e.target.value)}
                      className="w-full rounded-md border border-line bg-black/30 px-2 py-1.5 text-xs outline-none focus:border-accent">
                      {CAMERA_MOVES.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <input value={vMoveCustom} onChange={(e) => setVMoveCustom(e.target.value)}
                      placeholder="직접 입력 (입력 시 위 선택 무시)"
                      className="mt-1 w-full rounded-md border border-line bg-black/30 px-2 py-1.5 text-xs outline-none focus:border-accent" />
                  </div>
                </>
              )}

              {videoOutputs.map((o) => (
                <div key={o.key} className="rounded-md border border-line bg-black/30 p-2">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500">{o.label || ' '}</span>
                    <button onClick={() => copyText(o.key, o.text)}
                      className="rounded border border-line px-1.5 py-0.5 text-[11px] text-slate-400 hover:border-slate-500">
                      {copied === o.key ? '✓ 복사됨' : '복사'}
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap text-[11px] leading-relaxed text-slate-300">{o.text}</pre>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={onGenerate}
          disabled={!canGenerate}
          className="mt-auto rounded-lg bg-gradient-to-r from-accent to-accent2 py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40"
        >
          {running
            ? '생성 중…'
            : !engineReady
            ? `${engine} 키 없음 (.env)`
            : personImages.length === 0
            ? '캐릭터 사진을 넣어주세요'
            : activeAxes.length === 0
            ? '적용할 속성을 선택하세요'
            : totalSpecs > 1
            ? `Generate · ${totalSpecs}장 — ${activeAxes.map((a) => a.label).join('·')}`
            : `Generate — ${activeAxes.map((a) => a.label).join('·')}`}
        </button>
      </div>

      {/* 3열: 결과 — 비포/애프터 + 히스토리 */}
      <section className="flex min-h-[400px] flex-col rounded-xl border border-line bg-panel">
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold tracking-wide text-slate-200">
            Result <span className="text-slate-500">비포 · 애프터</span>
          </h2>
          <span className="text-xs text-slate-500">
            이번 세션 {results.filter((j) => j.status === 'done').length}장
          </span>
        </header>

        <div className="flex-1 overflow-auto p-4">
          {latest && personImages[0] ? (
            <div className="mb-4 grid grid-cols-2 gap-3">
              <figure>
                <img src={personImages[0].url} alt="before" className="w-full rounded-lg border border-line object-cover" />
                <figcaption className="mt-1 text-center text-[11px] text-slate-500">Before — 캐릭터</figcaption>
              </figure>
              <figure>
                <button onClick={() => setView(latest)} className="block w-full">
                  <img src={latest.file} alt="after" className="w-full rounded-lg border border-accent/40 object-cover" />
                </button>
                <figcaption className="mt-1 text-center text-[11px] text-accent">After — {latest.moodLabel}</figcaption>
              </figure>
            </div>
          ) : (
            !results.length && (
              <div className="flex h-full items-center justify-center text-sm text-slate-600">
                레퍼런스의 미감을 분해해서, 원하는 속성만 캐릭터에 입혀보세요.
              </div>
            )
          )}

          {results.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {results.map((job) => {
                const st = STATUS[job.status] || STATUS.running
                return (
                  <button
                    key={job.id}
                    onClick={() => job.status === 'done' && setView(job)}
                    className="group overflow-hidden rounded-lg border border-line bg-panel2 text-left"
                    title={job.status === 'error' ? job.error : job.prompt}
                  >
                    <div className="relative aspect-video w-full">
                      {job.thumb ? (
                        <img src={job.thumb} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full bg-[#1b1e26]" />
                      )}
                      <span className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-medium ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <div className="truncate px-2 py-1.5 text-[11px] text-slate-400">
                      {job.aspectId} · {job.moodLabel || '—'}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <Lightbox job={view} onClose={() => setView(null)} onUseAsPerson={useAsPerson} />
    </div>
  )
}
