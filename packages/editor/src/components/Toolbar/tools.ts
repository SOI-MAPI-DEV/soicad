// SOICAD — tool definitions and the default toolbar layout.
// The Menu Editor in the backoffice edits a copy of this layout (stored in the
// backend as `menu_config`); this file is the built-in default and the registry
// of what each tool does.

import type { ToolId } from '../../store/drawing'

export interface ToolDef {
  id: ToolId
  label: string // Hebrew
  icon: string // single glyph / emoji placeholder (backoffice can override)
  shortcut?: string
}

export interface ToolGroup {
  id: string
  label: string // Hebrew
  tools: ToolDef[]
}

/** Default toolbar groups. The Menu Editor can reorder, hide, and extend these. */
export const DEFAULT_TOOLBAR: ToolGroup[] = [
  {
    id: 'nav',
    label: 'ניווט',
    tools: [
      { id: 'select', label: 'בחירה', icon: '⭦', shortcut: 'S' },
      { id: 'pan', label: 'הזזת תצוגה', icon: '✋', shortcut: 'P' },
    ],
  },
  {
    id: 'draw',
    label: 'ציור',
    tools: [
      { id: 'line', label: 'קו', icon: '╱', shortcut: 'L' },
      { id: 'polyline', label: 'פוליליין', icon: '⬡', shortcut: 'PL' },
      { id: 'circle', label: 'עיגול', icon: '◯', shortcut: 'C' },
      { id: 'arc', label: 'קשת', icon: '◜', shortcut: 'A' },
      { id: 'rectangle', label: 'מלבן', icon: '▭', shortcut: 'R' },
      { id: 'text', label: 'טקסט', icon: 'א', shortcut: 'T' },
      { id: 'block', label: 'בלוק', icon: '⊞', shortcut: 'B' },
    ],
  },
  {
    id: 'modify',
    label: 'שינוי',
    tools: [
      { id: 'trim', label: 'קיצוץ', icon: '✂', shortcut: 'TR' },
      { id: 'extend', label: 'הארכה', icon: '⇥', shortcut: 'EX' },
      { id: 'offset', label: 'הרחקה', icon: '⇉', shortcut: 'O' },
      { id: 'fillet', label: 'עיגול פינה', icon: '◝', shortcut: 'F' },
      { id: 'move', label: 'הזזה', icon: '✥', shortcut: 'M' },
      { id: 'copy', label: 'העתקה', icon: '⧉', shortcut: 'CO' },
      { id: 'rotate', label: 'סיבוב', icon: '↻', shortcut: 'RO' },
      { id: 'mirror', label: 'שיקוף', icon: '◪', shortcut: 'MI' },
      { id: 'scale', label: 'קנה מידה', icon: '⤢', shortcut: 'SC' },
    ],
  },
  {
    id: 'measure',
    label: 'מדידה',
    tools: [
      { id: 'distance', label: 'מרחק', icon: '📏', shortcut: 'DI' },
      { id: 'area', label: 'שטח', icon: '▦', shortcut: 'AA' },
      { id: 'angle', label: 'זווית', icon: '∠', shortcut: 'AN' },
    ],
  },
  {
    id: 'cadastre',
    label: 'קדסטר',
    tools: [
      { id: 'add-point', label: 'נקודת גבול', icon: '⬟', shortcut: 'BP' },
      { id: 'add-frontage', label: 'חזית', icon: '▬', shortcut: 'FR' },
    ],
  },
]

/** Flat lookup of all tools by id (includes any the default layout omits). */
export const TOOL_REGISTRY: Record<ToolId, ToolDef> = Object.fromEntries(
  DEFAULT_TOOLBAR.flatMap((g) => g.tools).map((t) => [t.id, t]),
) as Record<ToolId, ToolDef>
