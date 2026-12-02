"""
National Mapping Specification v2.1 — layer and block definitions.
Extracted from template_LVL_0_2_1.dxf (314 layers) and mifratML24_blocks.zip (568 blocks).
"""

from __future__ import annotations
from typing import Literal

GeometryType = Literal["point", "line", "polygon", "any", "block"]

# ── STANDARD LAYERS ──────────────────────────────────────────────────────────
# Source: template_LVL_0_2_1.dxf — 314 layers
# Format: layer_name -> allowed geometry types

STANDARD_LAYERS: dict[str, list[GeometryType]] = {
    # מדידה וגבהים
    "M1000": ["block"],
    "M1010": ["block"],
    "M1012": ["block"],
    "M1015": ["block"],
    "M1020": ["block"],
    "M1200": ["polygon"],       # תחום מדידה — חייב להיות מוכל ב-M1300
    "M1280": ["block"],         # אחוז ישויות מוגבל
    "M1300": ["polygon"],       # תחום עבודה
    "M1500": ["line", "block"],
    "M1501": ["line", "block"],
    "M1502": ["line", "block"],
    "M1506": ["line", "block"],
    "M1507": ["line", "block"],
    "M1509": ["block"],
    "M1510": ["block"],
    "M1511": ["block"],
    "M1512": ["block"],
    "M1513": ["block"],
    "M1802": ["block"],
    "M1803": ["block"],
    # בינוי
    "M2000": ["polygon", "line"],
    "M2001": ["polygon", "line"],
    "M2005": ["polygon"],
    "M2015": ["polygon"],
    "M2050": ["polygon"],
    "M2200": ["polygon"],
    "M2203": ["polygon"],
    "M2204": ["polygon"],
    "M2205": ["polygon"],
    "M2207": ["polygon"],
    "M2208": ["polygon"],
    "M2211": ["polygon"],
    "M2212": ["polygon"],
    "M2213": ["polygon"],
    "M2214": ["polygon"],
    "M2215": ["polygon"],
    "M2216": ["polygon"],
    "M2217": ["polygon"],
    "M2218": ["polygon"],
    "M2220": ["polygon"],
    "M2221": ["polygon"],
    "M2222": ["polygon"],
    "M2225": ["polygon"],
    "M2226": ["polygon"],
    "M2227": ["polygon"],
    "M2228": ["polygon"],
    "M2229": ["polygon"],
    "M2302": ["block"],
    "M2303": ["block"],
    "M2350": ["polygon"],
    # כבישים ותחבורה
    "M2400": ["line"],
    "M2401": ["line"],
    "M2402": ["line"],
    "M2403": ["line"],
    "M2404": ["line"],
    "M2405": ["line"],
    "M2406": ["line"],
    "M2407": ["line"],
    "M2408": ["line"],
    "M2409": ["line"],
    "M2410": ["line"],
    "M2412": ["line"],
    "M2413": ["line"],
    "M2414": ["line"],
    "M2415": ["line"],
    "M2416": ["line"],
    "M2417": ["line"],
    "M2418": ["line"],
    "M2419": ["line"],
    "M2420": ["line"],
    "M2424": ["block"],
    "M2425": ["block"],
    "M2426": ["block"],
    "M2427": ["block"],
    "M2428": ["block"],
    "M2429": ["block"],
    "M2431": ["block"],
    "M2432": ["block"],
    "M2433": ["block"],
    "M2435": ["line"],
    "M2438": ["line"],
    "M2442": ["block"],
    "M2450": ["polygon"],
    "M2519": ["line"],
    "M2520": ["line"],
    "M2521": ["line"],
    "M2522": ["line"],
    "M2523": ["line"],
    # גדרות
    "M2600": ["line"],
    "M2601": ["line"],
    "M2602": ["line"],
    "M2603": ["line"],
    "M2604": ["line"],
    "M2605": ["line"],
    "M2606": ["line"],
    "M2607": ["line"],
    "M2608": ["line"],
    "M2609": ["line"],
    "M2611": ["line"],
    "M2612": ["line"],
    "M2651": ["block"],
    # עצים
    "M2800": ["block"],
    "M2801": ["block"],
    "M2802": ["block"],
    "M2803": ["block"],
    "M2804": ["block"],
    "M2805": ["block"],
    "M2809": ["polygon"],
    "M2810": ["block"],
    "M2811": ["block"],
    "M2812": ["block"],
    "M2817": ["polygon"],
    "M2820": ["block"],
    "M2830": ["polygon"],
    "M2840": ["polygon"],
    "M2850": ["polygon"],
    # הידרולוגיה
    "M3000": ["line", "polygon"],
    "M3001": ["line"],
    "M3002": ["line"],
    "M3003": ["block"],
    # קדסטר C1xxx
    "C1602": ["line"],
    "C1603": ["line"],
    "C1609": ["line"],
    "C1610": ["line"],
    "C1611": ["line"],
    "C1615": ["line"],
    "C1616": ["line"],
    "C1617": ["line"],
    "C1650": ["block"],
    "C1651": ["block"],
    "C1652": ["block"],
    "C1656": ["block"],
    "C1660": ["block"],
    "C1661": ["block"],
    "C1662": ["block"],
    "C1666": ["block"],
    "C1670": ["block"],
    "C1671": ["block"],
    "C1672": ["block"],
    "C1680": ["block"],
    "C1690": ["block"],
    "C1691": ["block"],
    "C1692": ["block"],
    # כותרת ומסגרת
    "MAP_GEODETIC": ["block"],
    "MAP_TABLE": ["block"],
    "MAP_TITLE": ["block"],
    "Mcellno": ["block"],
    "TABLE": ["any"],
    "TABLE_MAIN": ["any"],
    "TABLE_MAIN_TEXT": ["any"],
    "TABLE_TEXT": ["any"],
    "declaration": ["block"],   # FORM_5 או FORM_7 — אחד בלבד!
    "rozeta": ["block"],
    "lidem": ["line"],
    "lidem2": ["line"],
    "likb": ["line"],
    "liplan": ["line"],
    "pcell": ["block"],
    # שכבות מיוחדות (לא להשתמש ישירות)
    "0": [],        # חייבת להיות ריקה
    "Defpoints": [],
}

