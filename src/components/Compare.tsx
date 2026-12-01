import { COMPARE, PLANS, type PlanId } from '@/content/packages'

function Value({ v }: { v: boolean | string }) {
  if (v === false) return <><span className="cmp-no" aria-hidden="true">–</span><span className="sr-only">Not included</span></>
  if (v === true) return <><svg className="cmp-yes" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.6 8.2 14.8 16 5.8" /></svg><span className="sr-only">Included</span></>
  return <>{v}</>
}

/**
 * The three packages side by side. `selected` stands out; where `onPick` is given, choosing a name shows that package
 * without leaving the page.
 */
export function Compare({ selected, onPick }: { selected?: PlanId; onPick?: (id: PlanId) => void }) {
  return (
    <div className="cmp-wrap">
      <table className="cmp">
        <caption className="sr-only">What each monthly package includes</caption>
        <thead>
          <tr>
            <th scope="col"><span className="sr-only">Service</span></th>
            {PLANS.map((p) => (
              <th key={p.id} scope="col" className={p.id === selected ? 'is-on' : undefined} style={{ '--accent': p.accent } as React.CSSProperties}>
                <a href={`/packages/${p.id}`} aria-current={p.id === selected ? 'true' : undefined} onClick={onPick ? (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onPick(p.id) } : undefined}>
                  <span>{p.name}</span>
                  <strong>${p.price}</strong>
                  <small>a month</small>
                </a>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COMPARE.map((row) => (
            <tr key={row.what}>
              <th scope="row">{row.what}</th>
              {row.values.map((v, i) => <td key={PLANS[i]!.id} className={PLANS[i]!.id === selected ? 'is-on' : undefined} style={{ '--accent': PLANS[i]!.accent } as React.CSSProperties}><Value v={v} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
