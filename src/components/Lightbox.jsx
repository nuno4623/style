import { useEffect } from 'react'

// 클릭한 결과를 원본 크기로 보여주는 오버레이. ESC / 바깥 클릭 / ✕ 로 닫기.
export default function Lightbox({ job, onClose, onUseAsPerson }) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  if (!job) return null

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-6"
    >
      <button
        onClick={onClose}
        className="absolute right-4 top-4 rounded-md bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20"
      >
        ✕ 닫기 (ESC)
      </button>

      <img
        src={job.file || job.thumb}
        alt=""
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="mt-3 flex max-w-[92vw] items-center gap-3 rounded-lg bg-panel/90 px-4 py-2 text-xs text-slate-300"
      >
        <span className="shrink-0 text-slate-500">
          {[job.angleLabel, job.moodLabel].filter(Boolean).join(' · ') || '—'}
        </span>
        <span className="truncate text-slate-400" title={job.prompt}>
          {job.prompt}
        </span>
        <a
          href={job.file || job.thumb}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 rounded border border-line px-2 py-0.5 text-slate-300 hover:border-slate-500"
        >
          새 탭에서 원본
        </a>
        <a
          href={job.file || job.thumb}
          download={(job.file || job.thumb || '').split('/').pop()}
          className="shrink-0 rounded border border-line px-2 py-0.5 text-slate-300 hover:border-slate-500"
        >
          ⬇ 다운로드
        </a>
        {onUseAsPerson && (
          <button
            onClick={() => onUseAsPerson(job)}
            className="shrink-0 rounded border border-accent/50 bg-accent/10 px-2 py-0.5 text-accent hover:bg-accent/20"
          >
            + Person에 추가
          </button>
        )}
      </div>
    </div>
  )
}
