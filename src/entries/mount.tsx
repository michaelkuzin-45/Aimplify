import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/base.css'
import '@/styles/home.css'
import '@/styles/pages.css'

/** Common bootstrap for every page entry. */
export function mount(node: ReactNode) {
  createRoot(document.getElementById('root')!).render(<StrictMode>{node}</StrictMode>)
}
