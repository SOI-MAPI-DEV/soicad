// SOICAD — core data types.
// Two layers of model:
//   1. Raw DXF entities (geometry parsed from a drawing).
//   2. Cadastral hierarchy (Block → Parcel → Points/Frontages) per the חני"ת spec.

// ─────────────────────────────────────────────────────────────────────────────
// Geometry primitives
// ─────────────────────────────────────────────────────────────────────────────

/** A 2D point in drawing coordinates (ITM — Israel Transverse Mercator). */
export interface Point2D {
  x: number
  y: number
}

/** A 3D point; z is optional and defaults to 0 for 2D drawings. */
export interface Point3D extends Point2D {
  z?: number
}

// ─────────────────────────────────────────────────────────────────────────────
// DXF entities (what the parser returns)
// ─────────────────────────────────────────────────────────────────────────────

export type EntityType =
  | 'LINE'
  | 'CIRCLE'
  | 'ARC'
  | 'LWPOLYLINE'
  | 'POLYLINE'
  | 'TEXT'
  | 'MTEXT'
  | 'INSERT'
  | 'POINT'
  | 'SOLID'
  | 'HATCH'
  | 'ELLIPSE'
  | 'SPLINE'

export interface LineData {
  start: Point3D
  end: Point3D
}
export interface CircleData {
  center: Point3D
  radius: number
}
export interface ArcData {
  center: Point3D
  radius: number
  startAngle: number // degrees
  endAngle: number // degrees
}
export interface PolylineData {
  points: Point3D[]
  closed: boolean
  /** Per-vertex bulge values for arc segments (LWPOLYLINE), aligned with points. */
  bulges?: number[]
}
export interface TextData {
  text: string
  insert: Point3D
  height: number
  rotation: number // degrees
  /** Font/style name as referenced in the DXF; mapped to a web font at render time. */
  style?: string
}
export interface InsertData {
  name: string // block name
  insert: Point3D
  xScale: number
  yScale: number
  rotation: number // degrees
}
export interface PointData {
  location: Point3D
}
export interface EllipseData {
  center: Point3D
  majorAxis: Point3D
  ratio: number
  startParam: number
  endParam: number
}
export interface SplineData {
  controlPoints: Point3D[]
  degree: number
  closed: boolean
}

export type EntityData =
  | LineData
  | CircleData
  | ArcData
  | PolylineData
  | TextData
  | InsertData
  | PointData
  | EllipseData
  | SplineData
  | Record<string, unknown>

/** A single parsed DXF entity. */
export interface Entity {
  /** DXF handle — stable id used to map errors and selections back to geometry. */
  handle: string
  type: EntityType
  layer: string
  /** ACI color index; 256 = BYLAYER. */
  color?: number
  data: EntityData
}

/** A DXF layer definition. */
export interface Layer {
  name: string
  /** ACI color index. */
  color: number
  visible: boolean
  locked: boolean
  frozen: boolean
}

/** A block definition (reusable symbol) with its own entity list. */
export interface BlockDef {
  name: string
  basePoint: Point3D
  entities: Entity[]
}

/** The full parsed drawing returned by the WASM parser. */
export interface DrawingData {
  layers: Layer[]
  entities: Entity[]
  blocks: Record<string, BlockDef>
  /** Bounding box of all geometry, used to fit the view on load. */
  bounds: { minX: number; minY: number; maxX: number; maxY: number } | null
  /** Source format the drawing came from. */
  sourceFormat: 'dxf' | 'dwg'
  dxfVersion?: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Cadastral hierarchy (חני"ת spec) — the heart of the editor
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Status of a cadastral object within a survey job.
 * A single map mixes existing geometry, newly surveyed geometry, and
 * geometry being cancelled — each must be tracked and styled distinctly.
 */
export type CadastralStatus = 'new' | 'existing' | 'cancelled'

/** Hebrew labels for status, used throughout the UI. */
export const STATUS_LABELS: Record<CadastralStatus, string> = {
  new: 'חדש',
  existing: 'קיים',
  cancelled: 'מתבטל',
}

/** Accuracy class of a measured point per the regulations (כיתת דיוק). */
export type AccuracyClass = 'A' | 'B' | 'C' | 'D'

export const ACCURACY_LABELS: Record<AccuracyClass, string> = {
  A: 'כיתה א',
  B: 'כיתה ב',
  C: 'כיתה ג',
  D: 'כיתה ד',
}

/** How a boundary point was measured. */
export type MeasurementMethod = 'gps' | 'total_station' | 'photogrammetry' | 'digitized'

export const METHOD_LABELS: Record<MeasurementMethod, string> = {
  gps: 'GPS',
  total_station: 'תחנה טוטלית',
  photogrammetry: 'פוטוגרמטריה',
  digitized: 'דיגיטציה',
}

/** Type of a frontage (boundary line) — who/what is on the other side. */
export type BoundaryType = 'street' | 'neighbor' | 'public' | 'other'

export const BOUNDARY_LABELS: Record<BoundaryType, string> = {
  street: 'רחוב',
  neighbor: 'שכן',
  public: 'ציבורי',
  other: 'אחר',
}

/** A boundary point (נקודת גבול). */
export interface BoundaryPoint {
  id: string // e.g. "P001"
  status: CadastralStatus
  coordinates: Point2D // ITM
  accuracy: AccuracyClass
  method: MeasurementMethod
  /** Handle of the drawing entity this point renders as, if any. */
  entityHandle?: string
}

/** A frontage / boundary line (חזית) connecting two boundary points. */
export interface Frontage {
  id: string // e.g. "F001"
  status: CadastralStatus
  fromPointId: string
  toPointId: string
  boundaryType: BoundaryType
  /** Computed length in meters (derived from the two points). */
  length?: number
  /** Computed bearing (azimuth) in degrees. */
  bearing?: number
  entityHandle?: string
}

/** A parcel (חלקה). */
export interface Parcel {
  id: string // parcel number as a string, e.g. "12"
  status: CadastralStatus
  pointIds: string[]
  frontageIds: string[]
}

/** A block / גוש — top of the cadastral hierarchy. */
export interface CadastralBlock {
  id: string // block number, e.g. "6719"
  status: CadastralStatus
  parcels: Parcel[]
}

/** The cadastral model layered on top of (or alongside) a drawing. */
export interface CadastralModel {
  blocks: CadastralBlock[]
  points: Record<string, BoundaryPoint> // keyed by point id
  frontages: Record<string, Frontage> // keyed by frontage id
}

export function emptyCadastralModel(): CadastralModel {
  return { blocks: [], points: {}, frontages: {} }
}
