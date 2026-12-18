#!/usr/bin/env python3
"""Rebuild the California 2025-26 handbook/suspension research join.

Raw CDE files stay outside the repository. DATA_DIR may point to another copy.
Only Python's standard library is required.
"""
from __future__ import annotations

import csv
import json
import math
import os
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = Path(os.environ.get("DATA_DIR", "data")) / "suspension-study"
YEAR = "2025-26"
RATE = "Unduplicated Count of Students Suspended (Defiance-Only)"
ENROLL = "CumulativeEnrollment"


def number(value):
    if value is None or str(value).strip() in ("", "*", "-", "N/A"):
        return None
    try:
        return float(str(value).replace(",", ""))
    except ValueError:
        return None


def cds(row):
    return str(row["CountyCode"]).zfill(2) + str(row["DistrictCode"]).zfill(5) + str(row["SchoolCode"]).zfill(7)


def read_tsv(path):
    with open(path, encoding="cp1252", newline="") as f:
        return list(csv.DictReader(f, delimiter="\t"))


def xlsx_rows(path, sheet_no=2):
    """Read a simple CDE XLSX worksheet using the standard library."""
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            shared = ["".join(t.text or "" for t in si.findall(".//m:t", ns)) for si in root.findall("m:si", ns)]
        root = ET.fromstring(z.read(f"xl/worksheets/sheet{sheet_no}.xml"))
        out = []
        for row in root.findall(".//m:sheetData/m:row", ns):
            values = []
            for cell in row.findall("m:c", ns):
                v = cell.find("m:v", ns)
                value = v.text if v is not None else ""
                if cell.get("t") == "s" and value:
                    value = shared[int(value)]
                elif cell.get("t") == "inlineStr":
                    value = "".join(t.text or "" for t in cell.findall(".//m:t", ns))
                values.append(value)
            out.append(values)
    return out


def race_data(rows):
    # CDE does not suppress race/ethnicity groups. An omitted group row is zero
    # only when reported groups reconcile to TA total; explicit '*' stays missing.
    final = {}
    codes = {"RE_A": "asian", "RE_B": "black", "RE_D": "notReported", "RE_F": "filipino", "RE_H": "hispanic", "RE_I": "americanIndian", "RE_P": "pacificIslander", "RE_T": "twoOrMore", "RE_W": "white"}
    for row in rows:
        if row.get("AggregateLevel") != "S" or row.get("AcademicYear") != YEAR:
            continue
        key = cds(row); cat = row.get("ReportingCategory")
        if cat == "TA":
            final.setdefault(key, {})["enrollment"] = number(row.get("TOTAL_ENR"))
            final[key].setdefault("_raceRows", False)
            for group in codes.values(): final[key].setdefault(group, 0.0)
        elif cat in codes:
            final.setdefault(key, {})["_raceRows"] = True
            final[key][codes[cat]] = number(row.get("TOTAL_ENR"))
    for value in final.values():
        total = value.get("enrollment")
        observed = [value.get(group) for group in codes.values()]
        if not value.get("_raceRows") or total is None or any(v is None for v in observed) or sum(observed) != total:
            for group in codes.values(): value[group] = None
        value.pop("_raceRows", None)
    return final


def study_rows(handbooks, suspension, frpm, race, schools):
    """Join by 14-digit CDS; exported for made-up-row unit tests."""
    susp = {r["cds"]: r for r in suspension}
    pov = {r["cds"]: r for r in frpm}
    out = []
    for h in handbooks:
        if not h.get("eligible", True):
            continue
        key = h["cds"]
        s, p, sch = susp.get(key), pov.get(key), schools.get(key)
        if not (s and sch):
            continue
        n = number(s.get("count")); denominator = number(s.get("enrollment"))
        if n is None or not denominator or denominator <= 0:
            continue
        r = race.get(key, {})
        total = r.get("enrollment")
        shares = {}
        for group in ("asian", "black", "americanIndian", "filipino", "hispanic", "pacificIslander", "twoOrMore", "notReported", "white"):
            count = r.get(group)
            shares[group] = count / total if count is not None and total else None
        out.append({"cds": key, "district": key[:7], "flag": int(h["clear"]), "rate": n / denominator * 100,
                    "defianceStudents": int(n), "enrollment": denominator, "gradeSpan": sch["high"] - sch["low"],
                    "frpmShare": p.get("frpmShare") if p else None, "raceShares": shares})
    return out


def inverse(a):
    n = len(a); m = [list(map(float, row)) + [float(i == j) for j in range(n)] for i, row in enumerate(a)]
    for col in range(n):
        pivot = max(range(col, n), key=lambda r: abs(m[r][col]))
        if abs(m[pivot][col]) < 1e-10: raise ValueError("singular design matrix")
        m[col], m[pivot] = m[pivot], m[col]
        div = m[col][col]; m[col] = [x / div for x in m[col]]
        for r in range(n):
            if r != col:
                factor = m[r][col]; m[r] = [x - factor * y for x, y in zip(m[r], m[col])]
    return [row[n:] for row in m]


