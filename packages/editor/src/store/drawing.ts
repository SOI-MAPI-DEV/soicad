// SOICAD — global editor store (Zustand).
// Holds the parsed drawing, the cadastral hierarchy, viewport, selection,
// active tool, and layer visibility. Components subscribe to slices of this.

import { create } from 'zustand'
import type {
  DrawingData,
  Entity,
  Layer,
  CadastralModel,
  CadastralBlock,
  Parcel,
  BoundaryPoint,
  Frontage,
  CadastralStatus,
  Point2D,
} from '../engine/types'
import { emptyCadastralModel } from '../engine/types'
import type { Command, EditedMap } from './editing'
import { addEntityCmd, removeEntityCmd, moveEntitiesCmd } from './editing'

export type ToolId =
  // navigation / selection
  | 'select'
  | 'pan'
  // draw
  | 'line'
  | 'polyline'
  | 'circle'
  | 'arc'
  | 'rectangle'
  | 'text'
  | 'block'
  // modify
  | 'trim'
  | 'extend'
  | 'offset'
  | 'fillet'
  | 'move'
  | 'copy'
  | 'rotate'
  | 'mirror'
  | 'scale'
  // measure
  | 'distance'
  | 'area'
  | 'angle'
  // cadastral
  | 'add-point'
  | 'add-frontage'

export interface Viewport {
  /** World coordinate at the center of the screen. */
  offsetX: number
  offsetY: number
  /** Pixels per world unit. */
  scale: number
}

interface DrawingState {
  // ── drawing ──────────────────────────────────────────────────────────────
  drawing: DrawingData | null
  fileName: string | null
  loading: boolean
  loadMessage: string
  loadError: string | null

  // ── cadastral hierarchy ─────────────────────────────────────────────────
  cadastral: CadastralModel

  // ── view & interaction ──────────────────────────────────────────────────
  viewport: Viewport
  activeTool: ToolId
  selectedHandles: Set<string>
  /** Currently selected cadastral object, if any. */
  selectedCadastral:
    | { kind: 'block'; id: string }
    | { kind: 'parcel'; blockId: string; id: string }
    | { kind: 'point'; id: string }
    | { kind: 'frontage'; id: string }
    | null

  // ── layers ───────────────────────────────────────────────────────────────
  layerVisibility: Record<string, boolean>
  /** Layer new geometry is created on. */
  activeLayer: string

  // ── editing (user-created/modified entities + undo/redo) ──────────────────
  editedEntities: EditedMap
  undoStack: Command[]
  redoStack: Command[]

  // ── actions ───────────────────────────────────────────────────────────────
  setLoading: (loading: boolean, message?: string) => void
  setLoadError: (err: string | null) => void
  setDrawing: (drawing: DrawingData, fileName: string) => void
  setViewport: (vp: Partial<Viewport>) => void
  fitToBounds: (width: number, height: number) => void
  setActiveTool: (tool: ToolId) => void
  selectEntity: (handle: string, additive?: boolean) => void
  clearSelection: () => void
  toggleLayer: (name: string) => void
  setLayerVisibility: (name: string, visible: boolean) => void
  setActiveLayer: (name: string) => void

  // editing actions
  runCommand: (cmd: Command) => void
  addEntity: (entity: Entity) => void
  deleteSelected: () => void
  moveSelected: (dx: number, dy: number) => void
  undo: () => void
  redo: () => void

  // cadastral actions
  addBlock: (id: string, status: CadastralStatus) => void
  addParcel: (blockId: string, parcelId: string, status: CadastralStatus) => void
  addPoint: (point: BoundaryPoint, parcelRef?: { blockId: string; parcelId: string }) => void
  addFrontage: (frontage: Frontage, parcelRef?: { blockId: string; parcelId: string }) => void
  updatePointStatus: (pointId: string, status: CadastralStatus) => void
  selectCadastral: (sel: DrawingState['selectedCadastral']) => void
}

