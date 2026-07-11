import { useRef } from 'react'

// 클릭 또는 드래그&드롭으로 이미지를 받는 재사용 업로더.
export default function Uploader({ multiple, onFiles, label, compact }) {
  const inputRef = useRef(null)

  function handleFiles(fileList) {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'))
    if (files.length) onFiles(files)
  }

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        handleFiles(e.dataTransfer.files)
      }}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-line bg-panel2/50 text-center transition hover:border-accent hover:bg-panel2 ${
        compact ? 'py-4' : 'py-8'
      }`}
    >
      <div className="text-2xl opacity-60">⤒</div>
      <div className="mt-1 text-sm text-slate-300">{label}</div>
      <div className="text-xs text-slate-500">클릭 또는 드래그&드롭</div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        hidden
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
      />
    </div>
  )
}
