import Uploader from './Uploader'

// 내 캐릭터(신원 앵커) — 최대 3장 (클로즈업 + 캐릭터 시트 등) + 메모 필드.
export default function PersonPanel({ images, onAdd, onRemove, meta, onMeta, onMakeSheet, sheetBusy, canMakeSheet }) {
  return (
    <section className="rounded-xl border border-line bg-panel p-4">
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-wide text-slate-200">
          Person <span className="text-slate-500">내 캐릭터</span>
        </h2>
        <span className="text-xs text-slate-500">{images.length}/3 · 신원 앵커</span>
      </header>

      {images.length < 3 && (
        <Uploader
          multiple
          compact
          label="얼굴 클로즈업 + 캐릭터 시트"
          onFiles={onAdd}
        />
      )}

      {images.length > 0 && (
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
      )}

      <button
        onClick={onMakeSheet}
        disabled={!canMakeSheet || sheetBusy}
        title="업로드한 얼굴로 다각도 캐릭터 시트를 생성 → 결과를 Person에 추가하면 신원 고정이 강해집니다"
        className="mt-3 w-full rounded-md border border-accent/40 bg-accent/10 py-2 text-xs font-medium text-accent transition hover:bg-accent/20 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {sheetBusy ? '시트 생성 중…' : '📋 캐릭터 시트 생성 (다각도 앵커)'}
      </button>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <input
          value={meta.name}
          onChange={(e) => onMeta({ ...meta, name: e.target.value })}
          placeholder="이름"
          className="rounded-md border border-line bg-panel2 px-2 py-1.5 text-sm outline-none focus:border-accent"
        />
        <input
          value={meta.age}
          onChange={(e) => onMeta({ ...meta, age: e.target.value })}
          placeholder="나이"
          className="rounded-md border border-line bg-panel2 px-2 py-1.5 text-sm outline-none focus:border-accent"
        />
      </div>
      <textarea
        value={meta.notes}
        onChange={(e) => onMeta({ ...meta, notes: e.target.value })}
        placeholder="특징 (헤어, 눈, 체형, 분위기 등)"
        rows={2}
        className="mt-2 w-full resize-none rounded-md border border-line bg-panel2 px-2 py-1.5 text-sm outline-none focus:border-accent"
      />
    </section>
  )
}
