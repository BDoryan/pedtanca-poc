export const ZOOM_STEP = 0.05
export const ZOOM_MIN = 0.3
export const ZOOM_MAX = 2

export function clampZoom(value: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(value * 100) / 100))
}
