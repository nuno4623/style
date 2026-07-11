// 단일/다중 선택 칩 버튼 그룹 (카메라앵글, 분위기, aspect 공용).
export default function ChipGroup({ title, hint, options, value, onChange, multi }) {
  const selected = multi ? value : value ? [value.id] : []

  function toggle(opt) {
    if (multi) {
      const exists = value.some((v) => v.id === opt.id)
      onChange(exists ? value.filter((v) => v.id !== opt.id) : [...value, opt])
    } else {
      onChange(value?.id === opt.id ? null : opt)
    }
  }

  return (
    <div>
      <div className="mb-2 flex items-baseline gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</h3>
        {hint && <span className="text-[11px] text-slate-600">{hint}</span>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const on = selected.includes(opt.id)
          return (
            <button
              key={opt.id}
              onClick={() => toggle(opt)}
              className={`rounded-full border px-3 py-1.5 text-xs transition ${
                on
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-line bg-panel2 text-slate-300 hover:border-slate-500'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
