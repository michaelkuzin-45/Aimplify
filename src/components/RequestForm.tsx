import { useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { PLANS, planById, planLabel, type PlanId } from '@/content/packages'
import { FALLBACK_EMAIL, isEmail, mailtoFallback, submitRequest } from '@/lib/submit'

const SERVICES = [
  { id: 'website', label: 'New website' },
  { id: 'redesign', label: 'Website redesign' },
  { id: 'martian', label: 'AI receptionist' },
  { id: 'booking', label: 'Booking and scheduling' },
  { id: 'automation', label: 'Business automation' },
  { id: 'care', label: 'Hosting and monthly care' },
  { id: 'unsure', label: 'Not sure yet' },
]
const BUDGETS = ['$1,000 to $2,000', '$2,000 to $3,500', '$3,500 to $5,000', 'More than $5,000', 'Monthly package only', 'Not sure yet']

type Fields = { name: string; business: string; email: string; phone: string; service: string; budget: string; message: string }
type Errors = Partial<Record<'name' | 'email' | 'phone' | 'contact' | 'service', string>>
type State = { step: 'edit' } | { step: 'sending' } | { step: 'sent'; to: string } | { step: 'failed'; why: string; mail: string }

/** What the link that brought the visitor here already told us. */
function fromAddress() {
  const q = new URLSearchParams(window.location.search)
  const plan = planById(q.get('plan'))?.id ?? ''
  const need = q.get('need')?.split(',')[0] ?? ''
  const service = SERVICES.some((s) => s.id === need) ? need : plan ? 'care' : ''
  return { plan: plan as PlanId | '', fields: { name: '', business: '', email: '', phone: '', service, budget: '', message: '' } satisfies Fields }
}

/** Keeps the address in step with the chosen package, so reloading the page keeps it. */
function remember(plan: PlanId | '') {
  const url = new URL(window.location.href)
  if (plan) url.searchParams.set('plan', plan)
  else url.searchParams.delete('plan')
  window.history.replaceState(window.history.state, '', url)
}

/** The package the visitor came with, always in view, and changeable. */
function Interest({ plan, onChange }: { plan: PlanId | ''; onChange: (p: PlanId | '') => void }) {
  const [open, setOpen] = useState(false)
  const chosen = planById(plan)
  return (
    <div className="interest request-wide" style={chosen ? ({ '--accent': chosen.accent } as CSSProperties) : undefined}>
      <div className="interest-now">
        <p aria-live="polite">{chosen ? <>Interested in: <strong>{planLabel(chosen)}</strong></> : 'No monthly package selected'}</p>
        <button type="button" className="interest-change" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Done' : chosen ? 'Change' : 'Add one'}</button>
      </div>
      {open && (
        <fieldset>
          <legend className="sr-only">Monthly package</legend>
          {[...PLANS.map((p) => ({ id: p.id as PlanId | '', label: planLabel(p) })), { id: '' as const, label: 'No monthly package' }].map((o) => (
            <label key={o.id || 'none'} className="chip">
              <input type="radio" name="package" value={o.id} checked={plan === o.id} onChange={() => onChange(o.id)} />
              <span>{o.label}</span>
            </label>
          ))}
        </fieldset>
      )}
    </div>
  )
}

export function RequestForm() {
  const [start] = useState(fromAddress)
  const [f, setF] = useState<Fields>(start.fields)
  const [plan, setPlan] = useState<PlanId | ''>(start.plan)
  const [errors, setErrors] = useState<Errors>({})
  const [state, setState] = useState<State>({ step: 'edit' })
  const busy = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const trap = useRef<HTMLInputElement>(null)

  const set = (key: keyof Fields) => (e: { target: { value: string } }) => {
    setF((was) => ({ ...was, [key]: e.target.value }))
    setErrors((was) => ({ ...was, [key]: undefined, contact: key === 'email' || key === 'phone' ? undefined : was.contact }))
  }

  const check = () => {
    const e: Errors = {}
    const digits = f.phone.replace(/\D/g, '').length
    if (!f.name.trim()) e.name = 'Add your name.'
    if (!f.email.trim() && !f.phone.trim()) e.contact = 'Add an email or a phone number so we can reply.'
    if (f.email.trim() && !isEmail(f.email)) e.email = 'That email address looks incomplete.'
    if (f.phone.trim() && digits < 7) e.phone = 'That phone number looks too short.'
    if (!f.service) e.service = 'Choose what you need help with.'
    return e
  }

  const send = async (event: FormEvent) => {
    event.preventDefault()
    if (busy.current) return
    const e = check()
    setErrors(e)
    if (Object.keys(e).length) {
      const first = e.name ? 'name' : e.email || e.contact ? 'email' : e.phone ? 'phone' : 'service'
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
      return
    }
    // a filled trap field means a script, not a person
    if (trap.current?.value) return
    busy.current = true
    setState({ step: 'sending' })
    const chosen = planById(plan)
    const payload: Record<string, string> = {
      _subject: `AimPlify project request from ${f.name.trim()}${f.business.trim() ? ` (${f.business.trim()})` : ''}${chosen ? `: ${chosen.name}` : ''}`,
      Source: 'aimplify.one project request form',
      Name: f.name.trim(),
      Business: f.business.trim(),
      ...(f.email.trim() ? { email: f.email.trim() } : {}),
      Phone: f.phone.trim(),
      'Service needed': SERVICES.find((s) => s.id === f.service)!.label,
      Package: chosen ? planLabel(chosen) : 'None selected',
      Budget: f.budget,
      Description: f.message.trim(),
    }
    const result = await submitRequest(payload)
    busy.current = false
    if (result.ok) setState({ step: 'sent', to: f.email.trim() || f.phone.trim() })
    else {
      const body = Object.entries(payload).filter(([k, v]) => v && !k.startsWith('_') && k !== 'Source').map(([k, v]) => `${k === 'email' ? 'Email' : k}: ${v}`).join('\n')
      setState({ step: 'failed', why: result.error, mail: mailtoFallback(payload._subject!, body) })
    }
  }

  if (state.step === 'sent') {
    const chosen = planById(plan)
    return (
      <div className="request request--sent" role="status">
        <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" /><path d="M19 33.5 28.5 43 46 24" /></svg>
        <h3>Request sent.</h3>
        <p>Thanks, {f.name.trim().split(' ')[0]}. We have it{chosen ? `, with your interest in ${chosen.name}` : ''}, and will reply at {state.to}.</p>
        <a className="btn" href="/">Back to the atrium</a>
      </div>
    )
  }

  const field = (key: 'name' | 'business' | 'email' | 'phone', label: string, extra: React.InputHTMLAttributes<HTMLInputElement>, optional = false) => {
    const error = errors[key as keyof Errors]
    return (
      <label className="field">
        <span>{label}{optional && <em> optional</em>}</span>
        <input name={key} value={f[key]} onChange={set(key)} aria-invalid={error ? true : undefined} aria-describedby={error ? `err-${key}` : undefined} {...extra} />
        {error && <small id={`err-${key}`} className="field-error">{error}</small>}
      </label>
    )
  }

  return (
    <form className="request" ref={form} onSubmit={send} noValidate>
      <div className="request-grid">
        <Interest plan={plan} onChange={(p) => { setPlan(p); remember(p) }} />
        {field('name', 'Your name', { autoComplete: 'name', maxLength: 100 })}
        {field('business', 'Business name', { autoComplete: 'organization', maxLength: 120 }, true)}
        {field('email', 'Email', { type: 'email', autoComplete: 'email', inputMode: 'email', maxLength: 200 })}
        {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', maxLength: 40 })}
        {errors.contact && <p className="field-error request-wide" role="alert">{errors.contact}</p>}
        <label className="field">
          <span>Service needed</span>
          <select name="service" value={f.service} onChange={set('service')} aria-invalid={errors.service ? true : undefined} aria-describedby={errors.service ? 'err-service' : undefined}>
            <option value="">Choose one</option>
            {SERVICES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          {errors.service && <small id="err-service" className="field-error">{errors.service}</small>}
        </label>
        <label className="field">
          <span>Budget<em> optional</em></span>
          <select name="budget" value={f.budget} onChange={set('budget')}>
            <option value="">Choose one</option>
            {BUDGETS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label className="field request-wide">
          <span>Short project description<em> optional</em></span>
          <textarea name="message" rows={3} value={f.message} onChange={set('message')} maxLength={2000} />
        </label>
        <input ref={trap} className="trap" type="text" name="_gotcha" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      </div>
      {state.step === 'failed' && (
        <div className="request-failed" role="alert">
          <p><strong>Your request was not sent.</strong> {state.why}</p>
          <p>Try again, or <a href={state.mail}>send it by email</a> to {FALLBACK_EMAIL}.</p>
        </div>
      )}
      <div className="request-send">
        <button type="submit" className="btn btn--primary" disabled={state.step === 'sending'}>{state.step === 'sending' ? 'Sending request' : state.step === 'failed' ? 'Try again' : 'Send request'}</button>
        <p>We use your details to reply to your request.</p>
      </div>
    </form>
  )
}