def regression(rows, district_fixed_effects=False, clustered=False):
    """OLS + optional district fixed effects and CR1 district-clustered covariance."""
    if not rows: return {"n": 0, "estimable": False, "reason": "no complete rows"}
    grouped_flags = {}
    for r in rows: grouped_flags.setdefault(r["district"], set()).add(r["flag"])
    clusters_with_both = sum(flags == {0, 1} for flags in grouped_flags.values())
    if clustered and clusters_with_both < 2:
        return {"n": len(rows), "clusters": len(grouped_flags), "districtsWithBothGroups": clusters_with_both,
                "estimable": False, "reason": "district-clustered inference is not supported: fewer than two districts contain both handbook groups"}
    control_names = ["logEnrollment", "gradeSpan", "frpmShare", "asian", "black", "americanIndian", "filipino", "hispanic", "pacificIslander", "twoOrMore", "notReported"]
    districts = sorted({r["district"] for r in rows}) if district_fixed_effects else []
    # Leave first district out as reference.
    names = ["intercept", "clearHandbook"] + control_names + ["district:" + d for d in districts[1:]]
    X, y = [], []
    for r in rows:
        vals = [1.0, float(r["flag"]), math.log(max(1, r["enrollment"])), float(r["gradeSpan"]), r["frpmShare"]]
        vals += [r["raceShares"][k] for k in control_names[3:]]
        vals += [float(r["district"] == d) for d in districts[1:]]
        X.append(vals); y.append(float(r["rate"]))
    try:
        xtx = [[sum(x[i] * x[j] for x in X) for j in range(len(names))] for i in range(len(names))]
        inv = inverse(xtx)
    except ValueError as e:
        return {"n": len(rows), "estimable": False, "reason": str(e), "clusters": len({r['district'] for r in rows})}
    xty = [sum(x[i] * yy for x, yy in zip(X, y)) for i in range(len(names))]
    beta = [sum(inv[i][j] * xty[j] for j in range(len(names))) for i in range(len(names))]
    residual = [yy - sum(a * b for a, b in zip(x, beta)) for x, yy in zip(X, y)]
    if clustered:
        meat = [[0.0] * len(names) for _ in names]
        for district in {r["district"] for r in rows}:
            score = [sum(X[k][j] * residual[k] for k, r in enumerate(rows) if r["district"] == district) for j in range(len(names))]
            for i in range(len(names)):
                for j in range(len(names)): meat[i][j] += score[i] * score[j]
        cov = [[sum(inv[i][a] * meat[a][b] * inv[b][j] for a in range(len(names)) for b in range(len(names))) for j in range(len(names))] for i in range(len(names))]
        g = len({r["district"] for r in rows}); n = len(rows); k = len(names)
        correction = (g / (g - 1)) * ((n - 1) / (n - k)) if g > 1 and n > k else 1
        se = math.sqrt(max(0, cov[1][1] * correction))
    else:
        rss = sum(e * e for e in residual); sigma = rss / max(1, len(rows) - len(names))
        se = math.sqrt(max(0, inv[1][1] * sigma))
    return {"n": len(rows), "clusters": len({r["district"] for r in rows}), "estimable": True,
            "effectPer100": beta[1], "ci95": [beta[1] - 1.96 * se, beta[1] + 1.96 * se], "se": se, "parameters": names}


