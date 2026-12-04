/** The illustrative fleet of the exotic rental concept. Photographs are openly licensed and credited; none is on offer. */
const IMG = (name: string) => `/images/websites/automotive/${name}.webp`

export const FLEET = [
  { name: 'Lamborghini Huracán Performante', kind: 'Mid-engine V10 coupe', file: IMG('huracan-front'), alt: 'A Lamborghini Huracán Performante seen from the front' },
  { name: 'Ferrari 488 GTB', kind: 'Mid-engine V8 coupe', file: IMG('ferrari-front'), alt: 'A Ferrari coupe seen from the front' },
  { name: 'McLaren 720S', kind: 'Mid-engine V8 coupe', file: IMG('mclaren-front'), alt: 'A McLaren 720S seen from the front' },
  { name: 'Rolls-Royce Cullinan', kind: 'Luxury SUV', file: IMG('cullinan-front'), alt: 'A Rolls-Royce Cullinan seen from the front' },
]
