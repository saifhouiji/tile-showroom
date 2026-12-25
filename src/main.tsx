import '@fontsource-variable/archivo/index.css'
import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { getCatalog, type Catalog } from './catalog.ts'
import { Customer } from './customer.tsx'
import { Owner } from './owner.tsx'
import { Sign } from './sign.tsx'
import './style.css'

const page = () => location.hash.replace('#', '').split('?')[0]!

function App() {
  const [at, setAt] = useState(page()), [catalog, setCatalog] = useState<Catalog | null>(null), [error, setError] = useState('')
  const load = () => getCatalog().then(c => { setCatalog(c); setError('') }, e => setError(e.message))
  useEffect(() => { load(); const f = () => setAt(page()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => {
    if (catalog?.shop.name) document.title = `${catalog.shop.name} · Essayez vos carreaux`
    if (catalog?.shop.logo) document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = catalog.shop.logo
  }, [catalog])
  if (error && !catalog) return <main class="center"><p>{error}</p><button class="primary" onClick={load}>Réessayer</button></main>
  if (!catalog) return <main class="center"><p>Chargement…</p></main>
  if (at === 'gerant') return <Owner catalog={catalog} reload={load} />
  if (at === 'affiche') return <Sign catalog={catalog} />
  return <Customer key={at} catalog={catalog} />
}

render(<App />, document.getElementById('app')!)
