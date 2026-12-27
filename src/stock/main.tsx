// The shop's stock for its administrators, away from the shop. It can only be read: there is nothing here that changes anything.
import '@fontsource-variable/archivo/index.css'
import { render } from 'preact'
import { useEffect, useMemo, useState } from 'preact/hooks'
import { Logo } from '../logo.tsx'
import '../style.css'
import { ago, find, isEmpty, isLate, isLow, quantity, type Filter, type Stock } from './list.ts'
import './stock.css'

const PAGE = 60, REFRESH = 60_000
class Refused extends Error {}
type Copy = { stock: Stock; at: number; hash: string }

async function call(path: string, init?: RequestInit) {
  let r: Response
  try { r = await fetch(`/api/stock${path}`, init) } catch { throw new Error('Pas de connexion. Réessayez.') }
  if (r.ok) return r
  const error = (await r.json().catch(() => null) as { error?: string } | null)?.error ?? 'Le site ne répond pas. Réessayez dans un instant.'
  throw r.status === 401 ? new Refused(error) : new Error(error)
}
async function load(old: Copy | null): Promise<Copy> {
  const r = await call(old ? `?have=${old.hash}` : ''), at = Number(r.headers.get('x-stock-at'))
  return r.status === 204 ? { ...old!, at } : { stock: await r.json() as Stock, at, hash: r.headers.get('x-stock-hash') ?? '' }
}

/** The link shown by HouijiStore. It works once, so the phone asks before using it. */
const invited = () => location.hash.match(/^#lien=([\w-]+\.[\w-]+)$/)?.[1] ?? ''

function App() {
  const [invite, setInvite] = useState(invited), [copy, setCopy] = useState<Copy | null>(null), [error, setError] = useState<Error | null>(null), [busy, setBusy] = useState(false), [now, setNow] = useState(Date.now)
  const refresh = () => load(copy).then(c => { setCopy(c); setError(null) }, (e: Error) => { if (e instanceof Refused) setCopy(null); setError(e) }).finally(() => setNow(Date.now()))
  useEffect(() => { const f = () => { setError(null); setInvite(invited()) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { if (!invite) void refresh() }, [invite])
  useEffect(() => {
    if (invite) return
    const look = () => { if (document.visibilityState === 'visible') void refresh() }, t = setInterval(look, REFRESH)
    document.addEventListener('visibilitychange', look); return () => { clearInterval(t); document.removeEventListener('visibilitychange', look) }
  }, [invite, copy])
  const join = async () => {
    setBusy(true)
    try { await call('/join', { method: 'POST', body: JSON.stringify({ code: invite }) }) } catch (e) {
      // Used already, perhaps by this very phone: the stock itself then says whether it may look.
      if (!(e instanceof Refused) || !await call('').then(() => true, () => false)) { setError(e as Error); return }
    } finally { setBusy(false) }
    history.replaceState(null, '', location.pathname); setError(null); setInvite('')
  }

  if (invite) return <main class="center"><Logo /><h1>Relier ce téléphone au stock</h1><p>Vous pourrez consulter le stock du magasin d’où vous voulez, sans rien pouvoir modifier.</p>
    {error && <p class="stock-bad" role="alert">{error.message}</p>}<button class="primary big" disabled={busy} onClick={join}>Relier ce téléphone</button><small>Ouvrez cette page dans votre navigateur habituel : le lien ne sert qu’une fois.</small></main>
  if (!copy) return <main class="center"><Logo /><h1>Stock du magasin</h1><p>{error ? error.message : 'Chargement…'}</p>{error && !(error instanceof Refused) && <button class="primary" onClick={refresh}>Réessayer</button>}</main>
  return <List copy={copy} now={now} offline={error?.message ?? ''} />
}

function List({ copy: { stock, at }, now, offline }: { copy: Copy; now: number; offline: string }) {
  const [query, setQuery] = useState(''), [filter, setFilter] = useState<Filter>('tous'), [shown, setShown] = useState(PAGE)
  const found = useMemo(() => find(stock.items, query, filter), [stock, query, filter]), late = isLate(at, now)
  const filters: [Filter, string, number][] = [['tous', 'Tous', stock.items.length], ['bas', 'Sous le minimum', stock.items.filter(isLow).length], ['vide', 'Épuisés', stock.items.filter(isEmpty).length]]
  return <main class="stock">
    <header><Logo /><div><h1>Stock</h1><small>{stock.shop}</small></div><small class="when">Reçu {ago(at, now)}</small></header>
    {offline ? <p class="stock-warn" role="status">{offline} Voici la dernière copie reçue.</p> : late && <p class="stock-warn" role="status">Le magasin n’a rien envoyé depuis. Son ordinateur ou son internet est sans doute éteint : le stock a pu changer.</p>}
    <div class="find"><input type="search" aria-label="Chercher un article" placeholder="Nom ou référence" autocomplete="off" value={query} onInput={e => { setQuery(e.currentTarget.value); setShown(PAGE) }} />
      <div class="filters">{filters.map(([id, name, n]) => <button key={id} aria-pressed={filter === id} onClick={() => { setFilter(id); setShown(PAGE) }}>{name} <small>{n}</small></button>)}</div></div>
    {found.length ? <ul>{found.slice(0, shown).map(i => <li key={i.ref}><div><b>{i.name}</b><small>{[i.ref, i.category].filter(Boolean).join(' · ')}</small></div>
      <div class="qty"><b class={isEmpty(i) ? 'none' : ''}>{quantity(i.qty, i.unit)}</b>{isLow(i) && <small class="low">Minimum {quantity(i.min)}</small>}<small>{i.at.map((q, n) => q ? `${stock.places[n]} ${quantity(q)}` : '').filter(Boolean).join(' · ')}</small></div></li>)}</ul>
      : <p class="nothing">Aucun article trouvé.</p>}
    {found.length > shown && <button class="big" onClick={() => setShown(shown + PAGE)}>Afficher la suite ({found.length - shown})</button>}
  </main>
}

render(<App />, document.getElementById('app')!)
