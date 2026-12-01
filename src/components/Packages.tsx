import { useRef } from 'react'
import { PLANS } from '@/content/packages'

/** The three monthly packages, standing at rising heights like the plinths in the lounge. Each opens its own page. */
export function Packages({ onLook, swipe = false }: { onLook?: (index: number) => void; swipe?: boolean }) {
  const list = useRef<HTMLUListElement>(null)
  // swiped through on a phone, the card in the middle is the one being looked at
  const centred = () => {
    const l = list.current
    if (!swipe || !l) return
    const middle = l.scrollLeft + l.clientWidth / 2
    let best = 0
    ;[...l.children].forEach((c, i) => {
      const at = (el: Element) => Math.abs((el as HTMLElement).offsetLeft + (el as HTMLElement).offsetWidth / 2 - middle)
      if (at(c) < at(l.children[best]!)) best = i
    })
    onLook?.(best)
  }
  return (
    <ul className="plans" ref={list} onScroll={swipe ? centred : undefined}>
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
