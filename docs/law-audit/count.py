"""Law audit, step 3: for each mismatch, count the published findings and handbooks it touches.
Reads public-data/live only (results, schools). Writes docs/law-audit/counts.json and docs/law-audit/drop-ids.json
(the finding ids per mismatch, fed to docs/law-audit/headline.ts). Changes no published data.
    python3 docs/law-audit/count.py
"""
import collections
import glob
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LIVE = os.path.join(ROOT, "public-data", "live")
OUT = os.path.join(ROOT, "docs", "law-audit")

GRADE = {"PK": -1, "TK": 0, "K": 0}


def grade(g):
    return GRADE.get(g, int(g) if g and g.isdigit() else None)


def load(state):
    sch_path = os.path.join(LIVE, "schools.json") if state == "CA" else os.path.join(LIVE, "states", "il", "schools.json")
    res_dir = os.path.join(LIVE, "results") if state == "CA" else os.path.join(LIVE, "states", "il", "results")
    schools = {s["cds"]: s for s in json.load(open(sch_path))}
    findings, docs = [], {}
    for p in sorted(glob.glob(os.path.join(res_dir, "*.json"))):
        r = json.load(open(p))
        findings += r["findings"]
        for d in r.get("docs", []):
            docs[d["id"]] = d
    return schools, findings, docs


# Hand-read defiance quotes (docs/LAW-AUDIT.md, step 3). Keyed by docId plus the quote's first words.
NOT_A_CONFLICT = {
    ("e89adab653453916", "SUSPENSION FOR UNRULY"): "heading of the EC 48900.1 notice: a parent may be asked to attend class after a teacher's class suspension",
    ("b45781373de3cc69", "if the suspension is for"): "EC 48900.1 notice (\"Parent Required to Attend Class\"), right after the EC 48910 teacher-suspension paragraph",
    ("7afb391794dd25ca", "If a parent is demonstrating"): "about a PARENT's behavior at a bus stop, leading to suspension from riding the bus, not school suspension",
}
UNCLEAR_BUS = {
    ("4c0318cfe93f1661", "Any student who engages"): "bus-conduct paragraph; \"suspension\" may mean bus riding, not school",
    ("f586c80a0bf437ee", "Any student who engages"): "same bus-conduct paragraph",
    ("4f11a9449e68bfc0", "Any student who engages"): "same, with \"removal from the bus transportation program\"",
    ("fd3250e02dd08414", "Any student who engages"): "same, with \"removal from the bus transportation program\"",
}
UNCLEAR_GENERAL = {
    ("01766fd3ff7eb469", "To give suspensions"): "administrator duties: suspensions when conduct \"threatens to disrupt the educational process\" (a general standard, not a list of grounds)",
    ("38e0febc02604c1b", "Give suspensions from one"): "same administrator-duties sentence",
    ("2dc7c575f9ab65fa", "Suspensions will be considered"): "general standard: \"disruptive and detrimental to the operation of the school\"",
    ("a1191e169e69c4e7", "Out of school suspensions"): "limits suspension to behavior \"disruptive and detrimental\" (a general standard)",
}


def tagged(f, table):
    return any(f["docId"] == doc and f["quote"].startswith(start) for (doc, start) in table)


def summary(rows):
    by_level = collections.Counter(f["level"] for f in rows)
    return {
        "findings": len(rows),
        "clear": by_level["clear"],
        "possible": by_level["possible"],
        "handbooks": len({f["docId"] for f in rows}),
        "handbooksWithClear": len({f["docId"] for f in rows if f["level"] == "clear"}),
        "schools": len({f["cds"] for f in rows}),
    }