# ── MANDATORY LAYERS ─────────────────────────────────────────────────────────
# שכבות שחייבות להיות קיימות ולא ריקות
MANDATORY_LAYERS = ["M1200", "M1300", "declaration"]

# ── SINGLETON LAYERS ─────────────────────────────────────────────────────────
# שכבות שחייב להיות בהן ישות אחת בדיוק
SINGLETON_LAYERS = {
    "declaration": ["FORM_5", "FORM_7"],   # אחד מהשניים, לא שניהם
    "M1300": None,                          # פוליגון אחד
}

# ── BLOCKS REQUIRING CONTAINMENT ─────────────────────────────────────────────
# block X חייב להיות בתוך פוליגון בשכבה Y
BLOCK_CONTAINMENT = {
    "FORM_5": "M1300",
    "FORM_7": "M1300",
}

# ── POLYGON CONTAINMENT ──────────────────────────────────────────────────────
# פוליגוני שכבה A חייבים להיות מוכלים בפוליגוני שכבה B
POLYGON_CONTAINMENT = {
    "M1200": "M1300",
}

# ── MANDATORY BLOCK ATTRIBUTES ───────────────────────────────────────────────
# שדות חובה לכל block (ATTRIBs)
MANDATORY_ATTRIBUTES: dict[str, list[str]] = {
    "FORM_5": ["DATE_MEASURE", "DATE_FINISH", "SURVEYOR_ID", "LICENSE_NUM"],
    "FORM_7": ["DATE_MEASURE", "DATE_FINISH", "SURVEYOR_ID", "LICENSE_NUM"],
    "MAP_TITLE": ["TITLE", "SCALE", "DATE"],
    "MAP_GEODETIC": ["COORD_SYSTEM", "EPOCH"],
}

# ── LAYER GROUPS (for display) ────────────────────────────────────────────────
LAYER_GROUPS = {
    "קדסטר": [l for l in STANDARD_LAYERS if l.startswith("C")],
    "מדידה": [l for l in STANDARD_LAYERS if l.startswith("M1")],
    "בינוי": [l for l in STANDARD_LAYERS if l.startswith("M2")],
    "תשתיות": [l for l in STANDARD_LAYERS if l.startswith(("M3", "M4", "M5", "M6"))],
    "כותרת": ["MAP_TITLE", "MAP_TABLE", "MAP_GEODETIC", "declaration", "rozeta", "Mcellno"],
}


def is_standard_layer(layer_name: str) -> bool:
    """בדוק אם שם השכבה תקני לפי מפרט מיפוי לאומי v2.1."""
    return layer_name in STANDARD_LAYERS


def get_allowed_geometry(layer_name: str) -> list[GeometryType]:
    """קבל סוגי גיאומטריה מותרים לשכבה."""
    return STANDARD_LAYERS.get(layer_name, [])
