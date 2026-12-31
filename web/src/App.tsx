import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import {
  ArrowLeftRight, ArrowRight, CalendarDays, ChartNoAxesCombined, ChartPie, ChevronRight,
  Ellipsis, Layers, LayoutDashboard, Moon, ReceiptText, Settings, Sun, Wallet,
} from 'lucide-react'
import { useDispatch } from 'react-redux'
import SignIn from './SignIn'
import Profile from './Profile'
import { api } from './api'
import { useGetMeQuery, useGetStatusQuery } from './generated'

const primary = [
  { title: 'Overview', path: '/', Icon: LayoutDashboard },
  { title: 'Bills', path: '/bills', Icon: ReceiptText },
  { title: 'Transactions', path: '/transactions', Icon: ArrowLeftRight },
  { title: 'Accounts', path: '/accounts', Icon: Wallet },
]
const secondary = [
  { title: 'Budgets', path: '/budgets', Icon: ChartPie },
  { title: 'Forecast', path: '/forecast', Icon: ChartNoAxesCombined },
  { title: 'Settings', path: '/settings', Icon: Settings },
]
const more = { title: 'More', path: '/more', Icon: Ellipsis }
const pages = [...primary, ...secondary, more]

function NavItem({ title, path, Icon }: typeof more) {
  return <NavLink to={path} end><Icon aria-hidden="true" />{title}</NavLink>
}

function Connection() {
  const { data, isError, isFetching, refetch } = useGetStatusQuery(undefined, {
    pollingInterval: 60_000,
  })
  const online = data?.status === 'ok' && !isError
  return (
    <div className="connection">
      <span role="status" className={online ? 'online' : ''}>
        {online ? 'Connected' : isFetching ? 'Connecting…' : 'Offline'}
      </span>
      {!online && !isFetching && <button onClick={refetch}>Retry</button>}
    </div>
  )
}

function Overview() {
  return (
    <>
      <section className="banner">
        <h2>Your financial overview</h2>
        <p>Track balances, upcoming payments and spending across your accounts.</p>
        <Link to="/accounts">View accounts <ArrowRight /></Link>
      </section>
      <div className="panels">
        <section>
          <Link to="/bills" className="heading"><h2>Next 7 days</h2><ChevronRight /></Link>
          <div className="empty">
            <CalendarDays />
            <h3>No scheduled bills</h3>
            <p>Upcoming bills and income will appear here.</p>
          </div>
        </section>
        <section>
          <Link to="/transactions" className="heading"><h2>Recent transactions</h2><ChevronRight /></Link>
          <div className="empty">
            <ArrowLeftRight />
            <h3>No transactions yet</h3>
            <p>Your latest account activity will appear here.</p>
          </div>
        </section>
      </div>
    </>
  )
}

function initialTheme() {
  const theme = localStorage.getItem('theme')
  return theme === 'dark' || theme === 'light'
    ? theme : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function App() {
  const dispatch = useDispatch()
  const { data: me, error, refetch } = useGetMeQuery(undefined, { pollingInterval: 60_000 })
  function clearSession() {
    dispatch(api.util.resetApiState())
  }
  const { pathname } = useLocation()
  const [theme, setTheme] = useState(initialTheme)
  useEffect(() => {
    if (!me) return
    if (me.theme !== 'system') {
      setTheme(me.theme)
      return
    }
    const preference = window.matchMedia('(prefers-color-scheme: dark)')
    const follow = () => setTheme(preference.matches ? 'dark' : 'light')
    follow()
    preference.addEventListener('change', follow)
    return () => preference.removeEventListener('change', follow)
  }, [me])
  const current = pages.find(page => page.path === pathname)
  const next = theme === 'light' ? 'dark' : 'light'
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }, [theme])
  useEffect(() => {
    document.title = (current?.title ?? 'Page not found') + ' · Finance Tracker'
  }, [current])

  if (error && 'status' in error && error.status === 401) return <SignIn onSuccess={clearSession} />
  if (error) return <main><p role="alert">Could not check your session.</p><button onClick={refetch}>Retry</button></main>
  if (!me) return <main role="status">Checking your session…</main>
  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside>
        <Link className="brand" to="/"><Layers />Finance Tracker</Link>
        <nav aria-label="Main">
          {primary.map(page => <NavItem key={page.path} {...page} />)}
          <div className="secondary">
            {secondary.map(page => <NavItem key={page.path} {...page} />)}
          </div>
          <div className="more"><NavItem {...more} /></div>
        </nav>
        <Connection />
      </aside>
      <main id="main">
        <header>
          <h1>{current?.title ?? 'Page not found'}</h1>
          <div className="date"><CalendarDays />{new Date().toLocaleDateString(undefined, {
            weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
          })}</div>
          <button className="theme" aria-label={`Switch to ${next} mode`} onClick={() => setTheme(next)}>
            {next === 'dark' ? <Moon /> : <Sun />}
          </button>
        </header>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/more" element={
            <section className="directory">
              {secondary.map(page => <NavItem key={page.path} {...page} />)}
            </section>
          } />
          <Route path="/settings" element={<Profile me={me} refresh={refetch} onExit={clearSession} />} />
          {pages.filter(page => !['/', '/more', '/settings'].includes(page.path)).map(({ path, Icon, title }) =>
            <Route key={path} path={path} element={
              <section className="empty">
                <Icon /><h2>{title} will be available in a later update.</h2>
                <Link to="/">Back to overview</Link>
              </section>
            } />
          )}
          <Route path="*" element={<Link to="/">Back to overview</Link>} />
        </Routes>
      </main>
    </div>
  )
}
