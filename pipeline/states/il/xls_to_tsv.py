# One-time converter: ISBE "Directory of Educational Entities" (.xls) → TSV of sheet "1 Public Dist & Sch".
# Keeps only non-personal columns (no administrator names, phones or street addresses).
# Usage (needs xlrd 2.0.1 in a throwaway venv):  python -I pipeline/states/il/xls_to_tsv.py <in.xls> <out.tsv>
import sys

import xlrd

SHEET = "1 Public Dist & Sch"
KEEP = ["CountyName", "RecType", "Region-2\nCounty-3\nDistrict-4", "Type", "School", "FacilityName",
        "City", "GradeServed", "NCES ID", "Website", "LastUpdated"]
OUT_NAMES = {"Region-2\nCounty-3\nDistrict-4": "RCD"}


def main(src: str, dst: str) -> None:
    sheet = xlrd.open_workbook(src).sheet_by_name(SHEET)
    header = [str(c.value) for c in sheet.row(0)]
    missing = [k for k in KEEP if k not in header]
    if missing:
        sys.exit(f"missing columns: {missing}")
    idx = [header.index(k) for k in KEEP]
    with open(dst, "w", encoding="utf-8") as f:
        f.write("\t".join(OUT_NAMES.get(k, k) for k in KEEP) + "\n")
        for r in range(1, sheet.nrows):
            row = sheet.row(r)
            f.write("\t".join(str(row[i].value).replace("\t", " ").replace("\n", " ").strip() for i in idx) + "\n")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
