// SOICAD — blocks library.
// Browses the 568 cadastral blocks (20 categories from the national spec),
// with category filter and name search. For the POC the catalog is a static
// manifest; block previews/SVG and insertion come later.

import { useMemo, useState } from 'react'
import { BLOCK_CATEGORIES, type BlockCatalogEntry } from './blocksCatalog'

export function BlocksLibrary() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('all')

  const all: BlockCatalogEntry[] = useMemo(
    () =>
      BLOCK_CATEGORIES.flatMap((c) =>
        c.blocks.map((name) => ({ name, category: c.id, categoryLabel: c.label })),
      ),
    [],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return all.filter(
      (b) =>
        (category === 'all' || b.category === category) &&
        (q === '' || b.name.toLowerCase().includes(q)),
    )
  }, [all, query, category])

  return (
    <div className="admin-section">
      <h2>ספריית בלוקים</h2>
      <p className="panel-hint">
        {all.length} בלוקים ב-{BLOCK_CATEGORIES.length} קטגוריות לפי המפרט הלאומי.
      </p>

      <div className="blocks-controls">
        <input
          placeholder="חיפוש בלוק…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          dir="rtl"
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">כל הקטגוריות</option>
          {BLOCK_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <span className="blocks-count">{filtered.length} תוצאות</span>
      </div>

      <div className="blocks-grid">
        {filtered.map((b) => (
          <div className="block-card" key={`${b.category}/${b.name}`}>
            <div className="block-preview">⊞</div>
            <div className="block-name" title={b.name}>
              {b.name}
            </div>
            <div className="block-cat">{b.categoryLabel}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
