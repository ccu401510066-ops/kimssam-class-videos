#!/usr/bin/env python3
"""從 source/冷麵班(2月班)課本1-6影片網址.xlsx 產生 src/data.json。

用法：python3 tools/gen_data.py
"""
import json
import re
import unicodedata
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "source" / "冷麵班(2月班)課本1-6影片網址.xlsx"
OUT = ROOT / "src" / "data.json"

COURSES = [
    ("b1", "初級1班"),
    ("b2", "初級2班"),
    ("b3", "中級1班"),
    ("b4", "中級2班"),
    ("b5", "高級1班"),
    ("b6", "高級2班"),
]

SECTION_RE = re.compile(r"^課本(\d+)第(.+?)課$")
CODE_RE = re.compile(r"^(\d+(?:-\d+)+(?:\(\d+\))?)\s*\.?\s*(.*)$")
NO_URL = ("(無)", "（無）", "無")


def norm(value) -> str:
    if value is None:
        return ""
    return unicodedata.normalize("NFC", str(value)).strip()


def split_code(title: str):
    m = CODE_RE.match(title)
    if m and m.group(2):
        return m.group(1), m.group(2).strip()
    return "", title


def make_item(key: str, row: int, a: str, b: str) -> dict:
    if b.startswith("http"):
        url, kind = b, "video"
    elif b in NO_URL:
        url, kind = None, "none"
    elif not b:
        url, kind = None, "empty"
    else:
        url, kind = None, "note"

    code, title = split_code(a)
    if kind == "note":
        title = f"{a}（{b}）"
    return {
        "id": f"{key}-r{row}",
        "code": code,
        "title": title,
        "url": url,
        "kind": kind,
    }


def is_item_row(a: str, b: str) -> bool:
    if not a or a == "標題":
        return False
    return b.startswith("http") or b in NO_URL or not b


def build():
    wb = openpyxl.load_workbook(SRC, data_only=True)
    courses = []
    for idx, (key, sheet_name) in enumerate(COURSES):
        ws = wb[sheet_name]
        course = {
            "id": key,
            "sheet": sheet_name,
            "book": f"課本{idx + 1}",
            "bookNo": idx + 1,
            "title": "",
            "classLabel": "",
            "rounds": [],
            "notes": [],
            "links": [],
            "sections": [],
        }
        current = None
        seen_section = False

        for r in range(1, ws.max_row + 1):
            a = norm(ws.cell(r, 1).value)
            b = norm(ws.cell(r, 2).value)
            if not a and not b:
                continue

            if a.startswith("📌"):
                note = {"text": a}
                if b.startswith("http"):
                    note["url"] = b
                    note["linkText"] = "購買連結"
                course["notes"].append(note)
                continue

            m = SECTION_RE.match(a)
            if m:
                seen_section = True
                current = {
                    "id": f"{key}-s{r}",
                    "title": a,
                    "roundLabel": b if (b and not b.startswith("http")) else "",
                    "items": [],
                }
                course["sections"].append(current)
                continue

            if not seen_section:
                # 課本標題列（第一列）
                if a and not course["title"] and not b:
                    course["title"] = a
                    continue

                if not is_item_row(a, b):
                    # 課本上方的說明、社團連結、輪次、班別等基本資料
                    if b.startswith("http"):
                        if "groups/" in b:
                            course["links"].append(
                                {"label": "Facebook 社團影片頁", "url": b}
                            )
                        elif "books.com.tw" in b:
                            course["links"].append(
                                {"label": "教科書購買連結（含電子書）", "url": b}
                            )
                    elif "\n" in b and "第一輪" in b:
                        course["rounds"] = [
                            x.strip() for x in b.split("\n") if x.strip()
                        ]
                    elif b.startswith("2月班"):
                        course["classLabel"] = b
                    continue

                # 第一個「課本N第X課」標題之前就有影片（初級1班的發音單元）
                if current is None or not current.get("preamble"):
                    current = {
                        "id": f"{key}-s0",
                        "title": "課前準備（發音）",
                        "roundLabel": "",
                        "items": [],
                        "preamble": True,
                    }
                    course["sections"].insert(0, current)
            else:
                if not a:
                    continue
                if a == "標題":
                    continue
                # 例：初級1班後段的「韓國語文能力測驗」「總複習총복습」等補充區塊
                if not b and not a[0].isdigit() and not a.startswith("("):
                    current = {
                        "id": f"{key}-s{r}",
                        "title": a,
                        "roundLabel": "",
                        "items": [],
                    }
                    course["sections"].append(current)
                    continue

            if current is None:
                continue
            current["items"].append(make_item(key, r, a, b))

        # 只留有內容的章節（高級2班第四課以後只有標題）
        for sec in course["sections"]:
            sec.pop("preamble", None)
        course["sections"] = [s for s in course["sections"] if s["items"]]
        course["videoCount"] = sum(
            1 for s in course["sections"] for it in s["items"] if it["url"]
        )
        course["itemCount"] = sum(len(s["items"]) for s in course["sections"])
        courses.append(course)

    data = {
        "title": "金老師的韓國語 冷麵班（2月班）",
        "subtitle": "課本 1–6 影片網址清單",
        "courses": courses,
    }
    OUT.write_text(
        json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    total_v = sum(c["videoCount"] for c in courses)
    print("wrote", OUT.relative_to(ROOT), "總影片", total_v)
    for c in courses:
        print(
            c["id"],
            c["sheet"],
            "章節",
            len(c["sections"]),
            "項目",
            c["itemCount"],
            "影片",
            c["videoCount"],
        )


if __name__ == "__main__":
    build()
