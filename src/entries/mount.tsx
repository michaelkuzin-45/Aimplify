import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { VoiceHost } from '@/voice/VoiceHost'
import '@/styles/base.css'
import '@/styles/home.css'
import '@/styles/pages.css'
import '@/styles/projects.css'

/** Common bootstrap for every page entry. */
export function mount(node: ReactNode) {
  createRoot(document.getElementById('root')!).render(<StrictMode>{node}<VoiceHost /></StrictMode>)
}
