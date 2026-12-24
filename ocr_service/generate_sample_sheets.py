#!/usr/bin/env python3
"""
Generates realistic sample attendance sheets inside data/samples/ for testing
CampusPulse Smart Attendance Upload:
  1. sample_printed_sheet.png      — clear printed table with P/A marks
  2. sample_handwritten_sheet.png  — angled/handwritten-style sheet with spelling typos & ticks/crosses
  3. sample_attendance_sheet.pdf   — digital PDF attendance sheet (with spelling variation & unreadable row)
"""

from __future__ import annotations

import io
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = Path(__file__).resolve().parent.parent / "data" / "samples"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def _font(size: int, bold: bool = False):
    candidates = [
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/calibrib.ttf" if bold else "C:/Windows/Fonts/calibri.ttf",
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
    ]
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def generate_printed_png():
    w, h = 1000, 680
    img = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(img)
    f_title = _font(26, True)
    f_sub = _font(16, False)
    f_head = _font(18, True)
    f_row = _font(19, False)

    d.text((40, 28), "PVG College of Science and Commerce — Attendance Sheet", fill="#0F172A", font=f_title)
    d.text((40, 66), "Class: SY B.Sc. Computer Science  |  Div: A  |  Subject: CS501  |  Date: 2026-12-24", fill="#475569", font=f_sub)

    rows = [
        ("CS-501", "Aarav Kulkarni", "P"),
        ("CS-502", "Ananya Sharma", "P"),
        ("CS-503", "Rohan Patil", "A"),
        ("CS-504", "Sneha Iyer", "P"),
        ("CS-505", "Kabir Mehta", "A"),
        ("CS-506", "Priya Nair", "P"),
        ("CS-507", "Siddharth Rao", "P"),
        ("CS-508", "Neha Verma", "P"),
    ]
    top = 115
    d.rectangle([40, top, 960, top + 46], fill="#EEF2F7", outline="#64748B", width=2)
    d.text((60, top + 13), "Roll No", fill="#0F172A", font=f_head)
    d.text((220, top + 13), "Student Name", fill="#0F172A", font=f_head)
    d.text((810, top + 13), "Status", fill="#0F172A", font=f_head)

    y = top + 46
    for roll, name, status in rows:
        d.rectangle([40, y, 960, y + 58], fill="white", outline="#94A3B8", width=1)
        d.text((60, y + 18), roll, fill="#0F172A", font=f_row)
        d.text((220, y + 18), name, fill="#0F172A", font=f_row)
        col = "#15803D" if status == "P" else "#DC2626"
        d.text((835, y + 14), status, fill=col, font=_font(26, True))
        y += 58

    path = OUT_DIR / "sample_printed_sheet.png"
    img.save(path)
    return path


def generate_handwritten_png():
    w, h = 1000, 680
    img = Image.new("RGB", (w, h), "#FAF8F2")
    d = ImageDraw.Draw(img)
    f_title = _font(24, True)
    f_row = _font(20, False)

    d.text((40, 28), "Attendance Sheet (Handwritten Marks: Tick / Cross)", fill="#1E293B", font=f_title)
    rows = [
        ("CS-501", "Aarav Kulkarni", "tick"),
        ("CS-502", "Ananya Sharma", "tick"),
        ("CS-503", "Rohan Pattil", "cross"),
        ("CS-504", "Sneha Iyer", "tick"),
        ("CS-505", "Kabir Mehta", "cross"),
        ("CS-506", "Priya Nair", "tick"),
        ("CS-507", "Siddharth Rao", "tick"),
        ("CS-508", "Neha Verma", "unclear"),
    ]
    y = 105
    for roll, name, mark in rows:
        d.line([(40, y + 58), (950, y + 58)], fill="#CBD5E1", width=2)
        d.text((60, y + 18), roll, fill="#1E3A8A", font=f_row)
        d.text((220, y + 18), name, fill="#1E3A8A", font=f_row)
        mx, my = 835, y + 14
        if mark == "tick":
            d.line([(mx - 10, my + 18), (mx + 2, my + 32), (mx + 24, my + 4)], fill="#1E40AF", width=4)
        elif mark == "cross":
            d.line([(mx - 8, my + 6), (mx + 22, my + 32)], fill="#991B1B", width=4)
            d.line([(mx + 22, my + 6), (mx - 8, my + 32)], fill="#991B1B", width=4)
        else:
            d.arc([mx - 6, my + 8, mx + 18, my + 30], start=20, end=210, fill="#64748B", width=3)
        y += 62

    path = OUT_DIR / "sample_handwritten_sheet.png"
    img.rotate(1.2, expand=False, fillcolor="#FAF8F2").save(path)
    return path


def generate_pdf_sheet():
    """Creates a clean digital PDF containing exact names, 1 spelling variation, 1 duplicate & 1 unreadable row."""
    lines = [
        "PVG College of Science and Commerce - Attendance Sheet",
        "Class: SY B.Sc. Computer Science | Div: A | Subject: CS501",
        "CS-501 | Aarav Kulkarni | P",
        "CS-502 | Ananya Sharma | P",
        "CS-503 | Rohan Pattil | A",
        "CS-504 | Sneha Iyer | P",
        "CS-505 | Kabir Mehta | A",
        "CS-506 | Priya Nair | P",
        "CS-507 | Siddharth Rao | P",
        "CS-508 | Neha Verma | P",
        "?? | Unreadable Name ### | ?",
    ]

    def esc(s: str) -> str:
        return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    cmds = []
    y = 780
    for i, ln in enumerate(lines):
        font = "/F2 13 Tf" if i == 0 else "/F1 11 Tf"
        cmds.append(f"BT {font} 48 {y} Td ({esc(ln)}) Tj ET")
        y -= 28 if i < 2 else 24

    stream = "\n".join(cmds).encode("latin-1")
    objs = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj\n",
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n",
        f"6 0 obj << /Length {len(stream)} >> stream\n".encode("ascii") + stream + b"\nendstream endobj\n",
    ]
    buf = io.BytesIO()
    buf.write(b"%PDF-1.4\n")
    offs = [0]
    for o in objs:
        offs.append(buf.tell())
        buf.write(o)
    xp = buf.tell()
    buf.write(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offs[1:]:
        buf.write(f"{off:010d} 00000 n \n".encode("ascii"))
    buf.write(f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xp}\n%%EOF\n".encode("ascii"))

    path = OUT_DIR / "sample_attendance_sheet.pdf"
    path.write_bytes(buf.getvalue())
    return path


if __name__ == "__main__":
    p1 = generate_printed_png()
    p2 = generate_handwritten_png()
    p3 = generate_pdf_sheet()
    print("Generated sample sheets:")
    for p in (p1, p2, p3):
        print(" ", p)
