#!/usr/bin/env python3
"""
CampusPulse Smart Attendance OCR Processor
==========================================
Extracts student names, roll numbers, and attendance marks (P / A / tick / cross)
from uploaded attendance sheets (JPG, JPEG, PNG, PDF) and fuzzy-matches them
against existing student records in the CampusPulse SQLite database.

No face recognition is used.

OCR Engine Priority:
  1. PaddleOCR + OpenCV preprocessing (primary when installed)
  2. EasyOCR fallback (when installed)
  3. Tesseract / pytesseract fallback (when installed)
  4. Built-in PDF Stream Parser (digital PDFs, pure Python stdlib)
  5. Built-in Pillow + NumPy/SciPy Table Analyzer + NCC Glyph/Mark Classifier
     (local fallback when neural OCR packages are not yet installed)

Safety Guarantee:
  - Never marks uncertain, unreadable, duplicate, or unmatched rows as Absent.
  - All extracted rows require manual Teacher verification before saving.

Usage (CLI called by Node.js server.js):
  python ocr_processor.py --file <path> --students <students.json>
  python ocr_processor.py --check-engines
"""

from __future__ import annotations

import argparse
import difflib
import json
import math
import os
import re
import sys
import zlib
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageEnhance, ImageOps

# Optional heavy libraries detected gracefully at runtime
try:
    import cv2  # type: ignore
    HAS_CV2 = True
except Exception:
    cv2 = None
    HAS_CV2 = False

try:
    from paddleocr import PaddleOCR  # type: ignore
    HAS_PADDLE = True
except Exception:
    PaddleOCR = None
    HAS_PADDLE = False

try:
    import easyocr  # type: ignore
    HAS_EASYOCR = True
except Exception:
    easyocr = None
    HAS_EASYOCR = False

try:
    import pytesseract  # type: ignore
    HAS_TESSERACT = True
except Exception:
    pytesseract = None
    HAS_TESSERACT = False

try:
    import fitz  # PyMuPDF type: ignore
    HAS_FITZ = True
except Exception:
    fitz = None
    HAS_FITZ = False

try:
    from pypdf import PdfReader  # type: ignore
    HAS_PYPDF = True
except Exception:
    PdfReader = None
    HAS_PYPDF = False

try:
    from rapidfuzz import fuzz as rf_fuzz  # type: ignore
    HAS_RAPIDFUZZ = True
except Exception:
    rf_fuzz = None
    HAS_RAPIDFUZZ = False


# ==========================================================================
# Engine Availability Check
# ==========================================================================

def detect_engines() -> Dict[str, Any]:
    primary = "builtin-pdf-and-pillow"
    if HAS_PADDLE:
        primary = "paddleocr"
    elif HAS_EASYOCR:
        primary = "easyocr"
    elif HAS_TESSERACT:
        primary = "tesseract"
    return {
        "primary": primary,
        "paddleocr": HAS_PADDLE,
        "opencv": HAS_CV2,
        "easyocr": HAS_EASYOCR,
        "tesseract": HAS_TESSERACT,
        "pymupdf": HAS_FITZ,
        "pypdf": HAS_PYPDF,
        "rapidfuzz": HAS_RAPIDFUZZ,
        "pillow_numpy": True,
        "builtin_pdf_parser": True,
        "python": sys.version.split()[0],
    }


# ==========================================================================
# Image Preprocessing (OpenCV when available, Pillow/NumPy fallback)
# ==========================================================================

