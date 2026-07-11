import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import multer from 'multer'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import { getEngine, engineStatus, defaultProvider } from './engines/index.js'
import { analyze as geminiAnalyze } from './engines/gemini.js'

dotenv.config()

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUTPUTS = path.join(ROOT, 'outputs')
const JOBS_FILE = path.join(OUTPUTS, 'jobs.json')
fs.mkdirSync(OUTPUTS, { recursive: true })

const app = express()
app.use(cors())
app.use(express.json({ limit: '5mb' }))
app.use('/outputs', express.static(OUTPUTS))

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } })
const PORT = process.env.PORT || 8787

// ---- jobs.json 헬퍼 (DB 없이 JSON 파일에 메타 누적) ----
function readJobs() {
  if (!fs.existsSync(JOBS_FILE)) return []
  try {
    return JSON.parse(fs.readFileSync(JOBS_FILE, 'utf-8')).jobs || []
  } catch {
    return []
  }
}
function saveJob(meta) {
  const jobs = readJobs()
  jobs.unshift(meta)
  fs.writeFileSync(JOBS_FILE, JSON.stringify({ jobs }, null, 2))
}

// ---- 상태 ----
app.get('/api/health', (req, res) => {
  res.json({ ok: true, defaultProvider: defaultProvider(), engines: engineStatus() })
})

app.get('/api/jobs', (req, res) => {
  res.json({ jobs: readJobs() })
})

// 결과 폴더를 OS 파일탐색기로 열기 (Windows).
app.post('/api/open-folder', async (req, res) => {
  try {
    const { exec } = await import('node:child_process')
    const cmd = process.platform === 'win32' ? `explorer "${OUTPUTS}"` : process.platform === 'darwin' ? `open "${OUTPUTS}"` : `xdg-open "${OUTPUTS}"`
    exec(cmd)
    res.json({ ok: true, path: OUTPUTS })
  } catch (e) {
    res.status(500).json({ error: String(e) })
  }
})

// ---- 분석 (StyleThief) ----
// multipart: files refs(1~3) → 미감 6축 속성 JSON (lighting/composition/pose/camera/color/mood)
app.post('/api/analyze', upload.array('refs', 3), async (req, res) => {
  const refImages = (req.files || []).map((f) => ({ buffer: f.buffer, mimetype: f.mimetype }))
  if (!refImages.length) return res.status(400).json({ error: '레퍼런스 이미지가 최소 1장 필요합니다.' })
  if (!process.env.GEMINI_API_KEY) {
    return res.status(400).json({ error: '분석에는 GEMINI_API_KEY 가 필요합니다. .env 를 확인하세요.' })
  }

  // 파싱 실패 등 일시 오류 대비 1회 재시도.
  try {
    let attributes
    try {
      attributes = await geminiAnalyze({ refImages })
    } catch {
      attributes = await geminiAnalyze({ refImages })
    }
    res.json({ attributes })
  } catch (e) {
    res.status(502).json({ error: `분석 실패 (재시도 후): ${e.message || e}` })
  }
})

// ---- 생성 ----
// multipart: fields prompt, aspectId, provider(optional), angleLabel, moodLabel
//            files person(0~1), refs(0~n)
app.post('/api/generate', upload.fields([{ name: 'person', maxCount: 3 }, { name: 'refs', maxCount: 14 }]), async (req, res) => {
  const { prompt, aspectId, provider, angleLabel = '', moodLabel = '', purpose = '' } = req.body
  if (!prompt) return res.status(400).json({ error: 'prompt 가 필요합니다.' })

  let engine
  try {
    engine = getEngine(provider)
  } catch (e) {
    return res.status(400).json({ error: String(e.message || e) })
  }
  if (!engine.ready()) {
    return res.status(400).json({ error: `${engine.key} API 키가 없습니다. .env 를 확인하세요.` })
  }

  const pick = (f) => ({ buffer: f.buffer, mimetype: f.mimetype, originalname: f.originalname })
  const personImages = (req.files?.person || []).map(pick)
  const refImages = (req.files?.refs || []).map(pick)
  if (personImages.length + refImages.length === 0) {
    return res.status(400).json({ error: '이미지가 최소 1장 필요합니다.' })
  }

  // 시트 생성은 상위 모델로 (purpose=sheet), 그 외엔 기본 모델.
  const model = purpose === 'sheet' && engine.sheetModel ? engine.sheetModel() : engine.model()

  // 실패 시 1회 재시도.
  async function attempt() {
    return engine.generate({ prompt, aspectId, personImages, refImages, model })
  }

  let result
  try {
    result = await attempt()
  } catch (e1) {
    try {
      result = await attempt()
    } catch (e2) {
      return res.status(502).json({ error: `생성 실패 (재시도 후): ${e2.message || e2}` })
    }
  }

  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const ext = result.mime === 'image/jpeg' ? 'jpg' : 'png'
  const filename = `${id}.${ext}`
  fs.writeFileSync(path.join(OUTPUTS, filename), result.buffer)

  const meta = {
    id,
    file: `/outputs/${filename}`,
    prompt,
    provider: engine.key,
    model,
    aspectId,
    angleLabel,
    moodLabel,
    createdAt: new Date().toISOString(),
  }
  saveJob(meta)
  res.json(meta)
})

app.listen(PORT, () => {
  console.log(`[copy-cast] api on http://localhost:${PORT}  default=${defaultProvider()}`)
})
