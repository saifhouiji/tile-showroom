import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'

const PATHS = {
  grid: 'M4 4h16v16H4zM4 9.300h16M4 14.700h16M9.300 4v16M14.700 4v16',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3', grow: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', shrink: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5', search: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.300 15.300L20 20',
  close: 'M6 6l12 12M18 6L6 18', send: 'M4 12l16-8-6 16-3-7z', tune: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 5v4M6 15v4', plus: 'M12 5v14M5 12h14',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10.500a3 3 0 100 6 3 3 0 000-6', back: 'M15 5l-7 7 7 7', print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', turn: 'M19 12a7 7 0 11-2-5M17 3v4h-4', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
}
export const Icon = ({ name }: { name: keyof typeof PATHS }) => <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>

/** A sheet that slides over the page; Escape and the backdrop close it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} class="sheet" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === ref.current) onClose() }}>
    <div class="sheet-in"><header><h2>{title}</h2><button class="round" aria-label="Fermer" onClick={onClose}><Icon name="close" /></button></header>{children}</div>
  </dialog>
}

export function Pills<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string; color?: string }[]; onChange: (v: T) => void }) {
  return <fieldset class="pills"><legend>{label}</legend>{options.map(o =>
    <button type="button" key={o.id} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.color && <i style={{ background: o.color }} />}{o.name}</button>)}</fieldset>
}