def main():
    ca_s, ca_f, ca_docs = load("CA")
    il_s, il_f, il_docs = load("IL")
    recess = [f for f in ca_f if f["ruleId"] == "recess-punishment"]
    defiance = [f for f in ca_f if f["ruleId"] == "defiance-suspension"]
    lo = lambda f, s: grade(s[f["cds"]]["gradeLow"])  # noqa: E731
    hi = lambda f, s: grade(s[f["cds"]]["gradeHigh"])  # noqa: E731

    groups = {}
    # 49056(c)(2): K-6 only. A school whose lowest grade is 6 is covered only for grade 6, and (c)(2)(C) removes grade 6
    # of a middle school (or a 6-12 school) when those pupils get PE under 51222.
    groups["recess: school has no grade below 6"] = [f for f in recess if lo(f, ca_s) >= 6]
    groups["recess: grade 6 is the only covered grade"] = [f for f in recess if lo(f, ca_s) == 6 and hi(f, ca_s) >= 6]
    # 49056(c)(2)(B): at a K-8 / K-12 school the rule covers only K-6 recess. Counted only; needs reading.
    groups["recess: school also has grades above 6 (rule covers its K-6 recess only)"] = [
        f for f in recess if lo(f, ca_s) < 6 and hi(f, ca_s) > 6
    ]
    groups["recess: handbook year before 2024-25 or unknown"] = [
        f for f in recess if not f.get("schoolYear") or f["schoolYear"] < "2024-25"
    ]
    groups["defiance: grades 9-12 school, handbook year before 2024-25 or unknown"] = [
        f for f in defiance if hi(f, ca_s) >= 9 and (not f.get("schoolYear") or f["schoolYear"] < "2024-25")
    ]
    groups["defiance: not a school suspension for defiance (hand-read)"] = [f for f in defiance if tagged(f, NOT_A_CONFLICT)]
    groups["defiance: bus paragraph, school or bus suspension unclear (hand-read)"] = [f for f in defiance if tagged(f, UNCLEAR_BUS)]
    groups["defiance: general suspension standard, not a list of grounds (hand-read)"] = [f for f in defiance if tagged(f, UNCLEAR_GENERAL)]
    groups["illinois: handbook year before 2025-26 (card starts 2025-26; rule in force since 2021)"] = [
        f for f in il_f if not f.get("schoolYear") or f["schoolYear"] < "2025-26"
    ]

    bands = collections.Counter()
    for f in defiance:
        if f["level"] != "clear":
            continue
        low, high = lo(f, ca_s), hi(f, ca_s)
        band = "+".join(b for b, (a, z) in {"K-5": (0, 5), "6-8": (6, 8), "9-12": (9, 12)}.items() if low <= z and high >= a)
        bands[band] += 1

    il_old_docs = sorted({d for d, doc in il_docs.items() if doc.get("schoolYear") and doc["schoolYear"] < "2025-26"})
    counts = {name: {**summary(rows), "ids": sorted(f["id"] for f in rows)} for name, rows in groups.items()}
    out = {
        "readFrom": "public-data/live (results, schools), as on branch feat/law-audit from next 7b32419b4",
        "published": {"CA clear": sum(f["level"] == "clear" for f in ca_f), "IL clear": sum(f["level"] == "clear" for f in il_f)},
        "mismatches": counts,
        "defianceClearByGradeBand": dict(bands),
        "illinoisHandbooksBefore2025_26": {"count": len(il_old_docs), "docIds": il_old_docs},
        "handRead": {
            "notAConflict": {f"{k[0]} {k[1]}…": v for k, v in NOT_A_CONFLICT.items()},
            "unclearBus": {f"{k[0]} {k[1]}…": v for k, v in UNCLEAR_BUS.items()},
            "unclearGeneral": {f"{k[0]} {k[1]}…": v for k, v in UNCLEAR_GENERAL.items()},
        },
    }
    json.dump(out, open(os.path.join(OUT, "counts.json"), "w"), indent=2)
    clear_ids = lambda name: [f["id"] for f in groups[name] if f["level"] == "clear"]  # noqa: E731
    drops = {
        "recess grade-6-only schools": clear_ids("recess: grade 6 is the only covered grade"),
        "defiance not a conflict": clear_ids("defiance: not a school suspension for defiance (hand-read)"),
        "defiance bus unclear": clear_ids("defiance: bus paragraph, school or bus suspension unclear (hand-read)"),
        "defiance general standard": clear_ids("defiance: general suspension standard, not a list of grounds (hand-read)"),
    }
    drops["all CA mismatches together"] = sorted({i for ids in drops.values() for i in ids})
    json.dump(drops, open(os.path.join(OUT, "drop-ids.json"), "w"), indent=2)
    for name, c in counts.items():
        print(f"{c['findings']:4} findings ({c['clear']} clear, {c['possible']} possible) · {c['handbooks']} handbooks · {c['schools']} schools · {name}")
    print("defiance clear by band:", dict(bands))
    print("IL handbooks read with a year before 2025-26:", len(il_old_docs))
    for k, v in drops.items():
        print(f"drop set {k}: {len(v)} clear findings")


if __name__ == "__main__":
    main()
