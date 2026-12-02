/** The photographs a demonstration site uses, with who made each, under what licence, and where it came from. */
import credits from '@/content/credits.json'

interface Credit { file: string; title: string; author: string; license: string; licenseUrl: string; source: string }

export function Credits({ folder, className }: { folder: string; className?: string }) {
  const own = (credits as Credit[]).filter((c) => c.file.startsWith(`/images/websites/${folder}/`)).sort((a, b) => a.file.localeCompare(b.file))
  return (
    <section className={className} aria-labelledby="credits-h">
      <h1 id="credits-h">Photo credits</h1>
      <p>Every photograph on this demonstration site is used under an open licence or released to the public domain. Photographs show places and vehicles that are not connected to this demonstration.</p>
      <ul className="credit-list">
        {own.map((c) => (
          <li key={c.file}>
            <img src={c.file} alt="" loading="lazy" width="120" height="80" />
            <span>
              <strong>{c.title}</strong>
              <small>By {c.author || 'unknown'} · {c.licenseUrl ? <a href={c.licenseUrl} target="_blank" rel="noreferrer">{c.license}</a> : c.license} · <a href={c.source} target="_blank" rel="noreferrer">Source</a></small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The credit for one picture, as a short line. */
export function creditFor(file: string) {
  const c = (credits as Credit[]).find((x) => x.file === file)
  return c ? `${c.author || 'Unknown'} · ${c.license}` : ''
}
