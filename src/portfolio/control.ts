/** What the page asks of the 3D stage, and what the stage keeps for itself, shared without redrawing React. */
import type { ProjectId } from '@/content/projects'
import type { View } from './route'

export interface Control {
  place: 'roof' | ProjectId
  /** Where on the rooftop walk the visitor wants to be, as a (fractional) stop number. */
  stop: number
  /** Set true to be at `stop` at once, without travelling. */
  jump: boolean
  /** The opening journey, or a room's entrance, is playing. */
  arriving: boolean
  /** Counts up to play the current arrival again from its beginning. */
  replay: number
  /** The door being gone through, or -1. */
  going: number
  /** The door being looked at (pointer, finger or menu), or -1. */
  lookingAt: number
  view: View
  /** Written by the camera: which door is open and how far, and how far the glass doors have slid. */
  opening: number
  open: number
  glass: number
  /** 0 clear, 1 dark: the passage between places. */
  dark: number
  /** The place being shown has loaded; until then the camera waits in the dark. */
  ready: boolean
}

export const newControl = (place: Control['place']): Control => ({ place, stop: 0, jump: false, arriving: true, replay: 0, going: -1, lookingAt: -1, view: 'rest', opening: -1, open: 0, glass: 0, dark: 1, ready: false })
