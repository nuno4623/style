const STATUS = {
  queued: { label: '대기', cls: 'text-slate-400 bg-slate-500/10' },
  running: { label: '생성 중', cls: 'text-amber-300 bg-amber-500/10 animate-pulse' },
  done: { label: '완료', cls: 'text-emerald-300 bg-emerald-500/10' },
  error: { label: '실패', cls: 'text-rose-300 bg-rose-500/10' },
}

// 결과/잡큐 갤러리. 배치 상태 + 썸네일 그리드 + 폴더/새로고침.
export default function GalleryPanel({ jobs, onOpenFolder, onRefresh, onSelect }) {
  const done = jobs.filter((j) => j.status === 'done').length
  const running = jobs.filter((j) => j.status === 'running').length

  return (
    <section className="flex h-full flex-col rounded-xl border border-line bg-panel">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold tracking-wide text-slate-200">
            Generated <span className="text-slate-500">결과</span>
          </h2>
          <span className="text-xs text-slate-500">
            완료 {done} · 진행 {running} · 전체 {jobs.length}
          </span>
        </div>
        <div className="flex gap-2">
          <button onClick={onRefresh} className="rounded-md border border-line px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500">
            새로고침
          </button>
          <button onClick={onOpenFolder} className="rounded-md border border-line px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500">
            폴더 열기
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-auto p-4">
        {jobs.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-600">
            아직 생성된 결과가 없습니다. 좌측에서 이미지를 넣고 Generate 하세요.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {jobs.map((job) => {
              const st = STATUS[job.status] || STATUS.queued
              return (
                <button
                  key={job.id}
                  onClick={() => onSelect?.(job)}
                  className="group overflow-hidden rounded-lg border border-line bg-panel2 text-left"
                >
                  <div className="relative aspect-[2/3] w-full">
                    {job.thumb ? (
                      <img src={job.thumb} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div
                        className="h-full w-full"
                        style={{ background: job.placeholder || '#1b1e26' }}
                      />
                    )}
                    <span className={`absolute left-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-medium ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  <div className="px-2 py-1.5 text-[11px] text-slate-400">
                    <div className="truncate">{job.angleLabel || '—'} · {job.moodLabel || '—'}</div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
