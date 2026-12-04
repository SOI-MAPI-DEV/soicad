// SOICAD — backoffice configuration persistence.
// For the POC these settings live in localStorage; the backend (Cloud SQL)
// will own them later. The shape is stable so the swap is drop-in.

import type { ToolGroup } from '../components/Toolbar/tools'

// ── Menu / toolbar config ─────────────────────────────────────────────────────

const MENU_KEY = 'soicad.menuConfig'

export function loadMenuConfig(): ToolGroup[] | null {
  try {
    const raw = localStorage.getItem(MENU_KEY)
    return raw ? (JSON.parse(raw) as ToolGroup[]) : null
  } catch {
    return null
  }
}

export function saveMenuConfig(config: ToolGroup[]): void {
  try {
    localStorage.setItem(MENU_KEY, JSON.stringify(config))
  } catch {
    // Non-fatal: config just won't persist in this browser.
  }
}

export function resetMenuConfig(): void {
  try {
    localStorage.removeItem(MENU_KEY)
  } catch {
    /* ignore */
  }
}

// ── AI model config ───────────────────────────────────────────────────────────

export type AiModelId =
  | 'claude-sonnet-5-5'
  | 'claude-haiku-5-5'
  | 'claude-opus-5-5'
  | 'claude-fable-5-2'

export interface AiModelOption {
  id: AiModelId
  label: string
  note: string
}

export const AI_MODELS: AiModelOption[] = [
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', note: 'איכות גבוהה — ברירת מחדל' },
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5', note: 'מהיר וזול' },
  { id: 'claude-opus-5-5', label: 'Opus 5.5', note: 'המתקדם ביותר' },
  { id: 'claude-fable-5-2', label: 'Fable 5.2', note: 'קליל' },
]

// Default is Sonnet 5.5 per the product decision.
export const DEFAULT_AI_MODEL: AiModelId = 'claude-sonnet-5-5'

const AI_KEY = 'soicad.aiModel'

export function loadAiModel(): AiModelId {
  try {
    const raw = localStorage.getItem(AI_KEY)
    if (raw && AI_MODELS.some((m) => m.id === raw)) return raw as AiModelId
  } catch {
    /* ignore */
  }
  return DEFAULT_AI_MODEL
}

export function saveAiModel(id: AiModelId): void {
  try {
    localStorage.setItem(AI_KEY, id)
  } catch {
    /* ignore */
  }
}
