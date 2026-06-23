import json
from pathlib import Path

import openpyxl


def sql_str(v: str) -> str:
    return "'" + v.replace("'", "''") + "'"


def main() -> None:
    workbook_path = Path("BACKHOE BUCKETS, CWS, AND SP.xlsx")
    wb = openpyxl.load_workbook(workbook_path)
    ws = wb.active

    rows_410: list[tuple[str, str | None]] = []
    rows_710: list[tuple[str, str | None]] = []

    for r in range(1, ws.max_row + 1):
        v410 = ws.cell(r, 1).value
        note_410 = ws.cell(r, 3).value
        if isinstance(v410, str) and v410.strip().startswith("410-"):
            note = None if note_410 in (None, "") else str(note_410).strip()
            rows_410.append((v410.strip(), note))

        v710 = ws.cell(r, 5).value
        note_710 = ws.cell(r, 7).value
        if isinstance(v710, str) and v710.strip().startswith("710-"):
            note = None if note_710 in (None, "") else str(note_710).strip()
            rows_710.append((v710.strip(), note))

    def values(rows: list[tuple[str, str | None]]) -> str:
        parts: list[str] = []
        for eqpt_no, note in rows:
            parts.append(
                f"({sql_str(eqpt_no)}, {'NULL' if note is None else sql_str(note)})"
            )
        return ",\n    ".join(parts)

    sql = f"""\
-- Idempotent backhoe bucket inventory seed (generated from {workbook_path.name})

INSERT INTO public.equipment_categories (name)
VALUES ('410 Buckets/Wheels'), ('710 Buckets/Wheels')
ON CONFLICT (name) DO NOTHING;

WITH cat_410 AS (
  SELECT id FROM public.equipment_categories WHERE name = '410 Buckets/Wheels'
),
cat_710 AS (
  SELECT id FROM public.equipment_categories WHERE name = '710 Buckets/Wheels'
),
src_410(eqpt_no, note) AS (
  VALUES
    {values(rows_410)}
),
src_710(eqpt_no, note) AS (
  VALUES
    {values(rows_710)}
)
INSERT INTO public.equipment (category_id, eqpt_no, notes)
SELECT (SELECT id FROM cat_410), s.eqpt_no, s.note
FROM src_410 s
WHERE NOT EXISTS (SELECT 1 FROM public.equipment e WHERE e.eqpt_no = s.eqpt_no)
UNION ALL
SELECT (SELECT id FROM cat_710), s.eqpt_no, s.note
FROM src_710 s
WHERE NOT EXISTS (SELECT 1 FROM public.equipment e WHERE e.eqpt_no = s.eqpt_no);
"""

    print(sql)
    # Helpful metadata (stderr-ish) for humans reading tool output
    print(
        json.dumps(
            {"410_count": len(rows_410), "710_count": len(rows_710)},
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
