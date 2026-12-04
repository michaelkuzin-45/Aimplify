/** The parts every page shares: header, footer, buttons. */
import { useEffect, useState, type ReactNode } from 'react'

export const NAV: { label: string; href: string; children?: { label: string; href: string }[] }[] = [
  { label: 'Websites', href: '/websites.html', children: [{ label: 'Luxury Automotive demo', href: '/websites/automotive' }, { label: 'Home Services demo', href: '/websites/home-services' }, { label: 'Real Estate demo', href: '/websites/real-estate' }] },
  { label: 'Past Projects', href: '/projects' },
  { label: 'Martian AI', href: '/ai-receptionist.html' },
  { label: 'Automation', href: '/automation.html' },
  { label: 'Pricing', href: '/pricing.html' },
  { label: 'FRONTLINE', href: '/games.html' },
]

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 28 28" aria-hidden="true">
      <rect x="3" y="12" width="4" height="12" rx="2" fill="#3fd6a0" />
      <rect x="12" y="3" width="4" height="18" rx="2" fill="#e2c48f" />
      <rect x="21" y="8" width="4" height="13" rx="2" fill="#7c9dff" />
    </svg>
  )
}

export function Header({ home = false, onHome, startHref = '/start.html' }: { home?: boolean; onHome?: () => void; startHref?: string }) {
  const [open, setOpen] = useState(false)
  const [solid, setSolid] = useState(false)
  const path = window.location.pathname.startsWith('/packages/') ? '/pricing.html' : window.location.pathname.startsWith('/websites/') ? '/websites.html' : window.location.pathname.startsWith('/projects') ? '/projects' : window.location.pathname.replace(/^(\/[a-z-]+)$/, '$1.html')
  useEffect(() => {
    if (home) return
    const read = () => setSolid(window.scrollY > 40)
    read()
    window.addEventListener('scroll', read, { passive: true })
    return () => window.removeEventListener('scroll', read)
  }, [home])
  useEffect(() => {
    if (!open) return
    document.documentElement.classList.add('menu-open')
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', key)
    return () => {
      document.documentElement.classList.remove('menu-open')
      window.removeEventListener('keydown', key)
    }
  }, [open])
  return (
    <header className={`head${solid ? ' is-solid' : ''}${open ? ' is-open' : ''}`}>
      <a className="brand" href="/" onClick={(e) => { if (home && onHome) { e.preventDefault(); onHome() } }} aria-label="AimPlify home">
        <Mark />
        <span>AimPlify</span>
      </a>
      <nav id="site-nav" aria-label="Main">
        {NAV.map((n) => n.children ? (
          <div key={n.href} className="nav-group">
            <a href={n.href} aria-current={path === n.href ? 'page' : undefined} aria-haspopup="true">{n.label}</a>
            <ul className="nav-sub" aria-label={`${n.label} demonstrations`}>{n.children.map((c) => <li key={c.href}><a href={c.href}>{c.label}</a></li>)}</ul>
          </div>
        ) : <a key={n.href} href={n.href} aria-current={path === n.href ? 'page' : undefined}>{n.label}</a>)}
      </nav>
      <a className="btn btn--primary btn--small head-start" href={startHref} aria-label="Start a project">Start<span className="head-start-more">&nbsp;a project</span></a>
      <button type="button" className="burger" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
        <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
        <i /><i />
      </button>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="foot">
      <div className="foot-brand">
        <a className="brand" href="/" aria-label="AimPlify home"><Mark /><span>AimPlify</span></a>
        <p>Websites, AI receptionists and business automation. Based in Potomac, Maryland.</p>
      </div>
      <nav aria-label="Footer">
        {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
        <a href="/start.html">Start a project</a>
        <a href="/privacy.html">Privacy</a>
      </nav>
      <p className="foot-fine">© 2026 AimPlify. The building shown on this site is a concept made for the website, not a real place.</p>
    </footer>
  )
}

export function Btn({ href, onClick, primary, accent, children }: { href?: string; onClick?: () => void; primary?: boolean; accent?: string; children: ReactNode }) {
  const className = `btn${primary ? ' btn--primary' : ''}`
  const style = accent ? ({ '--accent': accent } as React.CSSProperties) : undefined
  return href
    ? <a className={className} style={style} href={href} onClick={onClick}>{children}</a>
    : <button type="button" className={className} style={style} onClick={onClick}>{children}</button>
}
