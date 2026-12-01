/**
 * The two live assistants. Each has its own agent; their identities are never mixed. Agent IDs are public identifiers
 * (the browser needs them to start a conversation), not secrets.
 */
export type AgentKey = 'martian' | 'receptionist'

export interface Agent {
  key: AgentKey
  agentId: string
  name: string
  /** How the assistant is referred to mid-sentence. */
  called: string
  role: string
  intro: string
  /** Two colours for the visualisation: the near and the far. */
  accent: string
  deep: string
  /** The button that opens the conversation. */
  cta: string
  ask: string[]
  /** How a voice call is carried first; the other way is tried if that one fails. */
  voiceOver: 'webrtc' | 'websocket'
}

export const AGENTS: Record<AgentKey, Agent> = {
  martian: {
    key: 'martian',
    agentId: 'agent_1201kq8qbbh1ftbbrw31fxs4n0f2',
    name: 'Martian',
    called: 'Martian',
    role: 'AimPlify’s AI receptionist character',
    intro: 'Speak to Martian the way a customer would speak to your front desk.',
    accent: '#a98fff',
    deep: '#3f6bff',
    cta: 'Speak with Martian',
    ask: ['What can you help a business with?', 'Can you book an appointment?'],
    voiceOver: 'webrtc',
  },
  receptionist: {
    key: 'receptionist',
    agentId: 'agent_2801kp120w8rf7684y222sf86mx5',
    name: 'AimPlify Receptionist',
    called: 'the receptionist',
    role: 'A business receptionist demonstration',
    intro: 'See how an AI-powered receptionist can answer questions, communicate with customers and assist with inquiries.',
    accent: '#e8c98f',
    deep: '#b9814a',
    cta: 'Speak with the receptionist',
    ask: ['What services do you offer?', 'I would like to ask about a website.'],
    // on December 1, 2026 the service ended this agent's WebRTC calls a second after they began; web socket calls held
    voiceOver: 'websocket',
  },
}

/**
 * The consent both agents ask for before a conversation (as set on the voice service). It is shown word for word before
 * the first conversation of a visit.
 */
export const TERMS = [
  'By selecting “Agree”, and each time I interact with this AI agent, I consent to the recording, storage, and sharing of my communications with third-party service providers, and as described in the Privacy Policy.',
  'If you do not wish to have your conversations recorded, please refrain from using this service.',
]