export const useDrawingStore = create<DrawingState>((set, get) => ({
  drawing: null,
  fileName: null,
  loading: false,
  loadMessage: '',
  loadError: null,

  cadastral: emptyCadastralModel(),

  viewport: { offsetX: 0, offsetY: 0, scale: 1 },
  activeTool: 'select',
  selectedHandles: new Set(),
  selectedCadastral: null,

  layerVisibility: {},
  activeLayer: '0',

  editedEntities: {},
  undoStack: [],
  redoStack: [],

  setLoading: (loading, message = '') => set({ loading, loadMessage: message }),
  setLoadError: (loadError) => set({ loadError, loading: false }),

  setDrawing: (drawing, fileName) => {
    // Seed layer visibility from the drawing's own flags.
    const layerVisibility: Record<string, boolean> = {}
    for (const l of drawing.layers) layerVisibility[l.name] = l.visible
    set({
      drawing,
      fileName,
      loading: false,
      loadError: null,
      layerVisibility,
      selectedHandles: new Set(),
      // Fresh file → clear any prior edits and undo history.
      editedEntities: {},
      undoStack: [],
      redoStack: [],
      activeLayer: drawing.layers[0]?.name ?? '0',
    })
  },

  setViewport: (vp) => set((s) => ({ viewport: { ...s.viewport, ...vp } })),

  fitToBounds: (width, height) => {
    const { drawing } = get()
    if (!drawing?.bounds) return
    const { minX, minY, maxX, maxY } = drawing.bounds
    const w = Math.max(maxX - minX, 1e-6)
    const h = Math.max(maxY - minY, 1e-6)
    const padding = 0.9
    const scale = Math.min((width / w) * padding, (height / h) * padding)
    set({
      viewport: {
        offsetX: (minX + maxX) / 2,
        offsetY: (minY + maxY) / 2,
        scale,
      },
    })
  },

  setActiveTool: (activeTool) => set({ activeTool }),

  selectEntity: (handle, additive = false) =>
    set((s) => {
      const next = new Set(additive ? s.selectedHandles : [])
      if (next.has(handle)) next.delete(handle)
      else next.add(handle)
      return { selectedHandles: next }
    }),

  clearSelection: () => set({ selectedHandles: new Set(), selectedCadastral: null }),

  toggleLayer: (name) =>
    set((s) => ({
      layerVisibility: { ...s.layerVisibility, [name]: !s.layerVisibility[name] },
    })),

  setLayerVisibility: (name, visible) =>
    set((s) => ({ layerVisibility: { ...s.layerVisibility, [name]: visible } })),

  setActiveLayer: (name) => set({ activeLayer: name }),

  // ── editing ──────────────────────────────────────────────────────────────
  runCommand: (cmd) =>
    set((s) => ({
      editedEntities: cmd.apply(s.editedEntities),
      // A new command invalidates the redo branch.
      undoStack: [...s.undoStack, cmd],
      redoStack: [],
    })),

  addEntity: (entity) => get().runCommand(addEntityCmd(entity)),

  deleteSelected: () => {
    const s = get()
    const entities = s.selectedHandles.size ? resolveEntities(s, [...s.selectedHandles]) : []
    if (!entities.length) return
    // One command per deletion keeps undo granular but intuitive; batch here.
    const cmds = entities.map((e) => removeEntityCmd(e))
    set((st) => {
      let map = st.editedEntities
      for (const c of cmds) map = c.apply(map)
      return {
        editedEntities: map,
        undoStack: [...st.undoStack, batch(cmds, `מחיקת ${entities.length} ישויות`)],
        redoStack: [],
        selectedHandles: new Set(),
      }
    })
  },

  moveSelected: (dx, dy) => {
    const s = get()
    const entities = s.selectedHandles.size ? resolveEntities(s, [...s.selectedHandles]) : []
    if (!entities.length) return
    get().runCommand(moveEntitiesCmd(entities, dx, dy))
  },

  undo: () =>
    set((s) => {
      const cmd = s.undoStack[s.undoStack.length - 1]
      if (!cmd) return s
      const inverse = cmd.invert()
      return {
        editedEntities: inverse.apply(s.editedEntities),
        undoStack: s.undoStack.slice(0, -1),
        redoStack: [...s.redoStack, cmd],
      }
    }),

  redo: () =>
    set((s) => {
      const cmd = s.redoStack[s.redoStack.length - 1]
      if (!cmd) return s
      return {
        editedEntities: cmd.apply(s.editedEntities),
        undoStack: [...s.undoStack, cmd],
        redoStack: s.redoStack.slice(0, -1),
      }
    }),

  // ── cadastral ──────────────────────────────────────────────────────────────
  addBlock: (id, status) =>
    set((s) => {
      if (s.cadastral.blocks.some((b) => b.id === id)) return s
      const block: CadastralBlock = { id, status, parcels: [] }
      return { cadastral: { ...s.cadastral, blocks: [...s.cadastral.blocks, block] } }
    }),

  addParcel: (blockId, parcelId, status) =>
    set((s) => {
      const blocks = s.cadastral.blocks.map((b) => {
        if (b.id !== blockId) return b
        if (b.parcels.some((p) => p.id === parcelId)) return b
        const parcel: Parcel = { id: parcelId, status, pointIds: [], frontageIds: [] }
        return { ...b, parcels: [...b.parcels, parcel] }
      })
      return { cadastral: { ...s.cadastral, blocks } }
    }),

  addPoint: (point, parcelRef) =>
    set((s) => {
      const points = { ...s.cadastral.points, [point.id]: point }
      let blocks = s.cadastral.blocks
      if (parcelRef) {
        blocks = blocks.map((b) =>
          b.id !== parcelRef.blockId
            ? b
            : {
                ...b,
                parcels: b.parcels.map((p) =>
                  p.id !== parcelRef.parcelId
                    ? p
                    : { ...p, pointIds: [...p.pointIds, point.id] },
                ),
              },
        )
      }
      return { cadastral: { ...s.cadastral, points, blocks } }
    }),

  addFrontage: (frontage, parcelRef) =>
    set((s) => {
      // Compute length & bearing from the two endpoints if available.
      const from = s.cadastral.points[frontage.fromPointId]
      const to = s.cadastral.points[frontage.toPointId]
      const enriched = { ...frontage }
      if (from && to) {
        enriched.length = distance(from.coordinates, to.coordinates)
        enriched.bearing = bearing(from.coordinates, to.coordinates)
      }
      const frontages = { ...s.cadastral.frontages, [frontage.id]: enriched }
      let blocks = s.cadastral.blocks
      if (parcelRef) {
        blocks = blocks.map((b) =>
          b.id !== parcelRef.blockId
            ? b
            : {
                ...b,
                parcels: b.parcels.map((p) =>
                  p.id !== parcelRef.parcelId
                    ? p
                    : { ...p, frontageIds: [...p.frontageIds, frontage.id] },
                ),
              },
        )
      }
      return { cadastral: { ...s.cadastral, frontages, blocks } }
    }),

  updatePointStatus: (pointId, status) =>
    set((s) => {
      const existing = s.cadastral.points[pointId]
      if (!existing) return s
      return {
        cadastral: {
          ...s.cadastral,
          points: { ...s.cadastral.points, [pointId]: { ...existing, status } },
        },
      }
    }),

  selectCadastral: (selectedCadastral) => set({ selectedCadastral }),
}))

