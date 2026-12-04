// SOICAD — viewport transforms.
// Converts between world coordinates (ITM meters) and screen pixels.
// World Y points up (survey/geodetic); screen Y points down — so Y is flipped.

import type { Viewport } from '../../store/drawing'
import type { Point2D } from '../../engine/types'

export interface ScreenSize {
  width: number
  height: number
}

/** World → screen pixel. */
export function worldToScreen(p: Point2D, vp: Viewport, size: ScreenSize): Point2D {
  return {
    x: (p.x - vp.offsetX) * vp.scale + size.width / 2,
    y: size.height / 2 - (p.y - vp.offsetY) * vp.scale, // flip Y
  }
}

/** Screen pixel → world. */
export function screenToWorld(p: Point2D, vp: Viewport, size: ScreenSize): Point2D {
  return {
    x: (p.x - size.width / 2) / vp.scale + vp.offsetX,
    y: (size.height / 2 - p.y) / vp.scale + vp.offsetY, // flip Y
  }
}

/** Zoom toward a screen anchor (e.g. the mouse cursor) keeping it fixed. */
export function zoomAt(
  vp: Viewport,
  size: ScreenSize,
  screenAnchor: Point2D,
  factor: number,
): Viewport {
  const worldAnchor = screenToWorld(screenAnchor, vp, size)
  const scale = clampScale(vp.scale * factor)
  // After rescaling, shift offset so the anchor stays under the cursor.
  const vpAfter: Viewport = { ...vp, scale }
  const screenAfter = worldToScreen(worldAnchor, vpAfter, size)
  const dx = (screenAfter.x - screenAnchor.x) / scale
  const dy = (screenAfter.y - screenAnchor.y) / scale
  return { offsetX: vp.offsetX + dx, offsetY: vp.offsetY - dy, scale }
}

export function clampScale(scale: number): number {
  return Math.min(Math.max(scale, 1e-6), 1e6)
}

/** Pan by a pixel delta (e.g. from a drag). */
export function panByPixels(vp: Viewport, dxPx: number, dyPx: number): Viewport {
  return {
    ...vp,
    offsetX: vp.offsetX - dxPx / vp.scale,
    offsetY: vp.offsetY + dyPx / vp.scale, // flip Y
  }
}
