/** The demonstration websites. Every business in them is invented; they exist to show what AimPlify can build. */
export interface Demo {
  id: 'maraval' | 'kestrel' | 'halden'
  name: string
  kind: string
  line: string
  shows: string[]
  accent: string
  href: string
}

export const DEMOS: Demo[] = [
  {
    id: 'maraval', name: 'Maraval', kind: 'Exotic automotive', accent: '#e8643c', href: '/showcase/maraval',
    line: 'A cinematic 3D showroom for a fictional exotic car house.',
    shows: ['Three cars you can turn, light and repaint', 'Camera moves to every angle', 'A reservation flow'],
  },
  {
    id: 'kestrel', name: 'Kestrel Motorworks', kind: 'Service and performance', accent: '#f2b329', href: '/showcase/kestrel',
    line: 'A workshop site where the machinery comes apart in front of you.',
    shows: ['A wheel and brake assembly that opens as you scroll', 'A running engine with a rev control', 'A booking flow'],
  },
  {
    id: 'halden', name: 'Halden Studio', kind: 'Architecture', accent: '#b8774e', href: '/showcase/halden',
    line: 'A calm, editorial site for an invented architecture studio.',
    shows: ['A house model you can orbit and open floor by floor', 'Sunlight and shadow through the day', 'A project enquiry flow'],
  },
]
export const demoById = (id: string) => DEMOS.find((d) => d.id === id)!
