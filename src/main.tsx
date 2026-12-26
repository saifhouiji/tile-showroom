import '@fontsource-variable/archivo/index.css'
import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { ApiError, enter, getCatalog, type Catalog } from './catalog.ts'
import { Customer } from './customer.tsx'
import './style.css'

/** The code of the sign that was scanned, kept until the visit is open. */
let code = ''
const parts = () => location.hash.replace('#', '').split('&')
/** Takes the code out of the address once the server has answered, and keeps the rest (a tile or a design). Until then a reload still has it. */
const forget = () => { code = ''; if (parts().some(p => p.startsWith('q='))) history.replaceState(null, '', `#${parts().filter(p => !p.startsWith('q=')).join('&')}`) }

function App() {
  const [at, setAt] = useState(0), [catalog, setCatalog] = useState<Catalog | null>(null), [error, setError] = useState<ApiError | null>(null)
  const load = async () => {
    code = parts().find(p => p.startsWith('q='))?.slice(2) || code
    // 503: not joined to HouijiStore yet. The catalogue then says whether the examples may be shown.
    try { if (code) await enter(code) } catch (e) { if (!(e instanceof ApiError) || e.status !== 503) { if (e instanceof ApiError && e.status === 403) forget(); return setError(e as ApiError) } }
    try { const c = await getCatalog(); forget(); setCatalog(c); setError(null) } catch (e) { setError(e as ApiError) }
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
