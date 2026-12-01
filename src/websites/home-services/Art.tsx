/** Original illustrations for the Home Services demo: drawn here, not photographs. */
import type { ReactNode } from 'react'

export function HeroArt() {
  return (
    <svg viewBox="0 0 640 460" role="img" aria-label="Illustration of a house with an outdoor air conditioner and a service van" className="hs-art">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#cfe6f7" /><stop offset="1" stopColor="#f4f9fd" /></linearGradient>
        <linearGradient id="roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#27415f" /><stop offset="1" stopColor="#1a2f48" /></linearGradient>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e6edf4" /></linearGradient>
      </defs>
      <rect width="640" height="460" rx="28" fill="url(#sky)" />
      <circle cx="540" cy="86" r="46" fill="#ffd9a8" opacity="0.8" />
      <path d="M0 360 C120 330 260 350 380 340 S560 330 640 350 V460 H0Z" fill="#cfe5cf" />
      <path d="M0 396 C140 376 300 392 640 380 V460 H0Z" fill="#b9d8b9" />
      <g>
        <path d="M110 200 L300 92 L490 200Z" fill="url(#roof)" />
        <rect x="130" y="198" width="340" height="164" fill="url(#wall)" />
        <rect x="334" y="140" width="40" height="64" fill="#27415f" />
        <rect x="170" y="236" width="74" height="86" rx="4" fill="#9cc7e6" stroke="#27415f" strokeWidth="5" />
        <path d="M207 236 V322 M170 279 H244" stroke="#27415f" strokeWidth="4" />
        <rect x="262" y="256" width="62" height="106" rx="4" fill="#f26a1b" />
        <circle cx="312" cy="312" r="4" fill="#fff" />
        <rect x="350" y="236" width="90" height="86" rx="4" fill="#9cc7e6" stroke="#27415f" strokeWidth="5" />
        <path d="M395 236 V322 M350 279 H440" stroke="#27415f" strokeWidth="4" />
      </g>
      <g transform="translate(470 292)">
        <rect width="104" height="74" rx="8" fill="#dfe7ee" stroke="#8aa0b6" strokeWidth="3" />
        <circle cx="52" cy="37" r="26" fill="#f6fafd" stroke="#8aa0b6" strokeWidth="3" />
        <g stroke="#8aa0b6" strokeWidth="3"><path d="M52 14 V60 M29 37 H75 M36 21 L68 53 M68 21 L36 53" /></g>
        <circle cx="52" cy="37" r="5" fill="#27415f" />
        <path d="M18 74 v10 M86 74 v10" stroke="#8aa0b6" strokeWidth="6" />
      </g>
      <g transform="translate(34 318)">
        <rect width="120" height="56" rx="8" fill="#fff" stroke="#27415f" strokeWidth="4" />
        <path d="M120 14 h26 l18 24 v18 h-44z" fill="#fff" stroke="#27415f" strokeWidth="4" />
        <rect x="132" y="22" width="20" height="16" fill="#9cc7e6" />
        <rect x="0" y="26" width="120" height="10" fill="#f26a1b" />
        <circle cx="30" cy="58" r="12" fill="#27415f" /><circle cx="30" cy="58" r="5" fill="#dfe7ee" />
        <circle cx="136" cy="58" r="12" fill="#27415f" /><circle cx="136" cy="58" r="5" fill="#dfe7ee" />
      </g>
      <g fill="none" stroke="#7fb4de" strokeWidth="3" strokeLinecap="round" opacity="0.9"><path d="M584 288 q18 -12 0 -26 q-18 -14 0 -28" /><path d="M602 296 q18 -12 0 -26 q-18 -14 0 -28" /></g>
    </svg>
  )
}

const ICONS: Record<string, ReactNode> = {
  'ac-repair': <g><rect x="6" y="12" width="36" height="18" rx="4" /><path d="M12 36 q4 6 0 10 M24 36 q4 6 0 10 M36 36 q4 6 0 10" /><path d="M13 21 h14" /></g>,
  'heating-repair': <path d="M24 5 C28 14 38 18 36 30 a12 12 0 0 1 -24 0 C12 22 18 20 20 12 C22 16 24 12 24 5Z" />,
  installation: <g><path d="M8 40 V20 L24 8 L40 20 V40Z" /><path d="M19 40 V28 h10 V40" /></g>,
  maintenance: <g><circle cx="24" cy="24" r="8" /><path d="M24 4 v6 M24 38 v6 M4 24 h6 M38 24 h6 M10 10 l4 4 M34 34 l4 4 M38 10 l-4 4 M14 34 l-4 4" /></g>,
  'air-quality': <g><path d="M6 18 h24 a5 5 0 1 0 -5 -5" /><path d="M6 26 h32 a5 5 0 1 1 -5 5" /><path d="M6 34 h14" /></g>,
}
export function Icon({ id }: { id: string }) {
  return <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[id]}</svg>
}
