/**
 * Which conversation is open, for the whole page, and how loud it is for anything that wants to move with it. Kept free
 * of the voice library, which is only downloaded once a visitor asks to talk.
 */
import { useSyncExternalStore } from 'react'
import type { AgentKey } from './agents'

let current: AgentKey | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())

export const speakWith = (agent: AgentKey) => {
  current = agent
  tell()
}
export const closeConversation = () => {
  current = null
  voice.level = 0
  voice.speaking = false
  tell()
}
export const useOpenAgent = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
    () => null,
  )

/** Read every frame by the 3D scene: the assistant's loudness now, 0..1, and whether it is talking. */
export const voice = { level: 0, speaking: false }

/** An address such as `/ai-receptionist.html#speak-martian` opens that conversation (never the microphone). */
export const agentInAddress = (): AgentKey | null => {
  const m = /^#speak-(martian|receptionist)$/.exec(window.location.hash)
  return m ? (m[1] as AgentKey) : null
}
