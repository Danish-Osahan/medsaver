#!/usr/bin/env python3
"""Build data/sources/nppa_ceiling_prices.json from parsed NPPA rows + later revisions.

Usage: python3 scripts/nppa/build_json.py <built.json> [out.json]
<built.json> is produced by parse_nppa.py + build_comp.py (see refresh-nppa.sh).
"""
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = {
    "nlem2022": dict(so="1575(E)", url="https://nppa.gov.in/storage/uploads/tender/0fd8be342c35d5a46a13b281cadc5e4f.pdf", label="NLEM 2022 (S.O. 1575(E), WPI revision)"),
    "nlem2015": dict(so="1581(E)", url="https://nppa.gov.in/storage/uploads/tender/0d883ca9b600c8a13cec452376176fc4.pdf", label="NLEM 2015 (S.O. 1581(E), WPI revision)"),
    "nlem2011": dict(so="1582(E)", url="https://nppa.gov.in/storage/uploads/tender/99a121ab98c1267e155d9cdbac87a654.pdf", label="NLEM 2011 (S.O. 1582(E), WPI revision)"),
}

def main():
    built = json.load(open(sys.argv[1]))
    out_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, "data", "sources", "nppa_ceiling_prices.json")
    revisions = json.load(open(os.path.join(ROOT, "data", "sources", "nppa_revisions.json")))
    if not any(r["source"] == "nlem2011" and r["sl"] == 1 for r in built):
        built.append(dict(source="nlem2011", sl=1, medicine="Acetyl Salicylic Acid", dosage="Tablet 300mg", unit="1 Tablet", price="0.28", comp="Acetyl Salicylic Acid 300mg"))
    out = []
    for x in sorted(built, key=lambda x: (x["source"], x["sl"])):
        s = SRC[x["source"]]
        out.append(dict(
            sourceList=x["source"], listLabel=s["label"], slNo=x["sl"],
            formulation=x["medicine"], dosageAndStrength=" ".join((x["dosage"] + " " + x["unit"]).split()),
            compositionText=x["comp"], ceilingPrice=float(str(x["price"]).replace(",", "")),
            notificationSo=s["so"], notificationDate="2026-03-25", effectiveFrom="2026-04-01",
            sourceUrl=s["url"], revision=None))
    applied = 0
    for rv in revisions:
        m = [r for r in out if r["sourceList"] == rv["sourceList"] and r["slNo"] == rv["slNo"]]
        if len(m) != 1:
            print("WARNING: revision target not found", rv, file=sys.stderr)
            continue
        r = m[0]
        r["revision"] = dict(previousPrice=r["ceilingPrice"], previousSo=r["notificationSo"], note=rv["note"])
        r.update(ceilingPrice=rv["ceilingPrice"], notificationSo=rv["notificationSo"], notificationDate=rv["notificationDate"], sourceUrl=rv["sourceUrl"])
        applied += 1
    json.dump(out, open(out_path, "w"), indent=1, ensure_ascii=False)
    print("wrote %d rows (%d revisions applied) to %s" % (len(out), applied, out_path))

if __name__ == "__main__":
    main()
