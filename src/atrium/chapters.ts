/** The rooms in the order they are visited. Kept apart from the camera route so that pages without 3D stay light. */
export const CHAPTERS = ['arrival', 'atrium', 'gallery', 'martian', 'nova', 'systems', 'games', 'websites', 'packages', 'start'] as const
export type ChapterId = (typeof CHAPTERS)[number]
export const END = CHAPTERS.length - 1
export const at = (id: ChapterId) => CHAPTERS.indexOf(id)
