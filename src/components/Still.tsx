export const stillUrl = (id: string, shape: 'wide' | 'tall') => `${import.meta.env.BASE_URL}images/rooms/${id}-${shape}.webp`

/** A rendered picture of one room, composed separately for wide and tall windows. */
export function Still({ id, eager = false, alt = '', wide = false }: { id: string; eager?: boolean; alt?: string; wide?: boolean }) {
  return (
    <picture className="still">
      {!wide && <source media="(max-aspect-ratio: 4/5)" srcSet={stillUrl(id, 'tall')} width={900} height={1800} />}
      <img src={stillUrl(id, 'wide')} alt={alt} width={1600} height={900} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" />
    </picture>
  )
}
