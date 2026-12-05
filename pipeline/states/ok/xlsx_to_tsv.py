#!/usr/bin/env python3
"""Keep only public directory fields needed by the importer; discard staff, contact and address data."""
import sys
import zipfile
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def workbook_rows(filename):
    with zipfile.ZipFile(filename) as archive:
        if "xl/sharedStrings.xml" in archive.namelist():
            shared_root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            shared = ["".join(t.text or "" for t in si.findall(".//m:t", NS)) for si in shared_root.findall("m:si", NS)]
        else:
            shared = []
        root = ET.fromstring(archive.read("xl/worksheets/sheet1.xml"))
        for row in root.findall(".//m:row", NS):
            values = {}
            for cell in row.findall("m:c", NS):
                ref = cell.get("r", "")
                col = "".join(c for c in ref if c.isalpha())
                value = cell.find("m:v", NS)
                text = value.text if value is not None else ""
                if cell.get("t") == "s" and text:
                    text = shared[int(text)]
                elif cell.get("t") == "inlineStr":
                    text = "".join(t.text or "" for t in cell.findall(".//m:t", NS))
                values[col] = text.strip()
            yield values


def write_tsv(rows, columns):
    for row in rows:
        print("\t".join(row.get(column, "").replace("\t", " ").replace("\n", " ") for column in columns))


def safe_website(raw):
    candidate = raw if "://" in raw else f"https://{raw}"
    parsed = urlsplit(candidate)
    return "" if parsed.username or parsed.password else raw


def main():
    if len(sys.argv) != 4:
        raise SystemExit("usage: xlsx_to_tsv.py school|district INPUT.xlsx OUTPUT.tsv")
    kind, source, output = sys.argv[1:]
    if kind not in {"school", "district"}:
        raise SystemExit("kind must be school or district")
    rows = list(workbook_rows(source))
    with open(output, "w", encoding="utf-8", newline="") as out:
        old_stdout = sys.stdout
        sys.stdout = out
        if kind == "school":
            # Workbook row 4 is the header. Retain school identity, district key, city and grade span only.
            print("County Name\tCo/Dist Code\tSite Code\tSchool Site\tPhysical City\tGrades  (Low-High)")
            for row in rows[4:]:
                if row.get("D") and row.get("F"):
                    write_tsv([{"A": row.get("A", ""), "D": row.get("D", ""), "E": row.get("E", ""), "F": row.get("F", ""), "S": row.get("S", ""), "V": row.get("V", "")}], ["A", "D", "E", "F", "S", "V"])
        else:
            # Workbook row 5 is the header; omit all staff, contact and address columns.
            print("County Name\tCode\tDistrict Name\tPhysical City\tWeb Site URL")
            for row in rows[5:]:
                if row.get("C") and row.get("E"):
                    write_tsv([{"B": row.get("B", ""), "C": row.get("C", ""), "E": row.get("E", ""), "F": row.get("F", ""), "P": safe_website(row.get("P", ""))}], ["B", "C", "E", "F", "P"])
        sys.stdout = old_stdout


if __name__ == "__main__":
    main()
