#!/usr/bin/env bash
set -euo pipefail

# Downloads the Indian Medicine Dataset (MIT license on GitHub) and trims prose columns
# into a compact gzipped CSV at data/sources/indian_medicines.csv.gz (~6 MB).
# Source: https://github.com/junioralive/Indian-Medicine-Dataset

TMP_CSV="/tmp/updated_indian_medicine_data.csv"
OUT_GZ="$(dirname "$0")/../data/sources/indian_medicines.csv.gz"

echo "Downloading updated_indian_medicine_data.csv..."
curl -fsSL "https://raw.githubusercontent.com/junioralive/Indian-Medicine-Dataset/main/DATA/updated_indian_medicine_data.csv" -o "$TMP_CSV"

node -e '
  const fs = require("fs");
  const zlib = require("zlib");
  const { parse } = require("csv-parse/sync");
  const raw = fs.readFileSync(process.argv[1], "utf8");
  const rows = parse(raw, { columns: true, skip_empty_lines: true, relax_quotes: true, relax_column_count: true });
  const active = rows.filter(r => String(r.Is_discontinued).toUpperCase() !== "TRUE" && parseFloat(r.price) > 0);
  const cols = ["id","name","price","manufacturer_name","type","pack_size_label","salt_composition","short_composition1","short_composition2"];
  const esc = (v) => {
    const s = String(v ?? "").replace(/\r?\n/g, " ").trim();
    return s.includes(",") || s.includes("\"") ? "\"" + s.replace(/"/g, "\"\"") + "\"" : s;
  };
  const out = [cols.join(",")];
  for (const r of active) out.push(cols.map(c => esc(r[c])).join(","));
  const gz = zlib.gzipSync(Buffer.from(out.join("\n") + "\n", "utf8"), { level: 9 });
  fs.writeFileSync(process.argv[2], gz);
  console.log("Wrote", process.argv[2], active.length, "active rows,", (gz.length / 1024 / 1024).toFixed(2), "MB");
' "$TMP_CSV" "$OUT_GZ"
rm -f "$TMP_CSV"
