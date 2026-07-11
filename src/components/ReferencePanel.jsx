import Uploader from './Uploader'

// 레퍼런스 이미지 다중 업로드 패널 (최대 참조 장수 표시).
export default function ReferencePanel({ images, onAdd, onRemove, max = 14 }) {
  return (
    <section className="rounded-xl border border-line bg-panel p-4">
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-wide text-slate-200">
          Reference <span className="text-slate-500">레퍼런스</span>
        </h2>
        <span className="text-xs text-slate-500">
          {images.length}/{max}
        </span>
      </header>

      <Uploader
        multiple
        compact
        label="레퍼런스 룩/포즈/스타일 이미지"
        onFiles={onAdd}
      />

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
    </section>
  )
}
