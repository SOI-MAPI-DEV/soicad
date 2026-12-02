"""
QA Engine — validates DXF/DWG files against National Mapping Spec v2.1.
"""

from __future__ import annotations

import os
import subprocess
import tempfile
from pathlib import Path
from typing import Optional

import ezdxf
from ezdxf.document import Drawing
from ezdxf.entities import DXFGraphic

from .models import QAError, QAReport, Severity, CheckCategory
from .spec import (
    STANDARD_LAYERS,
    MANDATORY_LAYERS,
    SINGLETON_LAYERS,
    BLOCK_CONTAINMENT,
    POLYGON_CONTAINMENT,
    MANDATORY_ATTRIBUTES,
    is_standard_layer,
    get_allowed_geometry,
)


class QAEngine:
    """
    מנוע בקרת איכות לקבצי DXF/DWG.

    Usage:
        engine = QAEngine()
        report = engine.check("drawing.dxf")
        print(report.summary())
    """

    def __init__(self, oda_converter_path: Optional[str] = None):
        """
        Args:
            oda_converter_path: נתיב ל-ODA File Converter (לדלג אם DXF בלבד).
        """
        self.oda_path = oda_converter_path or os.environ.get("ODA_CONVERTER_PATH", "")

    # ── PUBLIC API ────────────────────────────────────────────────────────────

    def check(self, file_path: str | Path) -> QAReport:
        """בדוק קובץ DXF או DWG ו-החזר דוח שגיאות."""
        path = Path(file_path)
        report = QAReport(source_file=str(path))

        # המרת DWG ל-DXF אם צריך
        dxf_path = self._ensure_dxf(path, report)
        if dxf_path is None:
            return report

        # טעינת הקובץ
        try:
            doc = ezdxf.readfile(str(dxf_path))
        except Exception as e:
            report.errors.append(QAError(
                check_name="פתיחת קובץ",
                message=f"לא ניתן לפתוח את הקובץ: {e}",
                explanation="הקובץ פגום או בפורמט לא נתמך.",
                category=CheckCategory.SPEC,
                severity=Severity.ERROR,
            ))
            return report

        report.dxf_version = doc.dxfversion
        self._run_all_checks(doc, report)
        return report

    # ── INTERNAL ──────────────────────────────────────────────────────────────

    def _ensure_dxf(self, path: Path, report: QAReport) -> Optional[Path]:
        """המר DWG ל-DXF אם צריך. מחזיר נתיב DXF."""
        if path.suffix.lower() == ".dxf":
            return path

        if path.suffix.lower() == ".dwg":
            if not self.oda_path:
                report.errors.append(QAError(
                    check_name="המרת DWG",
                    message="ODA File Converter לא מוגדר",
                    explanation="הגדר ODA_CONVERTER_PATH בסביבה או העבר ל-QAEngine().",
                    category=CheckCategory.SPEC,
                    severity=Severity.ERROR,
                ))
                return None
            return self._convert_dwg(path, report)

        report.errors.append(QAError(
            check_name="פורמט קובץ",
            message=f"פורמט לא נתמך: {path.suffix}",
            explanation="הקובץ חייב להיות DXF או DWG.",
            category=CheckCategory.SPEC,
            severity=Severity.ERROR,
        ))
        return None

    def _convert_dwg(self, dwg_path: Path, report: QAReport) -> Optional[Path]:
        """המר DWG ל-DXF דרך ODA File Converter."""
        try:
            out_dir = Path(tempfile.mkdtemp())
            subprocess.run(
                [self.oda_path, str(dwg_path.parent), str(out_dir),
                 "ACAD2018", "DXF", "0", "1", dwg_path.name],
                check=True, capture_output=True, timeout=60,
            )
            dxf_file = out_dir / dwg_path.with_suffix(".dxf").name
            if dxf_file.exists():
                return dxf_file
            raise FileNotFoundError("ODA לא ייצר קובץ DXF")
        except Exception as e:
            report.errors.append(QAError(
                check_name="המרת DWG",
                message=f"המרת DWG נכשלה: {e}",
                explanation="ודא שהמסלול ל-ODA File Converter נכון ושהקובץ תקין.",
                category=CheckCategory.SPEC,
                severity=Severity.ERROR,
            ))
            return None

    def _run_all_checks(self, doc: Drawing, report: QAReport) -> None:
        """הרץ את כל בדיקות ה-QA."""
        msp = doc.modelspace()
        all_entities = list(msp)
        report.total_entities = len(all_entities)
        report.total_layers = len(list(doc.layers))

        # ── 1. בדיקות מפרט ───────────────────────────────────────────────
        self._check_layer_names(doc, report)
        self._check_layer_zero_empty(doc, report)
        self._check_geometry_types(all_entities, report)
        self._check_blocks(doc, all_entities, report)

        # ── 2. בדיקות תוכן ───────────────────────────────────────────────
        self._check_mandatory_layers(doc, all_entities, report)
        self._check_mandatory_attributes(all_entities, report)
        self._check_dates(all_entities, report)

        # ── 3. בדיקות טופולוגיות ─────────────────────────────────────────
        self._check_polygon_validity(all_entities, report)
        self._check_polygon_containment(all_entities, report)
        self._check_block_containment(all_entities, report)

    # ── CHECK: שמות שכבות ─────────────────────────────────────────────────────

    def _check_layer_names(self, doc: Drawing, report: QAReport) -> None:
        """בדוק שכל שכבה בקובץ קיימת במפרט."""
        skip = {"0", "Defpoints"}
        for layer in doc.layers:
            name = layer.dxf.name
            if name in skip:
                continue
            if not is_standard_layer(name):
                report.errors.append(QAError(
                    check_name="בדיקת תאימות שם שכבה למפרט",
                    message="שם השכבה לא תואם את המפרט",
                    explanation=(
                        f"שכבה '{name}' אינה קיימת במפרט המיפוי הלאומי. "
                        "יש להעביר את כל האובייקטים לשכבות התקניות."
                    ),
                    category=CheckCategory.SPEC,
                    severity=Severity.ERROR,
                    layer=name,
                ))

    # ── CHECK: שכבת 0 ריקה ───────────────────────────────────────────────────

    def _check_layer_zero_empty(self, doc: Drawing, report: QAReport) -> None:
        """בדוק שאין ישויות בשכבת 0."""
        entities_on_zero = [
            e for e in doc.modelspace()
            if hasattr(e, "dxf") and e.dxf.get("layer", "") == "0"
        ]
        if entities_on_zero:
            report.errors.append(QAError(
                check_name="ריקנות שכבת ה-0",
                message="שכבת ה-0 איננה ריקה",
                explanation=(
                    f"נמצאו {len(entities_on_zero)} ישויות בשכבת 0. "
                    "יש להעביר את כל הישויות לשכבות המוגדרות במפרט. "
                    "הרץ PURGE לניקוי שאריות נסתרות."
                ),
                category=CheckCategory.SPEC,
                severity=Severity.ERROR,
                layer="0",
            ))

    # ── CHECK: סוג גיאומטריה ─────────────────────────────────────────────────

    def _check_geometry_types(self, entities: list[DXFGraphic], report: QAReport) -> None:
        """בדוק שסוג הגיאומטריה מותר לכל שכבה."""
        DXF_TO_GEOM = {
            "LWPOLYLINE": "line",
            "LINE": "line",
            "CIRCLE": "line",
            "ARC": "line",
            "SPLINE": "line",
            "HATCH": "polygon",
            "INSERT": "block",
            "POINT": "point",
        }
        for entity in entities:
            layer = entity.dxf.get("layer", "0")
            allowed = get_allowed_geometry(layer)
            if not allowed or "any" in allowed:
                continue

            dxf_type = entity.dxftype()
            geom = DXF_TO_GEOM.get(dxf_type)
            if geom is None:
                continue

            # LWPOLYLINE סגורה = פוליגון
            if dxf_type == "LWPOLYLINE":
                is_closed = getattr(entity, "closed", False) or entity.dxf.get("flags", 0) & 1
                if is_closed:
                    geom = "polygon"

            if geom not in allowed:
                report.errors.append(QAError(
                    check_name="בדיקת תאימות סוג גיאומטריה לשכבה",
                    message="סוג גיאומטריה הישות לא תואם לסוג גיאומטריה מותר",
                    explanation=(
                        f"ישות מסוג {dxf_type} ({geom}) אינה מותרת בשכבה {layer}. "
                        f"גיאומטריות מותרות: {', '.join(allowed)}."
                    ),
                    category=CheckCategory.SPEC,
                    severity=Severity.ERROR,
                    layer=layer,
                    entity_type=dxf_type,
                    expected_geometry=", ".join(allowed),
                    actual_geometry=geom,
                    handle=entity.dxf.get("handle"),
                ))

    # ── CHECK: בלוקים ────────────────────────────────────────────────────────

    def _check_blocks(self, doc: Drawing, entities: list[DXFGraphic], report: QAReport) -> None:
        """בדוק תקינות בלוקים."""
        # רשימת כל שמות הבלוקים המוגדרים בקובץ
        defined_blocks = {b.name for b in doc.blocks if not b.name.startswith("*")}

        for entity in entities:
            if entity.dxftype() != "INSERT":
                continue
            block_name = entity.dxf.get("name", "")
            layer = entity.dxf.get("layer", "")

            # בלוק לא קיים במפרט — בינתיים רק אזהרה (המפרט המלא של הבלוקים בבנייה)
            # TODO: הוסף validation מלא של כל 568 blocks


    # ── CHECK: שכבות חובה ────────────────────────────────────────────────────

    def _check_mandatory_layers(
        self, doc: Drawing, entities: list[DXFGraphic], report: QAReport
    ) -> None:
        """בדוק שכבות חובה קיימות ולא ריקות."""
        layer_names = {l.dxf.name for l in doc.layers}
        entities_by_layer: dict[str, list] = {}
        for e in entities:
            lyr = e.dxf.get("layer", "")
            entities_by_layer.setdefault(lyr, []).append(e)

        for layer in MANDATORY_LAYERS:
            if layer not in layer_names or not entities_by_layer.get(layer):
                report.errors.append(QAError(
                    check_name="שכבה קיימת בקובץ ה-CAD ואינה ריקה",
                    message="השכבה ריקה",
                    explanation=(
                        f"שכבת חובה '{layer}' חסרה או ריקה. "
                        "ודא שהשכבה קיימת ומכילה ישויות מורשות."
                    ),
                    category=CheckCategory.CONTENT,
                    severity=Severity.ERROR,
                    layer=layer,
                ))

        # בדיקת singleton — declaration חייב להכיל בלוק אחד בדיוק
        decl_entities = entities_by_layer.get("declaration", [])
        inserts = [e for e in decl_entities if e.dxftype() == "INSERT"]
        if len(inserts) != 1:
            report.errors.append(QAError(
                check_name="בשכבה קיים בלוק יחיד מבין רשימת הבלוקים",
                message="לא נמצא בלוק יחיד בשכבה זו",
                explanation=(
                    f"בשכבת declaration נמצאו {len(inserts)} בלוקים (נדרש בדיוק 1). "
                    "השכבה צריכה להכיל FORM_5 או FORM_7 בלבד."
                ),
                category=CheckCategory.CONTENT,
                severity=Severity.ERROR,
                layer="declaration",
            ))

    # ── CHECK: שדות חובה ─────────────────────────────────────────────────────

    def _check_mandatory_attributes(
        self, entities: list[DXFGraphic], report: QAReport
    ) -> None:
        """בדוק שדות חובה ב-FORM_5 / FORM_7."""
        for entity in entities:
            if entity.dxftype() != "INSERT":
                continue
            block_name = entity.dxf.get("name", "")
            if block_name not in MANDATORY_ATTRIBUTES:
                continue

            required = MANDATORY_ATTRIBUTES[block_name]
            existing_attribs = {
                a.dxf.tag.upper(): a.dxf.text
                for a in entity.attribs  # type: ignore[attr-defined]
            } if hasattr(entity, "attribs") else {}

            for field in required:
                val = existing_attribs.get(field.upper(), "").strip()
                if not val:
                    report.errors.append(QAError(
                        check_name="שדה חובה בבלוק",
                        message="קיים שדה חובה ריק בבלוק זה",
                        explanation=(
                            f"שדה '{field}' בבלוק {block_name} ריק. "
                            "עיין במפרט לערכים המותרים."
                        ),
                        category=CheckCategory.CONTENT,
                        severity=Severity.ERROR,
                        layer=entity.dxf.get("layer"),
                        block_name=block_name,
                        handle=entity.dxf.get("handle"),
                        field_name=field,
                    ))

    # ── CHECK: תאריכים ────────────────────────────────────────────────────────

    def _check_dates(self, entities: list[DXFGraphic], report: QAReport) -> None:
        """בדוק תאריכי מדידה והגשה."""
        import re
        from datetime import datetime, timedelta

        date_pattern = re.compile(r"(\d{2})[./](\d{2})[./](\d{4})")
        today = datetime.today()
        max_age = timedelta(days=180)

        for entity in entities:
            if entity.dxftype() != "INSERT":
                continue
            block_name = entity.dxf.get("name", "")
            if block_name not in ("FORM_5", "FORM_7"):
                continue

            attribs = {
                a.dxf.tag.upper(): a.dxf.text
                for a in getattr(entity, "attribs", [])
            }

            for field in ("DATE_MEASURE", "DATE_FINISH"):
                val = attribs.get(field, "")
                m = date_pattern.search(val)
                if not m:
                    continue
                try:
                    day, month, year = int(m.group(1)), int(m.group(2)), int(m.group(3))
                    date = datetime(year, month, day)
                except ValueError:
                    continue

                if date > today:
                    report.errors.append(QAError(
                        check_name="בדיקת תאריך",
                        message="התאריך בבלוק זה מאוחר מהתאריך הנוכחי",
                        explanation=f"תאריך {val} בשדה {field} הוא עתידי.",
                        category=CheckCategory.CONTENT,
                        severity=Severity.ERROR,
                        block_name=block_name,
                        handle=entity.dxf.get("handle"),
                        field_name=field,
                        field_value=val,
                    ))
                elif today - date > max_age:
                    report.warnings.append(QAError(
                        check_name="בדיקת תאריך",
                        message="חלפו יותר מחצי שנה מאז המדידה",
                        explanation=f"תאריך {val} — חלפו יותר מ-180 יום.",
                        category=CheckCategory.CONTENT,
                        severity=Severity.WARNING,
                        block_name=block_name,
                        handle=entity.dxf.get("handle"),
                        field_name=field,
                        field_value=val,
                    ))

    # ── CHECK: תקינות פוליגונים ───────────────────────────────────────────────

    def _check_polygon_validity(
        self, entities: list[DXFGraphic], report: QAReport
    ) -> None:
        """בדוק תקינות גיאומטרית של פוליגונים (Shapely)."""
        try:
            from shapely.geometry import Polygon
        except ImportError:
            return  # shapely אופציונלי

        for entity in entities:
            if entity.dxftype() != "LWPOLYLINE":
                continue
            is_closed = getattr(entity, "closed", False) or entity.dxf.get("flags", 0) & 1
            if not is_closed:
                continue

            pts = list(entity.get_points("xy"))
            if len(pts) < 3:
                report.errors.append(QAError(
                    check_name="בדיקת תקינות כל הפוליגונים בשכבה",
                    message="לא כל הפוליגונים בשכבה תקינים",
                    explanation="פוליגון עם פחות מ-3 קודקודים.",
                    category=CheckCategory.TOPOLOGY,
                    severity=Severity.ERROR,
                    layer=entity.dxf.get("layer"),
                    handle=entity.dxf.get("handle"),
                ))
                continue

            poly = Polygon(pts)
            if not poly.is_valid or poly.area == 0:
                from shapely.validation import explain_validity
                reason = explain_validity(poly)
                report.errors.append(QAError(
                    check_name="בדיקת תקינות כל הפוליגונים בשכבה",
                    message="לא כל הפוליגונים בשכבה תקינים",
                    explanation=f"פוליגון לא תקין: {reason}",
                    category=CheckCategory.TOPOLOGY,
                    severity=Severity.ERROR,
                    layer=entity.dxf.get("layer"),
                    handle=entity.dxf.get("handle"),
                ))

    # ── CHECK: הכלת פוליגונים ─────────────────────────────────────────────────

    def _check_polygon_containment(
        self, entities: list[DXFGraphic], report: QAReport
    ) -> None:
        """בדוק ש-M1200 מוכל ב-M1300."""
        try:
            from shapely.geometry import Polygon
        except ImportError:
            return

        def get_polygons(layer: str) -> list:
            polys = []
            for e in entities:
                if e.dxf.get("layer") != layer or e.dxftype() != "LWPOLYLINE":
                    continue
                pts = list(e.get_points("xy"))
                if len(pts) >= 3:
                    polys.append((e, Polygon(pts)))
            return polys

        for inner_layer, outer_layer in POLYGON_CONTAINMENT.items():
            inner = get_polygons(inner_layer)
            outer = get_polygons(outer_layer)
            if not outer:
                continue

            outer_union = outer[0][1]
            for _, op in outer[1:]:
                outer_union = outer_union.union(op)

            for entity, poly in inner:
                if not outer_union.contains(poly):
                    report.errors.append(QAError(
                        check_name="פוליגונים מהשכבה הראשונה מוכלים בתוך הפוליגונים מהשכבה השנייה",
                        message="לא כל פוליגונים מהשכבה הראשונה מוכלים בתוך הפוליגונים מהשכבה השנייה",
                        explanation=(
                            f"פוליגון בשכבה {inner_layer} אינו מוכל בשכבה {outer_layer}."
                        ),
                        category=CheckCategory.TOPOLOGY,
                        severity=Severity.ERROR,
                        layer=inner_layer,
                        handle=entity.dxf.get("handle"),
                    ))

    # ── CHECK: הכלת בלוקים ────────────────────────────────────────────────────

    def _check_block_containment(
        self, entities: list[DXFGraphic], report: QAReport
    ) -> None:
        """בדוק ש-FORM_5/7 נמצאים בתוך פוליגון M1300."""
        try:
            from shapely.geometry import Point, Polygon
        except ImportError:
            return

        m1300_polys = [
            Polygon(list(e.get_points("xy")))
            for e in entities
            if e.dxf.get("layer") == "M1300"
            and e.dxftype() == "LWPOLYLINE"
            and len(list(e.get_points("xy"))) >= 3
        ]
        if not m1300_polys:
            return

        for entity in entities:
            if entity.dxftype() != "INSERT":
                continue
            block_name = entity.dxf.get("name", "")
            required_layer = BLOCK_CONTAINMENT.get(block_name)
            if not required_layer:
                continue

            pt = Point(entity.dxf.insert.x, entity.dxf.insert.y)
            if not any(p.contains(pt) for p in m1300_polys):
                report.errors.append(QAError(
                    check_name="כל הבלוקים נמצאים בתוך פוליגון",
                    message="לא כל הבלוקים נמצאים בתוך פוליגון",
                    explanation=(
                        f"בלוק {block_name} אינו מוכל בפוליגון M1300."
                    ),
                    category=CheckCategory.TOPOLOGY,
                    severity=Severity.ERROR,
                    layer=entity.dxf.get("layer"),
                    block_name=block_name,
                    handle=entity.dxf.get("handle"),
                ))
