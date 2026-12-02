"""CLI for soicad-qa."""

from __future__ import annotations
import json
import sys
from pathlib import Path

import click
from rich.console import Console
from rich.table import Table
from rich.panel import Panel
from rich import box

from . import QAEngine
from .models import Severity

console = Console()


@click.group()
def main() -> None:
    """soicad-qa — מנוע בקרת איכות מפרט מיפוי לאומי v2.1"""


@main.command()
@click.argument("file", type=click.Path(exists=True))
@click.option("--format", "fmt", default="pretty", type=click.Choice(["pretty", "json"]))
@click.option("--output", "-o", default=None, help="שמור דוח לקובץ")
@click.option("--oda", default=None, envvar="ODA_CONVERTER_PATH", help="נתיב ODA File Converter")
def check(file: str, fmt: str, output: str | None, oda: str | None) -> None:
    """בדוק קובץ DXF או DWG."""
    engine = QAEngine(oda_converter_path=oda)

    with console.status(f"[bold blue]בודק {file}..."):
        report = engine.check(file)

    if fmt == "json":
        data = {
            "file": report.source_file,
            "valid": report.is_valid,
            "dxf_version": report.dxf_version,
            "total_entities": report.total_entities,
            "total_layers": report.total_layers,
            "errors": [
                {
                    "check": e.check_name,
                    "message": e.message,
                    "layer": e.layer,
                    "block": e.block_name,
                    "handle": e.handle,
                    "category": e.category.value,
                }
                for e in report.errors
            ],
            "warnings": [
                {
                    "check": e.check_name,
                    "message": e.message,
                    "layer": e.layer,
                    "handle": e.handle,
                }
                for e in report.warnings
            ],
        }
        out = json.dumps(data, ensure_ascii=False, indent=2)
        if output:
            Path(output).write_text(out, encoding="utf-8")
            console.print(f"[green]✓ דוח נשמר: {output}")
        else:
            print(out)
        sys.exit(0 if report.is_valid else 1)

    # pretty output
    status = "[bold green]✅ תקין" if report.is_valid else "[bold red]❌ נמצאו שגיאות"
    console.print(Panel(
        f"{status}\n"
        f"[dim]{report.source_file}[/dim]\n"
        f"גרסת DXF: {report.dxf_version} | "
        f"{report.total_entities} ישויות | {report.total_layers} שכבות",
        title="SOICAD QA",
        box=box.ROUNDED,
    ))

    if report.errors:
        t = Table(title=f"שגיאות ({len(report.errors)})", box=box.SIMPLE, show_lines=True)
        t.add_column("בדיקה", style="bold")
        t.add_column("שכבה")
        t.add_column("הודעה")
        t.add_column("Handle", style="dim")
        for e in report.errors:
            t.add_row(e.check_name, e.layer or "-", e.message, e.handle or "-")
        console.print(t)

    if report.warnings:
        t = Table(title=f"אזהרות ({len(report.warnings)})", box=box.SIMPLE)
        t.add_column("בדיקה", style="bold yellow")
        t.add_column("שכבה")
        t.add_column("הודעה")
        for w in report.warnings:
            t.add_row(w.check_name, w.layer or "-", w.message)
        console.print(t)

    sys.exit(0 if report.is_valid else 1)