def load_inputs():
    susp_rows = read_tsv(DATA / "suspension26.txt")
    suspension = []
    for r in susp_rows:
        if r.get("AcademicYear") == YEAR and r.get("AggregateLevel") == "S" and r.get("ReportingCategory") == "TA":
            suspension.append({"cds": cds(r), "count": r.get(RATE), "enrollment": r.get(ENROLL)})
    enrollment_rows = read_tsv(DATA / "cdenroll2526.txt")
    race = race_data(enrollment_rows)
    xrows = xlsx_rows(DATA / "frpm2526.xlsx", 2)
    header = [re.sub(r"\s+", " ", s).strip() for s in xrows[1]]
    frpm = []
    for vals in xrows[2:]:
        if len(vals) < len(header): continue
        r = dict(zip(header, vals))
        if r.get("Academic Year") != "2025-2026" or r.get("CALPADS Fall 1 Certification Status") != "Y": continue
        key = str(r.get("County Code", "")).zfill(2) + str(r.get("District Code", "")).zfill(5) + str(r.get("School Code", "")).zfill(7)
        low, high = r.get("Low Grade", ""), r.get("High Grade", "")
        def grade(v): return -1 if v in ("TK", "P", "PK") else (0 if v in ("K", "KN") else int(v))
        try: lo, hi = grade(low), grade(high)
        except (ValueError, TypeError): continue
        if hi > 5: continue
        frpm.append({"cds": key, "frpmShare": number(r.get("Percent (%) Eligible FRPM (K-12)"))})
    handbook_rows = []
    schools = {s["cds"]: s for s in json.loads((ROOT / "public-data/live/schools.json").read_text())}
    for p in (ROOT / "public-data/live/results").glob("*.json"):
        d = json.loads(p.read_text()); key = d.get("cds"); sch = schools.get(key)
        if not sch: continue
        try:
            low = -1 if sch["gradeLow"] in ("TK", "P", "PK") else (0 if sch["gradeLow"] in ("K", "KN") else int(sch["gradeLow"]))
            high = int(sch["gradeHigh"])
        except (KeyError, ValueError, TypeError): continue
        if high > 5: continue
        docs = [x for x in d.get("docs", []) if x.get("schoolYear") == YEAR and x.get("textStatus") == "ok"]
        if not docs: continue
        ids = {x.get("id") for x in docs}
        findings = [f for f in d.get("findings", []) if f.get("ruleId") == "defiance-suspension" and f.get("docId") in ids and f.get("schoolYear") == YEAR]
        clear = any(f.get("level") == "clear" for f in findings)
        handbook_rows.append({"cds": key, "clear": clear, "eligible": clear or not findings})
    return handbook_rows, suspension, frpm, race, schools


def main():
    handbooks, suspension, frpm, race, schools = load_inputs()
    usable_schools = {k: {"low": -1 if s.get("gradeLow") == "TK" else (0 if s.get("gradeLow") == "K" else int(s.get("gradeLow", -1))), "high": int(s.get("gradeHigh", -1))} for k, s in schools.items() if str(s.get("gradeHigh", "")).isdigit() and int(s["gradeHigh"]) <= 5}
    # Use matching-year suspension enrollment, independently from Census Day enrollment.
    joined = study_rows(handbooks, suspension, frpm, race, usable_schools)
    # Complete-case demographic set for the requested adjusted model.
    race_fields = ("asian", "black", "americanIndian", "filipino", "hispanic", "pacificIslander", "twoOrMore", "notReported", "white")
    complete = [r for r in joined if r["frpmShare"] is not None and all(r["raceShares"][k] is not None for k in race_fields)]
    group = {}
    for label, flag in (("clear", 1), ("noClear", 0)):
        vals = [r["rate"] for r in joined if r["flag"] == flag]
        group["clearFinding" if flag else "noDefianceFinding"] = {"n": len(vals), "meanDefianceSuspensionsPer100": sum(vals) / len(vals) if vals else None}
    eligible = [x for x in handbooks if x.get("eligible", True)]
    susp_by_school = {r["cds"]: r for r in suspension}
    treatment_districts = {r["district"] for r in complete if r["flag"]}
    districts_with_both = {d for d in {r["district"] for r in complete} if {r["flag"] for r in complete if r["district"] == d} == {0, 1}}
    output = {"year": YEAR, "handbookSchoolsRead": len(handbooks), "clearFindingSchools": sum(bool(x["clear"]) for x in handbooks),
              "noDefianceFindingSchools": sum(x.get("eligible", True) and not x["clear"] for x in handbooks),
              "eligibleHandbookSchools": sum(x.get("eligible", True) for x in handbooks),
              "ambiguousFindingSchoolsExcluded": sum(not x.get("eligible", True) for x in handbooks),
              "exactCDSMatches": sum(x["cds"] in susp_by_school for x in eligible),
              "noExactCDSMatch": sum(x["cds"] not in susp_by_school for x in eligible),
              "matchedWithObservedDefianceCount": len(joined), "matchedWithFRPM": sum(r["frpmShare"] is not None for r in joined),
              "completeCaseN": len(complete), "groups": group,
              "olsDistrictFixedEffects": regression(complete, district_fixed_effects=True, clustered=False),
              "districtClusteredDistrictFixedEffects": regression(complete, district_fixed_effects=True, clustered=True),
              "treatmentDistricts": len(treatment_districts), "districtsWithBothGroups": len(districts_with_both),
              "limitations": ["CDE suspension counts are school-level and include TK where offered, so a K–5-only outcome cannot be isolated", "district-clustered inference is not supported with only one district containing both handbook groups", "Census Day race groups must reconcile to the reported TA enrollment total; explicit suppressed values stay missing"]}
    out = ROOT / "research/suspension/results.json"; out.parent.mkdir(parents=True, exist_ok=True); out.write_text(json.dumps(output, indent=2) + "\n")
    print(json.dumps(output, indent=2))


if __name__ == "__main__": main()