def preprocess_image(image_path: str) -> Tuple[np.ndarray, np.ndarray]:
    """
    Returns (rgb_array, binary_array) where binary ink pixels are 1 (dark ink)
    and background is 0. Applies grayscale, contrast enhancement, denoising,
    deskew attempt, and adaptive/Otsu thresholding.
    """
    if HAS_CV2:
        img = cv2.imread(image_path)
        if img is None:
            raise ValueError(f"Could not read image: {image_path}")
        rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        # Denoise + CLAHE contrast boost
        denoised = cv2.fastNlMeansDenoising(gray, None, h=10, templateWindowSize=7, searchWindowSize=21)
        clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(denoised)
        # Deskew using minimum area rect of ink pixels
        thresh_inv = cv2.threshold(enhanced, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1]
        coords = np.column_stack(np.where(thresh_inv > 0))
        if len(coords) > 200:
            angle = cv2.minAreaRect(coords)[-1]
            if angle < -45:
                angle = -(90 + angle)
            else:
                angle = -angle
            if 0.3 < abs(angle) < 12.0:
                h, w = enhanced.shape[:2]
                M = cv2.getRotationMatrix2D((w // 2, h // 2), angle, 1.0)
                enhanced = cv2.warpAffine(enhanced, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
                rgb = cv2.warpAffine(rgb, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        binary_u8 = cv2.adaptiveThreshold(
            enhanced, 1, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 25, 11
        )
        return rgb, binary_u8

    # Pillow + NumPy preprocessing fallback
    pil = Image.open(image_path).convert("RGB")
    rgb = np.array(pil)
    gray_pil = ImageOps.grayscale(pil)
    gray_pil = ImageOps.autocontrast(gray_pil, cutoff=1)
    gray_pil = ImageEnhance.Contrast(gray_pil).enhance(1.6)
    gray = np.array(gray_pil, dtype=np.float32)

    # Otsu threshold calculation in NumPy
    hist, _ = np.histogram(gray.ravel(), bins=256, range=(0, 256))
    total = gray.size
    sum_total = np.dot(np.arange(256), hist)
    sum_b = 0.0
    w_b = 0.0
    max_var = -1.0
    thresh = 160.0
    for t in range(256):
        w_b += hist[t]
        if w_b == 0:
            continue
        w_f = total - w_b
        if w_f == 0:
            break
        sum_b += t * hist[t]
        m_b = sum_b / w_b
        m_f = (sum_total - sum_b) / w_f
        var_b = w_b * w_f * (m_b - m_f) ** 2
        if var_b > max_var:
            max_var = var_b
            thresh = float(t)

    binary = (gray < min(thresh, 200.0)).astype(np.uint8)
    return rgb, binary


# ==========================================================================
# Pure-Python Attendance Mark Classifier (P / A / Tick / Cross / Blank)
# ==========================================================================

def classify_mark_patch(binary_patch: np.ndarray) -> Tuple[str, float, str]:
    """
    Classifies a cropped attendance-mark cell into ('P', 'A', 'UNCERTAIN', or 'BLANK')
    using geometric shape features when OCR text is unavailable or ambiguous.
    Returns (status, confidence_0_to_100, note).
    """
    if binary_patch.size == 0:
        return "UNCERTAIN", 20.0, "Empty mark cell"

    # Trim light border lines
    h, w = binary_patch.shape
    pad_y = max(1, h // 8)
    pad_x = max(1, w // 8)
    inner = binary_patch[pad_y:max(pad_y + 1, h - pad_y), pad_x:max(pad_x + 1, w - pad_x)]
    ink_pixels = int(inner.sum())
    if ink_pixels < 12:
        return "UNCERTAIN", 25.0, "Blank/unreadable mark"

    ys, xs = np.where(inner > 0)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    glyph = inner[y0:y1 + 1, x0:x1 + 1]
    gh, gw = glyph.shape
    if gh < 5 or gw < 4:
        return "UNCERTAIN", 25.0, "Mark too small"

    # Normalize glyph to 28x28 grid
    g_img = Image.fromarray((glyph * 255).astype(np.uint8)).resize((28, 28), Image.Resampling.BILINEAR)
    g = (np.array(g_img) > 100).astype(np.float32)

    density = float(g.mean())
    top_half = g[:14, :]
    bot_half = g[14:, :]
    left_half = g[:, :14]
    right_half = g[:, 14:]

    # Diagonal correlation for Cross / X mark (✗ / ×)
    diag_main = sum(g[i, i] for i in range(28)) / 28.0
    diag_anti = sum(g[i, 27 - i] for i in range(28)) / 28.0
    diag_band_main = float(np.mean([g[i, max(0, min(27, i + d))] for i in range(28) for d in (-2, -1, 0, 1, 2)]))
    diag_band_anti = float(np.mean([g[i, max(0, min(27, 27 - i + d))] for i in range(28) for d in (-2, -1, 0, 1, 2)]))

    # Cross mark: strong on BOTH diagonals
    if diag_band_main > 0.36 and diag_band_anti > 0.36 and abs(left_half.mean() - right_half.mean()) < 0.14:
        return "A", 82.0, "Cross mark (X) detected"

    # Checkmark / tick (✓): heavier on bottom-left & upper-right diagonal, light top-left
    tl = float(g[:12, :12].mean())
    tr = float(g[:12, 16:].mean())
    bl = float(g[16:, :12].mean())
    br = float(g[16:, 16:].mean())
    if diag_band_anti > 0.34 and tl < 0.16 and br < 0.16 and tr > 0.12 and bl > 0.10:
        return "P", 80.0, "Tick mark (✓) detected"

    # Compare letter P vs letter A geometry
    left_col = float(g[:, :7].mean())
    top_bar = float(top_half.mean())
    bot_bar = float(bot_half.mean())
    # P has a strong vertical stem on the left and mass concentrated in top half
    p_score = (left_col * 1.4) + (top_bar - bot_bar * 0.55)
    # A has symmetric left/right slants and wider bottom half than top apex
    top_center = float(g[:8, 9:19].mean())
    bot_sides = float(g[18:, :8].mean() + g[18:, 20:].mean()) / 2.0
    sym = 1.0 - abs(float(left_half.mean()) - float(right_half.mean()))
    a_score = (top_center * 0.9) + (bot_sides * 1.2) + (sym * 0.5)

    if p_score > a_score + 0.35 and left_col > 0.32 and density > 0.14:
        return "P", 76.0, "Present mark (P) shape"
    if a_score > p_score + 0.20 and sym > 0.68 and density > 0.14:
        return "A", 74.0, "Absent mark (A) shape"

    return "UNCERTAIN", 42.0, "Ambiguous mark — verify manually"


# ==========================================================================
# Text Parsing & Fuzzy Student Matching
# ==========================================================================

ROLL_RE = re.compile(r"\b(CS[-/\s]?\d{2,4}|\d{1,3})\b", re.IGNORECASE)
STATUS_TOKEN_RE = re.compile(r"(?:^|[\s|,;:\-\t])(PRESENT|ABSENT|LATE|EXCUSED|PRES|ABS|[PA]|✓|✔|✗|✘|×|X)(?:$|[\s|,;:\-\t])", re.IGNORECASE)
HEADER_WORDS = {
    "name", "student", "roll", "rollno", "roll no", "status", "attendance",
    "date", "subject", "class", "division", "div", "present", "absent",
    "pvg", "college", "science", "commerce", "campuspulse", "signature",
    "sr", "sr.", "sr no", "s.no", "sno", "id", "student name", "total",
    "teacher", "faculty", "academic", "year", "mark", "marks", "sheet", "remarks"
}


def normalize_text(text: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9\s]", " ", str(text or "")).lower()
    return re.sub(r"\s+", " ", s).strip()


def normalize_roll(val: str) -> str:
    s = re.sub(r"\s+", "", str(val or "")).upper()
    s = s.replace("/", "-")
    # OCR common digit confusions after CS-
    if s.startswith("CS"):
        prefix = "CS-"
        rest = s[2:].lstrip("-").replace("O", "0").replace("I", "1").replace("L", "1").replace("S", "5")
        if rest.isdigit():
            return prefix + rest
    return s


def token_similarity(a: str, b: str) -> float:
    na, nb = normalize_text(a), normalize_text(b)
    if not na or not nb:
        return 0.0
    if na == nb:
        return 100.0
    if HAS_RAPIDFUZZ:
        r1 = float(rf_fuzz.ratio(na, nb))
        r2 = float(rf_fuzz.token_sort_ratio(na, nb))
        r3 = float(rf_fuzz.token_set_ratio(na, nb))
        return max(r1, r2, r3 * 0.96)
    seq = difflib.SequenceMatcher(None, na, nb).ratio() * 100.0
    ta = " ".join(sorted(na.split()))
    tb = " ".join(sorted(nb.split()))
    seq_sort = difflib.SequenceMatcher(None, ta, tb).ratio() * 100.0
    # Token-by-token best match (helps spelling mistakes & initials)
    toks_a = na.split()
    toks_b = nb.split()
    if toks_a and toks_b:
        per_tok = []
        for wa in toks_a:
            best = max(difflib.SequenceMatcher(None, wa, wb).ratio() * 100.0 for wb in toks_b)
            per_tok.append(best)
        tok_avg = sum(per_tok) / len(per_tok)
    else:
        tok_avg = 0.0
    return max(seq, seq_sort, tok_avg * 0.95)


def interpret_status_token(raw: str) -> Tuple[str, float]:
    t = str(raw or "").strip().upper()
    if t in ("P", "PRESENT", "PRES", "✓", "✔", "TICK", "YES", "1"):
        return "P", 95.0
    if t in ("A", "ABSENT", "ABS", "✗", "✘", "×", "X", "CROSS", "NO", "0"):
        return "A", 95.0
    if t in ("L", "LATE"):
        return "L", 90.0
    if t in ("E", "EXCUSED"):
        return "E", 90.0
    return "UNCERTAIN", 30.0


def parse_line_into_fields(line: str) -> Optional[Dict[str, Any]]:
    """Parses a raw OCR or PDF line like '1 | CS-501 | Aarav Kulkarni | P'."""
    raw = str(line or "").strip()
    if len(raw) < 3:
        return None
    low = normalize_text(raw)
    if not low:
        return None
    words = low.split()
    # Skip obvious header / title lines
    if sum(1 for w in words if w in HEADER_WORDS) >= max(2, len(words) // 2):
        return None
    if low.startswith(("date ", "class ", "division ", "subject ", "teacher ", "total ", "present ", "absent ", "pvg ", "academic ")):
        return None

    # Detect explicit Roll No (CS-501 style preferred)
    roll_match = re.search(r"\b(CS[\-\s/]?[0-9OIL]{2,4})\b", raw, re.IGNORECASE)
    extracted_roll = normalize_roll(roll_match.group(1)) if roll_match else ""

    # Split columns if delimited by pipes/tabs/commas/multiple spaces
    parts = [p.strip() for p in re.split(r"\s*[\|\t,]\s*|\s{2,}", raw) if p.strip()]
    extracted_status = "UNCERTAIN"
    status_conf = 30.0
    raw_mark = ""

    # Check rightmost token(s) for attendance mark first
    if len(parts) >= 2:
        last_tok = parts[-1].strip()
        if len(last_tok) <= 8:
            st, cf = interpret_status_token(last_tok)
            if st != "UNCERTAIN":
                extracted_status, status_conf = st, cf
                raw_mark = last_tok
                parts = parts[:-1]

    # Fallback: check trailing word of raw line
    if extracted_status == "UNCERTAIN":
        m_end = re.search(r"(?:^|\s)(PRESENT|ABSENT|LATE|EXCUSED|[PA]|✓|✔|✗|✘|×|X)\s*$", raw, re.IGNORECASE)
        if m_end:
            raw_mark = m_end.group(1)
            extracted_status, status_conf = interpret_status_token(raw_mark)
            raw_name_part = raw[:m_end.start()].strip()
        else:
            raw_name_part = " ".join(parts)
    else:
        raw_name_part = " ".join(parts)

    # Remove roll number & leading serial numbers from name
    name_clean = raw_name_part
    if roll_match:
        name_clean = re.sub(re.escape(roll_match.group(0)), " ", name_clean)
    name_clean = re.sub(r"^\s*\d{1,3}[\.\)\-\s]+", "", name_clean)
    name_clean = re.sub(r"[\|\[\]_\-–]+", " ", name_clean)
    name_clean = re.sub(r"\s+", " ", name_clean).strip()

    # Keep alphabetic characters & spaces for name validity check
    alpha_chars = re.sub(r"[^a-zA-Z]", "", name_clean)
    if len(alpha_chars) < 2 and not extracted_roll:
        return None
    if normalize_text(name_clean) in HEADER_WORDS:
        return None

    return {
        "rawLine": raw,
        "extractedRollNo": extracted_roll,
        "extractedName": name_clean or "(Unreadable name)",
        "extractedMark": raw_mark or ("?" if extracted_status == "UNCERTAIN" else extracted_status),
        "extractedStatus": extracted_status,
        "markConfidence": status_conf,
    }


def match_students(parsed_rows: List[Dict[str, Any]], db_students: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Matches extracted rows against DB students:
      1. Primary: Roll No / ID (exact or OCR-normalized)
      2. Secondary: Fuzzy full-name match handling spelling mistakes
      3. Flags duplicate names & ambiguous matches for mandatory teacher review
      4. NEVER silently sets uncertain/unmatched rows to Absent
    """
    # Detect duplicate names in DB itself
    db_name_counts: Dict[str, int] = {}
    for st in db_students:
        k = normalize_text(st.get("name", ""))
        db_name_counts[k] = db_name_counts.get(k, 0) + 1

    # Detect duplicate extracted names/rolls on uploaded sheet
    seen_roll_counts: Dict[str, int] = {}
    seen_name_counts: Dict[str, int] = {}
    for row in parsed_rows:
        r = row.get("extractedRollNo", "")
        n = normalize_text(row.get("extractedName", ""))
        if r:
            seen_roll_counts[r] = seen_roll_counts.get(r, 0) + 1
        if n and n != "unreadable name":
            seen_name_counts[n] = seen_name_counts.get(n, 0) + 1

    results: List[Dict[str, Any]] = []
    matched_student_ids: Dict[str, int] = {}

    for idx, row in enumerate(parsed_rows):
        ext_roll = row.get("extractedRollNo", "")
        ext_name = row.get("extractedName", "")
        ext_status = row.get("extractedStatus", "UNCERTAIN")
        mark_conf = float(row.get("markConfidence", 40.0))
        ocr_name_conf = float(row.get("nameConfidence", 85.0))

        matched_st = None
        match_type = "unmatched"
        match_conf = 0.0
        note_parts = []

        # Step 1: Primary match by Roll No / Student ID
        if ext_roll:
            norm_ext = normalize_roll(ext_roll)
            for st in db_students:
                if normalize_roll(st.get("rollNo", "")) == norm_ext or st.get("id", "").upper() == norm_ext:
                    matched_st = st
                    match_type = "exact_roll"
                    match_conf = 99.0
                    break

        # Step 2: Fuzzy match by Student Name
        if not matched_st and ext_name and ext_name != "(Unreadable name)":
            scored = []
            for st in db_students:
                score = token_similarity(ext_name, st.get("name", ""))
                scored.append((score, st))
            scored.sort(key=lambda x: x[0], reverse=True)

            if scored:
                top_score, top_st = scored[0]
                second_score = scored[1][0] if len(scored) > 1 else 0.0

                is_literal_exact = normalize_text(ext_name) == normalize_text(top_st.get("name", ""))
                if is_literal_exact and (top_score - second_score) >= 8.0:
                    matched_st = top_st
                    match_type = "exact_name"
                    match_conf = top_score
                elif top_score >= 70.0 and (top_score - second_score) < 6.0 and len(scored) > 1:
                    # Ambiguous / duplicate name match!
                    matched_st = top_st
                    match_type = "duplicate"
                    match_conf = top_score
                    note_parts.append(f"Close match with {scored[1][1].get('name')} ({round(second_score, 1)}%) — verify manually")
                elif top_score >= 74.0:
                    matched_st = top_st
                    match_type = "fuzzy_name"
                    match_conf = top_score
                    note_parts.append(f"Spelling variation matched '{ext_name}' → '{top_st.get('name')}'")
                elif top_score >= 52.0:
                    matched_st = top_st
                    match_type = "uncertain"
                    match_conf = top_score
                    note_parts.append("Low name confidence — verify student identity")
                else:
                    match_type = "unmatched"
                    match_conf = top_score
                    note_parts.append("No matching student found in database")

        # Duplicate check inside DB or on sheet
        if matched_st:
            sid = matched_st.get("id", "")
            if db_name_counts.get(normalize_text(matched_st.get("name", "")), 0) > 1 and match_type != "exact_roll":
                match_type = "duplicate"
                note_parts.append("Duplicate student name exists in DB — match by Roll No")
            matched_student_ids[sid] = matched_student_ids.get(sid, 0) + 1
            if matched_student_ids[sid] > 1:
                match_type = "duplicate"
                note_parts.append("Student appears more than once on uploaded sheet")

        if ext_roll and seen_roll_counts.get(ext_roll, 0) > 1:
            match_type = "duplicate"
            note_parts.append("Duplicate Roll No on sheet")

        # Overall confidence score
        combined_conf = round(
            (match_conf * 0.55 + mark_conf * 0.30 + ocr_name_conf * 0.15)
            if matched_st else (ocr_name_conf * 0.4 + mark_conf * 0.3),
            1
        )

        # SAFETY RULE: Never auto-mark uncertain/unreadable/duplicate/unmatched as Absent!
        final_status = ext_status
        needs_review = False
        if match_type in ("unmatched", "uncertain", "duplicate") or ext_status == "UNCERTAIN" or combined_conf < 68.0:
            needs_review = True
            if match_type in ("unmatched", "uncertain", "duplicate") and ext_status == "A":
                final_status = "UNCERTAIN"
                note_parts.append("Safety hold: not marked Absent automatically")
        if ext_status == "UNCERTAIN":
            note_parts.append("Attendance mark unclear — select P or A manually")

        results.append({
            "rowIndex": idx + 1,
            "rawLine": row.get("rawLine", ""),
            "extractedName": ext_name,
            "extractedRollNo": ext_roll,
            "extractedMark": row.get("extractedMark", "?"),
            "extractedStatus": ext_status,
            "status": final_status,
            "studentId": matched_st.get("id") if matched_st else None,
            "matchedName": matched_st.get("name") if matched_st else None,
            "matchedRollNo": matched_st.get("rollNo") if matched_st else None,
            "matchStatus": match_type,
            "confidence": combined_conf,
            "needsReview": needs_review,
            "note": " · ".join(dict.fromkeys(note_parts)) if note_parts else row.get("markNote", ""),
        })

    return results


# ==========================================================================
# Digital PDF Text Stream Parser (Pure Python stdlib + optional fitz/pypdf)
# ==========================================================================

def extract_text_lines_from_pdf(pdf_path: str) -> List[Tuple[str, float]]:
    """Extracts ordered text lines from a digital PDF. Returns [(line, conf)]."""
    lines_out: List[Tuple[str, float]] = []

    if HAS_FITZ:
        doc = fitz.open(pdf_path)
        for page in doc:
            text = page.get_text("text") or ""
            for ln in text.splitlines():
                if ln.strip():
                    lines_out.append((ln.strip(), 96.0))
        if lines_out:
            return lines_out

    if HAS_PYPDF:
        reader = PdfReader(pdf_path)
        for page in reader.pages:
            text = page.extract_text() or ""
            for ln in text.splitlines():
                if ln.strip():
                    lines_out.append((ln.strip(), 94.0))
        if lines_out:
            return lines_out

    # Built-in zero-dependency PDF content stream parser (supports FlateDecode & raw streams)
    raw = Path(pdf_path).read_bytes()
    stream_pattern = re.compile(rb"stream\r?\n(.*?)\r?\nendstream", re.DOTALL)
    extracted_chunks: List[str] = []

    def decode_pdf_literal(b: bytes) -> str:
        s = b.replace(rb"\(", b"(").replace(rb"\)", b")").replace(rb"\\", b"\\")
        return s.decode("latin-1", errors="ignore")

    for m in stream_pattern.finditer(raw):
        data = m.group(1)
        decoded = None
        try:
            decoded = zlib.decompress(data)
        except Exception:
            decoded = data
        if not decoded or (b"Tj" not in decoded and b"TJ" not in decoded):
            continue

        # Parse BT ... ET text blocks preserving line breaks (Td / TD / T* / Tm)
        for bt in re.finditer(rb"BT(.*?)ET", decoded, re.DOTALL):
            block = bt.group(1)
            current_line: List[str] = []
            # Walk tokens in order
            tok_re = re.compile(
                rb"\(((?:\\.|[^\\()])*)\)\s*Tj|\[(.*?)\]\s*TJ|T\*|(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Td",
                re.DOTALL
            )
            for tm in tok_re.finditer(block):
                if tm.group(1) is not None:
                    current_line.append(decode_pdf_literal(tm.group(1)))
                elif tm.group(2) is not None:
                    arr = tm.group(2)
                    parts = [decode_pdf_literal(pm.group(1)) for pm in re.finditer(rb"\(((?:\\.|[^\\()])*)\)", arr)]
                    current_line.append("".join(parts))
                elif tm.group(4) is not None:
                    # Y movement indicates new row
                    dy = float(tm.group(4))
                    if abs(dy) > 4.0 and current_line:
                        extracted_chunks.append(" ".join(current_line).strip())
                        current_line = []
                else:
                    if current_line:
                        extracted_chunks.append(" ".join(current_line).strip())
                        current_line = []
            if current_line:
                extracted_chunks.append(" ".join(current_line).strip())

    # Also handle single-line Tj chunks grouped per row
    for line in extracted_chunks:
        cleaned = re.sub(r"\s+", " ", line).strip()
        if cleaned:
            lines_out.append((cleaned, 95.0))
    return lines_out


def render_pdf_to_images(pdf_path: str, temp_dir: str) -> List[str]:
    out_paths: List[str] = []
    if HAS_FITZ:
        doc = fitz.open(pdf_path)
        for idx, page in enumerate(doc):
            pix = page.get_pixmap(dpi=200)
            p = os.path.join(temp_dir, f"pdf_page_{idx + 1}.png")
            pix.save(p)
            out_paths.append(p)
    return out_paths


# ==========================================================================
# Neural / Tesseract OCR Extraction on Images
# ==========================================================================

def group_boxes_into_rows(boxes: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Groups OCR text bounding boxes that sit on the same horizontal row."""
    if not boxes:
        return []
    boxes = sorted(boxes, key=lambda b: (b["cy"], b["x0"]))
    heights = [b["h"] for b in boxes if b["h"] > 4]
    row_tol = max(12.0, (float(np.median(heights)) * 0.65) if heights else 16.0)

    rows: List[List[Dict[str, Any]]] = []
    for b in boxes:
        placed = False
        for row in rows:
            avg_cy = sum(x["cy"] for x in row) / len(row)
            if abs(b["cy"] - avg_cy) <= row_tol:
                row.append(b)
                placed = True
                break
        if not placed:
            rows.append([b])

    grouped = []
    for row in rows:
        row.sort(key=lambda b: b["x0"])
        line_text = " | ".join(b["text"] for b in row if b["text"].strip())
        avg_conf = sum(b["conf"] for b in row) / len(row)
        grouped.append({"text": line_text, "conf": avg_conf * 100.0, "boxes": row})
    return grouped


def run_paddle_ocr(image_path: str) -> List[Tuple[str, float]]:
    ocr = PaddleOCR(use_angle_cls=True, lang="en", show_log=False)
    res = ocr.ocr(image_path, cls=True)
    boxes = []
    if res and res[0]:
        for item in res[0]:
            pts, (txt, conf) = item[0], item[1]
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            boxes.append({
                "text": txt.strip(),
                "conf": float(conf),
                "x0": min(xs),
                "y0": min(ys),
                "cy": (min(ys) + max(ys)) / 2.0,
                "h": max(ys) - min(ys),
            })
    return [(r["text"], r["conf"]) for r in group_boxes_into_rows(boxes)]


def run_easyocr(image_path: str) -> List[Tuple[str, float]]:
    reader = easyocr.Reader(["en"], gpu=False, verbose=False)
    res = reader.readtext(image_path)
    boxes = []
    for pts, txt, conf in res:
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        boxes.append({
            "text": txt.strip(),
            "conf": float(conf),
            "x0": min(xs),
            "y0": min(ys),
            "cy": (min(ys) + max(ys)) / 2.0,
            "h": max(ys) - min(ys),
        })
    return [(r["text"], r["conf"]) for r in group_boxes_into_rows(boxes)]


def run_tesseract(image_path: str) -> List[Tuple[str, float]]:
    pil = Image.open(image_path)
    data = pytesseract.image_to_data(pil, output_type=pytesseract.Output.DICT)
    boxes = []
    n = len(data["text"])
    for i in range(n):
        txt = (data["text"][i] or "").strip()
        conf = float(data["conf"][i])
        if not txt or conf < 0:
            continue
        x, y, w, h = data["left"][i], data["top"][i], data["width"][i], data["height"][i]
        boxes.append({
            "text": txt,
            "conf": max(0.1, conf / 100.0),
            "x0": x,
            "y0": y,
            "cy": y + h / 2.0,
            "h": h,
        })
    return [(r["text"], r["conf"]) for r in group_boxes_into_rows(boxes)]


# ==========================================================================
# Local Pillow/NumPy Table Row Segmenter + Mark Analyzer (Offline Fallback)
# ==========================================================================

def analyze_image_table_fallback(binary: np.ndarray, db_students: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], List[str]]:
    """
    When PaddleOCR/EasyOCR/Tesseract are not installed in Python, performs real
    image preprocessing, horizontal projection row segmentation, and mark-column
    geometric classification (P / A / tick / cross). Clearly flags rows for teacher
    verification since neural text OCR is not yet installed.
    """
    h, w = binary.shape
    warnings = [
        "PaddleOCR/EasyOCR/Tesseract is not installed in this Python environment yet. "
        "Used built-in Pillow+NumPy table row & mark detector. Install full OCR via "
        "'pip install paddlepaddle paddleocr opencv-python-headless' for automatic handwritten/printed name reading."
    ]
    # Remove full-width horizontal grid lines for projection segmentation
    row_sum = binary.sum(axis=1)
    non_line = row_sum < (w * 0.55)
    clean_bin = binary.copy()
    clean_bin[~non_line, :] = 0

    # Find horizontal ink bands (table rows)
    band_proj = clean_bin.sum(axis=1)
    threshold = max(8, int(w * 0.012))
    in_band = False
    bands: List[Tuple[int, int]] = []
    start = 0
    for y in range(h):
        if band_proj[y] > threshold and not in_band:
            in_band = True
            start = y
        elif band_proj[y] <= threshold and in_band:
            in_band = False
            if y - start >= 12:
                bands.append((start, y))
    if in_band and h - start >= 12:
        bands.append((start, h))

    # Ignore top header bands (typically first 2–3 bands if tall/dense title)
    data_bands = bands
    if len(bands) > len(db_students) + 1:
        data_bands = bands[len(bands) - len(db_students):]
    elif len(bands) >= 3:
        # Skip obvious title + table header row
        data_bands = bands[2:]

    # Rightmost ~20% of image is usually the Status/Attendance column
    mark_x0 = int(w * 0.78)
    mark_x1 = int(w * 0.98)

    rows_out: List[Dict[str, Any]] = []
    for idx, (y0, y1) in enumerate(data_bands):
        pad = 3
        patch = clean_bin[max(0, y0 - pad):min(h, y1 + pad), mark_x0:mark_x1]
        status, m_conf, m_note = classify_mark_patch(patch)
        # Never guess student name without neural OCR — keep row explicitly uncertain
        rows_out.append({
            "rawLine": f"Detected Row {idx + 1} (y={y0}–{y1}px)",
            "extractedRollNo": "",
            "extractedName": f"Row {idx + 1} — Install PaddleOCR to auto-read name",
            "extractedMark": status if status != "UNCERTAIN" else "?",
            "extractedStatus": status,
            "markConfidence": m_conf,
            "nameConfidence": 25.0,
            "markNote": m_note,
        })

    return rows_out, warnings


# ==========================================================================
# Main Processing Entrypoint
# ==========================================================================

def process_attendance_sheet(file_path: str, db_students: List[Dict[str, Any]]) -> Dict[str, Any]:
    path = Path(file_path)
    if not path.exists():
        return {"ok": False, "error": f"File not found: {file_path}"}

    ext = path.suffix.lower()
    engines = detect_engines()
    warnings: List[str] = []
    parsed_rows: List[Dict[str, Any]] = []
    engine_used = "unknown"
    raw_lines: List[str] = []

    try:
        if ext == ".pdf":
            # 1. Try digital PDF text extraction first (100% accurate for digital PDFs!)
            pdf_lines = extract_text_lines_from_pdf(str(path))
            if pdf_lines:
                engine_used = "pymupdf" if HAS_FITZ else ("pypdf" if HAS_PYPDF else "builtin-pdf-text-parser")
                for ln, cf in pdf_lines:
                    raw_lines.append(ln)
                    parsed = parse_line_into_fields(ln)
                    if parsed:
                        parsed["nameConfidence"] = cf
                        parsed_rows.append(parsed)
            # 2. If scanned PDF (no embedded text), convert pages to images & OCR
            if not parsed_rows and HAS_FITZ:
                import tempfile
                with tempfile.TemporaryDirectory() as td:
                    imgs = render_pdf_to_images(str(path), td)
                    for img_p in imgs:
                        sub = _process_image_file(img_p, db_students, warnings)
                        engine_used = sub["engine"]
                        parsed_rows.extend(sub["parsed_rows"])
                        raw_lines.extend(sub["raw_lines"])
            elif not parsed_rows:
                warnings.append("PDF appears to be scanned (no selectable text found) and PyMuPDF is not installed to rasterize pages.")
                engine_used = "builtin-pdf-text-parser"
        elif ext in (".jpg", ".jpeg", ".png"):
            sub = _process_image_file(str(path), db_students, warnings)
            engine_used = sub["engine"]
            parsed_rows = sub["parsed_rows"]
            raw_lines = sub["raw_lines"]
        else:
            return {"ok": False, "error": f"Unsupported file format: {ext}. Allowed: JPG, JPEG, PNG, PDF."}

        # Fuzzy match against database students
        matched_rows = match_students(parsed_rows, db_students)

        # Compute pre-verification stats (for teacher preview only — NOT saved yet)
        present_est = sum(1 for r in matched_rows if r["status"] == "P")
        absent_est = sum(1 for r in matched_rows if r["status"] == "A")
        uncertain_cnt = sum(1 for r in matched_rows if r["needsReview"] or r["status"] == "UNCERTAIN")

        # Identify DB students not detected anywhere on the sheet
        found_ids = {r["studentId"] for r in matched_rows if r.get("studentId")}
        missing_students = [
            {"id": st["id"], "rollNo": st["rollNo"], "name": st["name"]}
            for st in db_students
            if st["id"] not in found_ids
        ]

        return {
            "ok": True,
            "file": path.name,
            "engine": engine_used,
            "enginesAvailable": engines,
            "warnings": warnings,
            "rawLinesCount": len(raw_lines),
            "rows": matched_rows,
            "missingStudents": missing_students,
            "previewCounts": {
                "extractedRows": len(matched_rows),
                "estimatedPresent": present_est,
                "estimatedAbsent": absent_est,
                "needsReview": uncertain_cnt,
                "missingFromSheet": len(missing_students),
            },
        }
    except Exception as exc:
        return {"ok": False, "error": str(exc), "engine": engine_used}


def _process_image_file(img_path: str, db_students: List[Dict[str, Any]], warnings: List[str]) -> Dict[str, Any]:
    rgb, binary = preprocess_image(img_path)
    raw_lines: List[str] = []
    parsed_rows: List[Dict[str, Any]] = []
    engine_used = "pillow-table-analyzer"

    # Try PaddleOCR -> EasyOCR -> Tesseract in order
    ocr_lines: List[Tuple[str, float]] = []
    if HAS_PADDLE:
        try:
            ocr_lines = run_paddle_ocr(img_path)
            engine_used = "paddleocr"
        except Exception as e:
            warnings.append(f"PaddleOCR runtime error ({e}); trying fallback.")
    if not ocr_lines and HAS_EASYOCR:
        try:
            ocr_lines = run_easyocr(img_path)
            engine_used = "easyocr"
        except Exception as e:
            warnings.append(f"EasyOCR runtime error ({e}); trying fallback.")
    if not ocr_lines and HAS_TESSERACT:
        try:
            ocr_lines = run_tesseract(img_path)
            engine_used = "tesseract"
        except Exception as e:
            warnings.append(f"Tesseract runtime error ({e}); trying fallback.")

    if ocr_lines:
        for ln, cf in ocr_lines:
            raw_lines.append(ln)
            p = parse_line_into_fields(ln)
            if p:
                p["nameConfidence"] = cf
                parsed_rows.append(p)
        return {"engine": engine_used, "parsed_rows": parsed_rows, "raw_lines": raw_lines}

    # Offline fallback: Pillow + NumPy table row & mark shape analyzer
    fb_rows, fb_warnings = analyze_image_table_fallback(binary, db_students)
    warnings.extend(fb_warnings)
    return {
        "engine": "pillow-table-analyzer",
        "parsed_rows": fb_rows,
        "raw_lines": [r["rawLine"] for r in fb_rows],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="CampusPulse Smart Attendance OCR Processor")
    parser.add_argument("--check-engines", action="store_true", help="Report available OCR engines as JSON")
    parser.add_argument("--file", help="Path to uploaded attendance sheet (JPG/JPEG/PNG/PDF)")
    parser.add_argument("--students", help="Path to JSON file containing DB student records")
    args = parser.parse_args()

    if args.check_engines:
        print(json.dumps({"ok": True, "engines": detect_engines()}))
        return

    if not args.file or not args.students:
        print(json.dumps({"ok": False, "error": "Missing --file or --students argument"}))
        sys.exit(1)

    students = json.loads(Path(args.students).read_text(encoding="utf-8"))
    result = process_attendance_sheet(args.file, students)
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
