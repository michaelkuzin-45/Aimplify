/**
 * What every demonstration site shares: the thin AimPlify bar (back to the gallery, see it at phone size, a plain
 * statement that the business is invented), moving between the site's own views, and forms that send nothing.
 */
import { Component, StrictMode, useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './demo.css'

export const embedded = new URLSearchParams(window.location.search).has('embed')
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function mountDemo(node: ReactNode) {
  if (embedded) document.documentElement.classList.add('is-embedded')
  createRoot(document.getElementById('root')!).render(<StrictMode>{node}</StrictMode>)
}

/** The site's views live in the address (#collection), so Back and reload behave. */
export function useView<T extends string>(views: readonly T[]): [T, (v: T) => void] {
  const read = useCallback((): T => {
    const hash = window.location.hash.slice(1) as T
    return views.includes(hash) ? hash : views[0]!
  }, [views])
  const [view, setView] = useState<T>(read)
  useEffect(() => {
    const moved = () => setView(read())
    window.addEventListener('hashchange', moved)
    window.addEventListener('popstate', moved)
    return () => { window.removeEventListener('hashchange', moved); window.removeEventListener('popstate', moved) }
  }, [read])
  const go = useCallback((v: T) => {
    if (v !== read()) window.history.pushState(null, '', `${window.location.pathname}${window.location.search}#${v}`)
    setView(v)
  }, [read])
  return [view, go]
}

/** Whether WebGL2 can be used at all, so a still picture can stand in where it cannot. */
export const has3D = (() => {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
})()

export class Safe3D extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

/** True while the element is on screen, so nothing is drawn out of sight. */
export function useOnScreen(ref: React.RefObject<Element | null>) {
  const [on, setOn] = useState(true)
  useEffect(() => {
    if (!ref.current) return
    const watch = new IntersectionObserver(([e]) => setOn(e!.isIntersecting))
    watch.observe(ref.current)
    return () => watch.disconnect()
  }, [ref])
  return on
}

export function DemoBar({ name }: { name: string }) {
  const [phone, setPhone] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (phone && !d.open) d.showModal()
    if (!phone && d.open) d.close()
    // the page behind rests while the phone view is up
    window.dispatchEvent(new CustomEvent('demo:rest', { detail: phone }))
  }, [phone])
  if (embedded) return null
  const address = `${window.location.pathname}?embed=1${window.location.hash}`
  return (
    <>
      <aside className="demobar" aria-label="About this demonstration">
        <a href="/websites.html#showcase"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4 6 10l6 6" /></svg><span>Back to AimPlify</span></a>
        <p><strong>Website demonstration.</strong> <span>{name}: a conceptual example, not a real business.</span></p>
        <button type="button" className="demobar-phone" onClick={() => setPhone(true)}>See it on a phone</button>
        <a className="demobar-start" href="/start.html?need=website">Get yours</a>
      </aside>
      <dialog ref={dialog} className="phoneview" aria-label={`${name} at phone size`} onClose={() => setPhone(false)} onClick={(e) => { if (e.target === e.currentTarget) setPhone(false) }}>
        {phone && (
          <div className="phoneview-in">
            <div className="phoneview-head"><p>{name} on a phone</p><button type="button" onClick={() => setPhone(false)}>Close</button></div>
            <div className="phoneview-device"><iframe title={`${name} at phone size`} src={address} /></div>
          </div>
        )}
      </dialog>
    </>
  )
}

export function useResting() {
  const [rest, setRest] = useState(false)
  useEffect(() => {
    const on = (e: Event) => setRest((e as CustomEvent<boolean>).detail)
    window.addEventListener('demo:rest', on)
    return () => window.removeEventListener('demo:rest', on)
  }, [])
  return rest
}

export interface DemoField {
  name: string
  label: string
  type?: 'text' | 'email' | 'tel' | 'date' | 'select' | 'textarea'
  options?: string[]
  value?: string
  required?: boolean
}

/** A working form that checks what is typed and then sends nothing, and says so before and after. */
export function DemoForm({ fields, submit, done, onValues, onChange }: { fields: DemoField[]; submit: string; done: string; onValues?: (v: Record<string, string>) => void; onChange?: (v: Record<string, string>) => void }) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.name, f.value ?? ''])))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const update = (next: Record<string, string>) => { setValues(next); onChange?.(next) }
  const [sent, setSent] = useState(false)
  // a choice made elsewhere on the page (a car, a service) flows in
  const given = fields.map((f) => f.value ?? '').join('|')
  useEffect(() => {
    setValues((was) => Object.fromEntries(fields.map((f) => [f.name, f.value || was[f.name] || ''])))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [given])
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const found: Record<string, string> = {}
    for (const f of fields) {
      const v = (values[f.name] ?? '').trim()
      if (f.required && !v) found[f.name] = `Add ${f.label.toLowerCase()}.`
      else if (v && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) found[f.name] = 'That email address looks incomplete.'
    }
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) return void e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
    onValues?.(values)
    setSent(true)
  }
  if (sent) {
    return (
      <div className="dform-done" role="status">
        <h3>{done}</h3>
        <p>This is a demonstration, so nothing was sent or stored. On a real site your request would reach the business.</p>
        <button type="button" onClick={() => setSent(false)}>Start again</button>
      </div>
    )
  }
  return (
    <form className="dform" onSubmit={send} noValidate>
      {fields.map((f) => (
        <label key={f.name} className={f.type === 'textarea' ? 'dform-wide' : undefined}>
          <span>{f.label}{!f.required && <em> optional</em>}</span>
          {f.type === 'select' ? (
            <select name={f.name} value={values[f.name]} onChange={(e) => update({ ...values, [f.name]: e.target.value })} aria-invalid={errors[f.name] ? true : undefined}>
              <option value="">Choose</option>
              {f.options!.map((o) => <option key={o}>{o}</option>)}
            </select>
          ) : f.type === 'textarea' ? (
            <textarea name={f.name} rows={3} value={values[f.name]} onChange={(e) => update({ ...values, [f.name]: e.target.value })} />
          ) : (
            <input name={f.name} type={f.type ?? 'text'} value={values[f.name]} onChange={(e) => update({ ...values, [f.name]: e.target.value })} aria-invalid={errors[f.name] ? true : undefined} autoComplete="off" />
          )}
          {errors[f.name] && <small role="alert">{errors[f.name]}</small>}
        </label>
      ))}
      <p className="dform-note">Demonstration form. Nothing you type here is sent anywhere; please don’t enter real details.</p>
      <button type="submit">{submit}</button>
    </form>
  )
}
