// SOICAD — Canvas view component.
// Owns the <canvas>, drives rendering, and handles all pointer interaction:
// pan/zoom, selection + drag-move, object snapping, and the multi-click drawing
// and measuring tools. Tool state lives in a ToolInteraction instance; results
// are committed to the store (which records them on the undo stack).

import { useEffect, useRef, useCallback, useState } from 'react'
import { useDrawingStore, resolveAllEntities } from '../../store/drawing'
import { renderDrawing } from './renderer'
import { renderOverlay } from './overlay'
import { zoomAt, panByPixels, screenToWorld } from './viewport'
import { hitTest } from './hitTest'
import { findSnap, type SnapResult } from './snap'
import { ToolInteraction, isPointTool, type Preview } from './interactions'

export function CanvasView() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const panState = useRef<{ x: number; y: number } | null>(null)
  const dragMove = useRef<{ startWorld: { x: number; y: number }; last: { x: number; y: number } } | null>(null)
  const interaction = useRef<ToolInteraction | null>(null)

  // Transient UI state that must trigger a redraw.
  const [preview, setPreview] = useState<Preview | null>(null)
  const [snap, setSnap] = useState<SnapResult | null>(null)

  const drawing = useDrawingStore((s) => s.drawing)
  const cadastral = useDrawingStore((s) => s.cadastral)
  const viewport = useDrawingStore((s) => s.viewport)
  const layerVisibility = useDrawingStore((s) => s.layerVisibility)
  const selectedHandles = useDrawingStore((s) => s.selectedHandles)
  const editedEntities = useDrawingStore((s) => s.editedEntities)
  const activeTool = useDrawingStore((s) => s.activeTool)
  const activeLayer = useDrawingStore((s) => s.activeLayer)
  const setViewport = useDrawingStore((s) => s.setViewport)
  const selectEntity = useDrawingStore((s) => s.selectEntity)
  const clearSelection = useDrawingStore((s) => s.clearSelection)
  const fitToBounds = useDrawingStore((s) => s.fitToBounds)
  const addEntity = useDrawingStore((s) => s.addEntity)
  const moveSelected = useDrawingStore((s) => s.moveSelected)

  const size = () => ({
    width: containerRef.current?.clientWidth ?? 0,
    height: containerRef.current?.clientHeight ?? 0,
  })

  // (Re)create the interaction when the tool or active layer changes.
  useEffect(() => {
    if (isPointTool(activeTool)) {
      interaction.current = new ToolInteraction(activeTool, activeLayer)
    } else {
      interaction.current = null
    }
    setPreview(null)
    setSnap(null)
  }, [activeTool, activeLayer])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const dpr = window.devicePixelRatio || 1
    const width = container.clientWidth
    const height = container.clientHeight
    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr
      canvas.height = height * dpr
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const sz = { width, height }
    renderDrawing(ctx, drawing, cadastral, {
      viewport,
      size: sz,
      layerVisibility,
      selectedHandles,
      editedEntities,
      dpr,
    })
    // Live preview + snap marker on top.
    renderOverlay(ctx, { viewport, size: sz, preview, snap })
  }, [drawing, cadastral, viewport, layerVisibility, selectedHandles, editedEntities, preview, snap])

  useEffect(() => {
    draw()
  }, [draw])

  useEffect(() => {
    const container = containerRef.current
    if (drawing && container) fitToBounds(container.clientWidth, container.clientHeight)
  }, [drawing, fitToBounds])

  useEffect(() => {
    const ro = new ResizeObserver(() => draw())
    if (containerRef.current) ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [draw])

  // Escape cancels an in-progress drawing; Enter finishes a variable-length tool.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!interaction.current) return
      if (e.key === 'Escape') {
        interaction.current.reset()
        setPreview(null)
      } else if (e.key === 'Enter') {
        commitFinish()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function worldFromEvent(e: { clientX: number; clientY: number }) {
    const rect = containerRef.current!.getBoundingClientRect()
    return screenToWorld({ x: e.clientX - rect.left, y: e.clientY - rect.top }, viewport, size())
  }

  function currentSnap(world: { x: number; y: number }): SnapResult {
    const entities = resolveAllEntities(useDrawingStore.getState())
    const tolWorld = 10 / viewport.scale
    return findSnap(entities, world, tolWorld)
  }

  function commitFinish() {
    const res = interaction.current?.finish()
    setPreview(null)
    if (res?.kind === 'entity') addEntity(res.entity)
    if (res?.kind === 'measure') pushMeasure(res.text)
  }

  function pushMeasure(text: string) {
    // Surface measurement via a transient banner in the store-less way: console +
    // a window event the Toolbar/status can show. For the POC, use a simple alert-free
    // toast through a custom event.
    window.dispatchEvent(new CustomEvent('soicad:measure', { detail: text }))
  }

  const onWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault()
      const rect = containerRef.current!.getBoundingClientRect()
      const anchor = { x: e.clientX - rect.left, y: e.clientY - rect.top }
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15
      setViewport(zoomAt(viewport, size(), anchor, factor))
    },
    [viewport, setViewport],
  )

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      const container = containerRef.current
      if (!container) return

      // Pan: middle button or pan tool.
      if (e.button === 1 || activeTool === 'pan') {
        panState.current = { x: e.clientX, y: e.clientY }
        container.setPointerCapture(e.pointerId)
        return
      }

      const world = worldFromEvent(e)

      // Point tools: snap, then register a click.
      if (interaction.current) {
        const s = currentSnap(world)
        const pt = s.kind !== 'none' ? s.point : world
        const res = interaction.current.click(pt)
        if (res.kind === 'entity') addEntity(res.entity)
        else if (res.kind === 'measure') pushMeasure(res.text)
        setPreview(interaction.current.getPreview())
        return
      }

      // Select tool: hit test. If hitting an already-selected entity, begin a move.
      if (activeTool === 'select' && drawing) {
        const hit = hitTest(
          { ...drawing, entities: resolveAllEntities(useDrawingStore.getState()) },
          world,
          8 / viewport.scale,
        )
        if (hit) {
          if (!selectedHandles.has(hit.handle)) selectEntity(hit.handle, e.shiftKey)
          // Start a drag-move from this world point.
          dragMove.current = { startWorld: world, last: world }
          container.setPointerCapture(e.pointerId)
        } else if (!e.shiftKey) {
          clearSelection()
        }
      }
    },
    [activeTool, drawing, viewport, selectedHandles, selectEntity, clearSelection, addEntity],
  )

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      // Panning.
      if (panState.current) {
        const dx = e.clientX - panState.current.x
        const dy = e.clientY - panState.current.y
        panState.current = { x: e.clientX, y: e.clientY }
        setViewport(panByPixels(viewport, dx, dy))
        return
      }

      const world = worldFromEvent(e)

      // Dragging selected entities (live preview via last-point tracking).
      if (dragMove.current) {
        dragMove.current.last = world
        // Redraw with a temporary offset by updating preview as a move ghost.
        return
      }

      // Point tools: update snap + preview as the cursor moves.
      if (interaction.current) {
        const s = currentSnap(world)
        setSnap(s.kind !== 'none' ? s : null)
        interaction.current.setCursor(s.kind !== 'none' ? s.point : world)
        setPreview(interaction.current.getPreview())
        return
      }

      // Select tool: show snap hint so the user sees snappable points.
      if (activeTool === 'select') {
        const s = currentSnap(world)
        setSnap(s.kind !== 'none' ? s : null)
      }
    },
    [viewport, setViewport, activeTool],
  )

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      containerRef.current?.releasePointerCapture(e.pointerId)
      panState.current = null
      // Finish a drag-move: commit the net translation.
      if (dragMove.current) {
        const dx = dragMove.current.last.x - dragMove.current.startWorld.x
        const dy = dragMove.current.last.y - dragMove.current.startWorld.y
        if (Math.abs(dx) > 1e-9 || Math.abs(dy) > 1e-9) moveSelected(dx, dy)
        dragMove.current = null
      }
    },
    [moveSelected],
  )

  const onDoubleClick = useCallback(() => {
    if (interaction.current) commitFinish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const cursor =
    activeTool === 'pan'
      ? 'grab'
      : activeTool === 'select'
        ? 'default'
        : 'crosshair'

  return (
    <div
      ref={containerRef}
      className="canvas-container"
      style={{ cursor }}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onDoubleClick={onDoubleClick}
    >
      <canvas ref={canvasRef} />
      {!drawing && resolveAllEntities(useDrawingStore.getState()).length === 0 && (
        <div className="canvas-empty">
          <p>גרור קובץ DXF או DWG לכאן כדי לפתוח</p>
        </div>
      )}
    </div>
  )
}
