// Printable pages: the sign for the showroom, and one small label per tile.
import QRCode from 'qrcode'
import { useMemo, useState } from 'preact/hooks'
import type { Catalog } from './catalog.ts'
import { size } from './design.ts'
import { Icon } from './ui.tsx'

export function Qr({ value }: { value: string }) {
  const d = useMemo(() => {
    const { modules: m } = QRCode.create(value, { errorCorrectionLevel: 'M' }); let p = ''
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(x, y)) p += `M${x + 4} ${y + 4}h1v1h-1z`
    return { p, n: m.size + 8 }
  }, [value])
  return <svg class="qr" viewBox={`0 0 ${d.n} ${d.n}`} shape-rendering="crispEdges" role="img" aria-label="Code QR"><rect width={d.n} height={d.n} fill="#fff" /><path d={d.p} fill="#000" /></svg>
}

export function Sign({ catalog }: { catalog: Catalog }) {
  const base = location.href.split('#')[0]!, [what, setWhat] = useState<'sign' | 'labels'>('sign')
  return <main class="print-page">
    <header class="no-print top"><a class="round" href="#gerant" aria-label="Retour"><Icon name="back" /></a>
      <div class="zones"><button aria-pressed={what === 'sign'} onClick={() => setWhat('sign')}>Affiche A4</button><button aria-pressed={what === 'labels'} onClick={() => setWhat('labels')}>Étiquettes</button></div>
      <button class="primary" onClick={() => print()}><Icon name="print" />Imprimer</button></header>
    {/^https?:\/\/(localhost|127\.|\[)/.test(base) || catalog.local ? <p class="no-print warn">Ces codes mènent à {base}. Imprimez-les seulement depuis l’adresse publique du site.</p> : null}
    {what === 'sign'
      ? <article class="poster"><div class="band" />{catalog.shop.logo && <img class="logo" src={catalog.shop.logo} alt="" />}<p class="shop">{catalog.shop.name || 'Showroom'}</p><h1>Essayez votre carrelage chez vous</h1>
          <Qr value={base} /><ol><li>Scannez le code avec l’appareil photo.</li><li>Choisissez une pièce, puis vos carreaux.</li><li>Envoyez votre choix au vendeur.</li></ol><p class="free">Gratuit, sans compte et sans application.</p><div class="band" /></article>
      : <article class="labels">{catalog.examples ? <p>Ajoutez d’abord vos carreaux.</p> : catalog.tiles.map(t => <div key={t.id}><Qr value={`${base}#carreau=${encodeURIComponent(t.ref)}`} /><p><b>{t.name}</b><span>Réf. {t.ref}</span><span>{size(t)}</span><small>Scannez pour le voir posé</small></p></div>)}</article>}
  </main>
}
