"""Tests for QA Engine — National Mapping Spec v2.1."""

import pytest
import ezdxf
from pathlib import Path

from soicad_qa import QAEngine, QAReport
from soicad_qa.models import CheckCategory, Severity


def make_dxf(version: str = "R2010") -> ezdxf.document.Drawing:
    return ezdxf.new(version)


def save_tmp(doc: ezdxf.document.Drawing, tmp_path: Path) -> Path:
    p = tmp_path / "test.dxf"
    doc.saveas(str(p))
    return p


# ── Layer name checks ─────────────────────────────────────────────────────────

def test_valid_layer_passes(tmp_path: Path) -> None:
    doc = make_dxf()
    doc.layers.add("M1300")
    p = save_tmp(doc, tmp_path)
    report = QAEngine().check(p)
    layer_errors = [e for e in report.errors if "שם השכבה" in e.message]
    assert not layer_errors


def test_invalid_layer_raises_error(tmp_path: Path) -> None:
    doc = make_dxf()
    doc.layers.add("MY_CUSTOM_LAYER")
    p = save_tmp(doc, tmp_path)
    report = QAEngine().check(p)
    assert any("MY_CUSTOM_LAYER" in (e.layer or "") for e in report.errors)


# ── Layer zero ────────────────────────────────────────────────────────────────

def test_layer_zero_empty_passes(tmp_path: Path) -> None:
    doc = make_dxf()
    p = save_tmp(doc, tmp_path)
    report = QAEngine().check(p)
    zero_errors = [e for e in report.errors if e.layer == "0"]
    assert not zero_errors


def test_layer_zero_with_entity_fails(tmp_path: Path) -> None:
    doc = make_dxf()
    msp = doc.modelspace()
    msp.add_line((0, 0), (1, 1), dxfattribs={"layer": "0"})
    p = save_tmp(doc, tmp_path)
    report = QAEngine().check(p)
    assert any(e.layer == "0" for e in report.errors)


# ── Mandatory layers ──────────────────────────────────────────────────────────

def test_missing_mandatory_layer_fails(tmp_path: Path) -> None:
    doc = make_dxf()
    # no M1200, M1300, declaration
    p = save_tmp(doc, tmp_path)
    report = QAEngine().check(p)
    mandatory_errors = [e for e in report.errors if e.category == CheckCategory.CONTENT]
    assert len(mandatory_errors) > 0


def test_m1300_present_passes(tmp_path: Path) -> None:
    doc = make_dxf()
    msp = doc.modelspace()
    # Add a closed polygon to M1300
    doc.layers.add("M1300")
    doc.layers.add("M1200")
    doc.layers.add("declaration")
    pts = [(0, 0), (100, 0), (100, 100), (0, 100)]
    pl = msp.add_lwpolyline(pts, dxfattribs={"layer": "M1300"})
    pl.closed = True
    # Add smaller polygon to M1200 inside M1300
    pl2 = msp.add_lwpolyline(
        [(10, 10), (50, 10), (50, 50), (10, 50)],
        dxfattribs={"layer": "M1200"}
    )
    pl2.closed = True
    p = save_tmp(doc, tmp_path)
    report = QAEngine().check(p)
    # Should have no M1300 mandatory error
    m1300_errors = [e for e in report.errors if e.layer == "M1300"]
    assert not m1300_errors


# ── Polygon validity ──────────────────────────────────────────────────────────

def test_degenerate_polygon_fails(tmp_path: Path) -> None:
    doc = make_dxf()
    msp = doc.modelspace()
    doc.layers.add("M1300")
    # Only 2 points — degenerate
    pl = msp.add_lwpolyline([(0, 0), (1, 1)], dxfattribs={"layer": "M1300"})
    pl.closed = True
    p = save_tmp(doc, tmp_path)
    report = QAEngine().check(p)
    topo_errors = [e for e in report.errors if e.category == CheckCategory.TOPOLOGY]
    assert len(topo_errors) > 0


# ── Report summary ────────────────────────────────────────────────────────────

def test_report_summary_format(tmp_path: Path) -> None:
    doc = make_dxf()
    p = save_tmp(doc, tmp_path)
    report = QAEngine().check(p)
    s = report.summary()
    assert "ישויות" in s
    assert "שכבות" in s
