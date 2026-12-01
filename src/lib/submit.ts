/**
 * Submissions go to the same Formspree form the original /order.html already uses (so no new account or ID is
 * invented). Every payload carries a distinct "Source" and subject prefix so the inbox can tell them apart and
 * the legacy order flow is untouched.
 */
export const FORM_ENDPOINT = 'https://formspree.io/f/mwvrpqqq'
export const FALLBACK_EMAIL = 'michaelkuzin8@gmail.com'

export type SubmitResult = { ok: true } | { ok: false; error: string }

export async function submitRequest(payload: Record<string, string>): Promise<SubmitResult> {
  try {
    const res = await fetch(FORM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.ok) return { ok: true }
    let error = 'The message could not be sent right now.'
    try {
      const j = (await res.json()) as { errors?: { message?: string }[] }
      if (j.errors?.length) error = j.errors.map((e) => e.message).filter(Boolean).join(' ')
    } catch { /* keep the generic message */ }
    return { ok: false, error }
  } catch {
    return { ok: false, error: 'We could not reach the server. Check your connection and try again.' }
  }
}

export const mailtoFallback = (subject: string, body: string) => `mailto:${FALLBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())
