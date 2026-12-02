"""
soicad-qa — QA engine for Israel National Mapping Specification v2.1

Validates DXF/DWG files against:
- 314 standard layers (National Mapping Spec v2.1)
- 568 standard blocks (cadastral, topographic, infrastructure)
- Topology rules (polygon containment, self-intersection, etc.)
- Mandatory fields (FORM_5, FORM_7, declaration layer)
"""

from .engine import QAEngine
from .models import QAReport, QAError, Severity

__all__ = ["QAEngine", "QAReport", "QAError", "Severity"]
__version__ = "0.1.0"