// ── edit resolution helpers ───────────────────────────────────────────────────

/** Combine original DXF entities with edits: edited/new override by handle,
 *  tombstones (null) remove, and purely-new entities are appended. */
export function resolveAllEntities(s: DrawingState): Entity[] {
  const base = s.drawing?.entities ?? []
  const out: Entity[] = []
  const seen = new Set<string>()
  for (const e of base) {
    const edited = s.editedEntities[e.handle]
    if (edited === null) continue // deleted
    out.push(edited ?? e)
    seen.add(e.handle)
  }
  // New entities (handles not present in the base drawing).
  for (const [handle, ent] of Object.entries(s.editedEntities)) {
    if (ent && !seen.has(handle)) out.push(ent)
  }
  return out
}

/** Resolve a list of handles to their current (possibly edited) entities. */
export function resolveEntities(s: DrawingState, handles: string[]): Entity[] {
  const all = resolveAllEntities(s)
  const byHandle = new Map(all.map((e) => [e.handle, e]))
  return handles.map((h) => byHandle.get(h)).filter((e): e is Entity => !!e)
}

/** Fold several commands into one undo step. */
function batch(cmds: Command[], label: string): Command {
  return {
    label,
    apply: (map) => cmds.reduce((m, c) => c.apply(m), map),
    invert: () => batch([...cmds].reverse().map((c) => c.invert()), label),
  }
}

// ── geometry helpers (also reused by Properties panel display) ────────────────

export function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** Azimuth from a to b in degrees, clockwise from north (survey convention). */
export function bearing(a: Point2D, b: Point2D): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  let deg = (Math.atan2(dx, dy) * 180) / Math.PI // note: dx,dy swapped for north-based azimuth
  if (deg < 0) deg += 360
  return deg
}

// Selectors for convenience.
export const selectVisibleEntities = (s: DrawingState): Entity[] =>
  resolveAllEntities(s).filter((e) => s.layerVisibility[e.layer] !== false)

export const selectLayers = (s: DrawingState): Layer[] => s.drawing?.layers ?? []
