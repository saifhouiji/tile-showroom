import QRCode from 'qrcode'
import { useMemo } from 'preact/hooks'

export function Qr({ value, label }: { value: string; label: string }) {
  const d = useMemo(() => {
    const { modules: m } = QRCode.create(value, { errorCorrectionLevel: 'M' }); let p = ''
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(x, y)) p += `M${x + 4} ${y + 4}h1v1h-1z`
    return { p, n: m.size + 8 }
  }, [value])
  return <svg class="qr" viewBox={`0 0 ${d.n} ${d.n}`} shape-rendering="crispEdges" role="img" aria-label={label}><rect width={d.n} height={d.n} fill="#fff" /><path d={d.p} fill="#000" /></svg>
}
