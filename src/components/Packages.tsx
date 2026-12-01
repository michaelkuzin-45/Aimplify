import { PLANS } from '@/content/packages'

/** The three monthly packages, standing at rising heights like the plinths in the lounge. Each opens its own page. */
export function Packages({ onLook }: { onLook?: (index: number) => void }) {
  return (
    <ul className="plans">
      {PLANS.map((p, i) => (
        <li key={p.id} className="plan" style={{ '--accent': p.accent, '--step': i } as React.CSSProperties} onPointerEnter={() => onLook?.(i)} onPointerLeave={() => onLook?.(-1)} onFocus={() => onLook?.(i)} onBlur={() => onLook?.(-1)}>
          <h3>{p.name}</h3>
          <p className="plan-price"><strong>${p.price}</strong> a month</p>
          <p className="plan-line">{p.line}</p>
          <ul>{p.items.map((t) => <li key={t}>{t}</li>)}</ul>
          <a className="btn" href={`/packages/${p.id}`} aria-label={`Ask about ${p.name}, $${p.price} a month: see what is included`}>Ask about {p.name}</a>
        </li>
      ))}
    </ul>
  )
}
