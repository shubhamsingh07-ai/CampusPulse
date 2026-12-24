#!/usr/bin/env python3
"""
Zero-Dependency Real PDF & Excel (.xlsx) Exporter for CampusPulse Daily Absent Reports.
Generates valid PDF 1.4 and genuine OOXML .xlsx files using Python stdlib only.
"""

from __future__ import annotations

import argparse
import io
import json
import sys
import zipfile
from pathlib import Path
from typing import Any, Dict, List
from xml.sax.saxutils import escape as xml_esc


def _pdf_escape(text: str) -> str:
    safe = str(text or "").encode("latin-1", errors="replace").decode("latin-1")
    return safe.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def generate_pdf_bytes(report: Dict[str, Any]) -> bytes:
    """
    Creates a clean, valid PDF 1.4 Daily Absent Student Report.
    Contains ONLY absent student names in the absent student list!
    """
    page_w, page_h = 595, 842  # A4 portrait
    cmds: List[str] = []

    # Header banner bar
    cmds.append("0.08 0.16 0.35 rg")
    cmds.append(f"0 {page_h - 92} {page_w} 92 re f")

    # Title text
    cmds.append("1 1 1 rg")
    cmds.append("BT /F2 17 Tf 40 806 Td (PVG College of Science and Commerce) Tj ET")
    cmds.append("0.82 0.88 1 rg")
    cmds.append("BT /F1 11 Tf 40 784 Td (CampusPulse - Daily Absent Student Report) Tj ET")
    cmds.append("0.70 0.78 0.95 rg")
    meta_top = f"Academic Year: {report.get('academicYear', '2026-27')}   |   Generated: {report.get('generatedAt', '')}"
    cmds.append(f"BT /F1 9 Tf 40 766 Td ({_pdf_escape(meta_top)}) Tj ET")

    # Metadata block
    y = 720
    cmds.append("0.96 0.97 0.99 rg")
    cmds.append(f"40 {y - 58} 515 68 re f")
    cmds.append("0.82 0.86 0.92 RG 0.8 w")
    cmds.append(f"40 {y - 58} 515 68 re S")

    cmds.append("0.06 0.09 0.16 rg")
    cmds.append(f"BT /F2 10 Tf 54 {y - 10} Td ({_pdf_escape('Date: ' + str(report.get('date', '—')))}) Tj ET")
    cmds.append(f"BT /F2 10 Tf 300 {y - 10} Td ({_pdf_escape('Class: ' + str(report.get('className', 'SY B.Sc. Computer Science')))}) Tj ET")
    cmds.append(f"BT /F2 10 Tf 54 {y - 28} Td ({_pdf_escape('Division: ' + str(report.get('divisionName', 'A')))}) Tj ET")
    cmds.append(f"BT /F2 10 Tf 300 {y - 28} Td ({_pdf_escape('Subject: ' + str(report.get('subjectName', '—')))}) Tj ET")
    cmds.append(f"BT /F1 9.5 Tf 54 {y - 46} Td ({_pdf_escape('Faculty: ' + str(report.get('teacherName', '—')))}) Tj ET")

    # Summary KPI cards
    y = 636
    total = int(report.get("totalStudents", 0))
    present = int(report.get("presentCount", 0))
    absent = int(report.get("absentCount", 0))
    pct = report.get("attendancePct", 0)
    cards = [
        ("TOTAL STUDENTS", str(total), (0.94, 0.96, 1.0), (0.14, 0.25, 0.56)),
        ("PRESENT", str(present), (0.86, 0.99, 0.91), (0.08, 0.50, 0.24)),
        ("ABSENT", str(absent), (0.99, 0.89, 0.89), (0.80, 0.12, 0.12)),
        ("ATTENDANCE %", f"{pct}%", (0.93, 0.95, 1.0), (0.23, 0.36, 0.86)),
    ]
    cw = 120
    gap = 11.6
    for i, (label, val, bg, fg) in enumerate(cards):
        cx = 40 + i * (cw + gap)
        cmds.append(f"{bg[0]} {bg[1]} {bg[2]} rg")
        cmds.append(f"{cx:.1f} {y - 46} {cw} 50 re f")
        cmds.append(f"{fg[0]} {fg[1]} {fg[2]} rg")
        cmds.append(f"BT /F1 7.5 Tf {cx + 10:.1f} {y - 11} Td ({_pdf_escape(label)}) Tj ET")
        cmds.append(f"BT /F2 17 Tf {cx + 10:.1f} {y - 34} Td ({_pdf_escape(val)}) Tj ET")

    # Absent Students List (ONLY absent student names!)
    y = 558
    cmds.append("0.75 0.10 0.10 rg")
    cmds.append(f"BT /F2 12 Tf 40 {y} Td (Absent Students List) Tj ET")
    cmds.append("0.40 0.45 0.55 rg")
    cmds.append(f"BT /F1 8.5 Tf 40 {y - 14} Td (Only students marked Absent are listed below. Present students are excluded.) Tj ET")

    y -= 38
    # Table Header
    cmds.append("0.92 0.94 0.97 rg")
    cmds.append(f"40 {y - 16} 515 22 re f")
    cmds.append("0.15 0.20 0.28 rg")
    cmds.append(f"BT /F2 9 Tf 52 {y - 8} Td (#) Tj ET")
    cmds.append(f"BT /F2 9 Tf 90 {y - 8} Td (Roll No) Tj ET")
    cmds.append(f"BT /F2 9 Tf 190 {y - 8} Td (Absent Student Name) Tj ET")
    cmds.append(f"BT /F2 9 Tf 450 {y - 8} Td (Status) Tj ET")
    y -= 26

    absent_list = report.get("absentStudents", [])
    if not absent_list:
        cmds.append("0.08 0.50 0.24 rg")
        cmds.append(f"BT /F2 10 Tf 52 {y - 10} Td (No students were marked absent for this lecture (100% present!).) Tj ET")
    else:
        for idx, st in enumerate(absent_list, start=1):
            if y < 70:
                break
            if idx % 2 == 0:
                cmds.append("0.98 0.98 0.99 rg")
                cmds.append(f"40 {y - 13} 515 19 re f")
            cmds.append("0.10 0.14 0.22 rg")
            cmds.append(f"BT /F1 9.5 Tf 52 {y - 7} Td ({idx}.) Tj ET")
            cmds.append(f"BT /F1 9.5 Tf 90 {y - 7} Td ({_pdf_escape(st.get('rollNo', '—'))}) Tj ET")
            cmds.append(f"BT /F2 9.5 Tf 190 {y - 7} Td ({_pdf_escape(st.get('name', '—'))}) Tj ET")
            cmds.append("0.80 0.12 0.12 rg")
            cmds.append(f"BT /F2 9 Tf 450 {y - 7} Td (Absent) Tj ET")
            cmds.append("0.89 0.91 0.94 RG 0.4 w")
            cmds.append(f"40 {y - 13} 515 0 re S")
            y -= 20

    # Footer
    cmds.append("0.50 0.55 0.63 rg")
    cmds.append("BT /F1 8 Tf 40 34 Td (CampusPulse - PVG College of Science and Commerce | Developed by Shubham Narendrabahadur Singh) Tj ET")
    cmds.append(f"BT /F1 8 Tf 460 34 Td ({_pdf_escape('Formula: (Present/Total) x 100')}) Tj ET")

    stream_bytes = "\n".join(cmds).encode("latin-1", errors="replace")

    objects = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        f"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 {page_w} {page_h}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj\n".encode("ascii"),
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n",
        f"6 0 obj << /Length {len(stream_bytes)} >> stream\n".encode("ascii") + stream_bytes + b"\nendstream endobj\n",
    ]

    buf = io.BytesIO()
    buf.write(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for obj in objects:
        offsets.append(buf.tell())
        buf.write(obj)
    xref_pos = buf.tell()
    buf.write(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    buf.write(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.write(f"{off:010d} 00000 n \n".encode("ascii"))
    buf.write(f"trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii"))
    return buf.getvalue()


def _col_letter(idx: int) -> str:
    s = ""
    n = idx + 1
    while n > 0:
        n, r = divmod(n - 1, 26)
        s = chr(65 + r) + s
    return s


def generate_xlsx_bytes(report: Dict[str, Any]) -> bytes:
    """
    Creates a genuine binary Excel .xlsx (OOXML ZIP) Daily Absent Report.
    Opens natively in Microsoft Excel, LibreOffice Calc, and Google Sheets.
    """
    rows: List[List[Any]] = [
        ["PVG College of Science and Commerce — Daily Absent Student Report"],
        [],
        ["Date", report.get("date", "—"), "Class", report.get("className", "SY B.Sc. Computer Science")],
        ["Division", report.get("divisionName", "A"), "Subject", report.get("subjectName", "—")],
        ["Faculty", report.get("teacherName", "—"), "Academic Year", report.get("academicYear", "2026-27")],
        [],
        ["Total Students", "Present", "Absent", "Attendance %"],
        [int(report.get("totalStudents", 0)), int(report.get("presentCount", 0)), int(report.get("absentCount", 0)), f"{report.get('attendancePct', 0)}%"],
        [],
        ["Sr. No", "Roll No", "Absent Student Name", "Status"],
    ]
    absent_list = report.get("absentStudents", [])
    if not absent_list:
        rows.append(["", "—", "No absent students (100% present)", "All Present"])
    else:
        for i, st in enumerate(absent_list, start=1):
            rows.append([i, st.get("rollNo", "—"), st.get("name", "—"), "Absent"])

    sheet_rows_xml = []
    for r_idx, row in enumerate(rows, start=1):
        cells_xml = []
        for c_idx, val in enumerate(row):
            ref = f"{_col_letter(c_idx)}{r_idx}"
            style = ' s="1"' if r_idx in (1, 7, 10) else ""
            if isinstance(val, (int, float)):
                cells_xml.append(f'<c r="{ref}"{style}><v>{val}</v></c>')
            else:
                cells_xml.append(f'<c r="{ref}" t="inlineStr"{style}><is><t>{xml_esc(str(val))}</t></is></c>')
        sheet_rows_xml.append(f'<row r="{r_idx}">{"".join(cells_xml)}</row>')

    sheet_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<cols><col min="1" max="1" width="14" customWidth="1"/>'
        '<col min="2" max="2" width="18" customWidth="1"/>'
        '<col min="3" max="3" width="34" customWidth="1"/>'
        '<col min="4" max="4" width="22" customWidth="1"/></cols>'
        f'<sheetData>{"".join(sheet_rows_xml)}</sheetData>'
        '</worksheet>'
    )

    styles_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>'
        '<font><b/><sz val="11"/><name val="Calibri"/><color rgb="FF1E3A8A"/></font></fonts>'
        '<fills count="2"><fill><patternFill patternType="none"/></fill>'
        '<fill><patternFill patternType="solid"><fgColor rgb="FFEDF2FF"/></patternFill></fill></fills>'
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>'
        '<xf numFmtId="0" fontId="1" fillId="1" borderId="0" applyFont="1" applyFill="1"/></cellXfs>'
        '</styleSheet>'
    )

    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
        '</Types>'
    )
    rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        '</Relationships>'
    )
    workbook = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets><sheet name="Daily Absent Report" sheetId="1" r:id="rId1"/></sheets>'
        '</workbook>'
    )
    wb_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
        '</Relationships>'
    )

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", rels)
        zf.writestr("xl/workbook.xml", workbook)
        zf.writestr("xl/_rels/workbook.xml.rels", wb_rels)
        zf.writestr("xl/styles.xml", styles_xml)
        zf.writestr("xl/worksheets/sheet1.xml", sheet_xml)
    return buf.getvalue()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--format", choices=["pdf", "xlsx"], required=True)
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()

    report = json.loads(Path(args.input).read_text(encoding="utf-8"))
    data = generate_pdf_bytes(report) if args.format == "pdf" else generate_xlsx_bytes(report)
    Path(args.output).write_bytes(data)


if __name__ == "__main__":
    main()
