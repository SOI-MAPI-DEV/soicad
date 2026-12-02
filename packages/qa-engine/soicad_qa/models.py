"""Data models for QA reports and errors."""

from __future__ import annotations
from enum import Enum
from dataclasses import dataclass, field
from typing import Optional


class Severity(str, Enum):
    ERROR = "error"      # חייב לתקן לפני הגשה
    WARNING = "warning"  # מומלץ לתקן
    INFO = "info"        # מידע בלבד


class CheckCategory(str, Enum):
    SPEC = "spec"           # בדיקות מפרט
    CONTENT = "content"     # בדיקות תוכן
    TOPOLOGY = "topology"   # בדיקות טופולוגיות


@dataclass
class QAError:
    """שגיאת QA בודדת — תואמת מבנה דוח מפ"י."""

    check_name: str          # שם הבדיקה (עברית — כמו בדוח מפ"י)
    message: str             # הודעת שגיאה
    explanation: str         # הסבר מורחב ואופן טיפול
    category: CheckCategory
    severity: Severity

    # מיקום הישות
    layer: Optional[str] = None
    block_name: Optional[str] = None
    handle: Optional[str] = None      # לאיתור ב-AutoCAD/SOICAD
    entity_type: Optional[str] = None

    # מידע נוסף
    expected_geometry: Optional[str] = None
    actual_geometry: Optional[str] = None
    field_name: Optional[str] = None
    field_value: Optional[str] = None


@dataclass
class QAReport:
    """דוח QA מלא לקובץ DXF/DWG."""

    source_file: str
    dxf_version: str = ""
    errors: list[QAError] = field(default_factory=list)
    warnings: list[QAError] = field(default_factory=list)
    infos: list[QAError] = field(default_factory=list)

    # סטטיסטיקות
    total_entities: int = 0
    total_layers: int = 0
    checked_at: str = ""

    @property
    def has_errors(self) -> bool:
        return len(self.errors) > 0

    @property
    def is_valid(self) -> bool:
        return not self.has_errors

    @property
    def all_issues(self) -> list[QAError]:
        return self.errors + self.warnings + self.infos

    def summary(self) -> str:
        status = "✅ תקין" if self.is_valid else f"❌ {len(self.errors)} שגיאות"
        return (
            f"{status} | "
            f"{len(self.warnings)} אזהרות | "
            f"{self.total_entities} ישויות | "
            f"{self.total_layers} שכבות"
        )
