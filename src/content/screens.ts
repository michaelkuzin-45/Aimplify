/** The concept website designs shown in the gallery. Every business in them is invented. */
const picture = (id: string) => `${import.meta.env.BASE_URL}images/screens/${id}.webp`

export const SCREENS = [
  { id: 'main', name: 'Boutique hotel', src: picture('main') },
  { id: 'n1', name: 'Car rental', src: picture('n1') },
  { id: 'n2', name: 'Accounting firm', src: picture('n2') },
  { id: 's1', name: 'Landscaping', src: picture('s1') },
]
/** The same care at phone size. */
export const PHONE_SCREENS = [
  { id: 'm1', name: 'Day spa', src: picture('m1') },
  { id: 'm2', name: 'Barber shop', src: picture('m2') },
]
