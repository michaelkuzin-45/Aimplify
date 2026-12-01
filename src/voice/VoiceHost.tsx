/** Present on every page: opens the conversation when asked, downloading the voice library only then. */
import { Component, Suspense, lazy, useEffect, type ReactNode } from 'react'
import { agentInAddress, closeConversation, speakWith, useOpenAgent } from './store'

const Console = lazy(() => import('./Console'))

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="talk-failed" role="alert">
        <p>The conversation could not load. Check your connection and reload the page.</p>
        <button type="button" className="btn" onClick={() => { this.setState({ failed: false }); closeConversation() }}>Close</button>
      </div>
    )
  }
}

export function VoiceHost() {
  const agent = useOpenAgent()
  useEffect(() => {
    const read = () => {
      const wanted = agentInAddress()
      if (wanted) speakWith(wanted)
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const close = () => {
    // so that the same address can open it again
    if (agentInAddress()) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    closeConversation()
  }
  if (!agent) return null
  return (
    <Boundary>
      <Suspense fallback={<div className="talk-loading" role="status">Opening the conversation</div>}>
        <Console agentKey={agent} onClose={close} />
      </Suspense>
    </Boundary>
  )
}
