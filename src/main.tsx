import '@fontsource-variable/archivo/index.css'
import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { ApiError, enter, getCatalog, type Catalog } from './catalog.ts'
import { Customer } from './customer.tsx'
import './style.css'

/** The code of the sign that was scanned, kept until the visit is open. */
let code = ''
/** Takes the code out of the address, which keeps the rest (a tile or a design). */
function scanned() {
  const parts = location.hash.replace('#', '').split('&'), found = parts.find(p => p.startsWith('q='))?.slice(2)
  if (!found) return
  code = found
  history.replaceState(null, '', `#${parts.filter(p => !p.startsWith('q=')).join('&')}`)
}

function App() {
  const [at, setAt] = useState(0), [catalog, setCatalog] = useState<Catalog | null>(null), [error, setError] = useState<ApiError | null>(null)
  const load = async () => {
    scanned()
    try { if (code) await enter(code); code = '' } catch (e) { if (!(e instanceof ApiError) || e.status !== 503) return setError(e as ApiError) }   // 503: not joined to HouijiStore yet, the examples are shown
    try { setCatalog(await getCatalog()); setError(null) } catch (e) { setError(e as ApiError) }
  }
  useEffect(() => {
    load()
    const f = () => { load().then(() => setAt(n => n + 1)) }
    addEventListener('hashchange', f); return () => removeEventListener('hashchange', f)
  }, [])
  useEffect(() => {
    if (catalog?.shop.name) document.title = `${catalog.shop.name} · Essayez vos carreaux`
    if (catalog?.shop.logo) document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = catalog.shop.logo
  }, [catalog])
  if (error) return <main class="center"><h1>{error.status === 403 ? 'Showroom' : 'Un instant'}</h1><p>{error.message}</p>{error.status !== 403 && <button class="primary" onClick={load}>Réessayer</button>}</main>
  if (!catalog) return <main class="center"><p>Chargement…</p></main>
  return <Customer key={at} catalog={catalog} />
}

render(<App />, document.getElementById('app')!)
