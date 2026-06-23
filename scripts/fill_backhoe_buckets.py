import argparse
from pathlib import Path

import openpyxl


def _upsert_sheet(workbook: openpyxl.Workbook, name: str) -> openpyxl.worksheet.worksheet.Worksheet:
    if name in workbook.sheetnames:
        ws = workbook[name]
        ws.delete_rows(1, ws.max_row)
        return ws
    return workbook.create_sheet(title=name)


def main() -> int:
    parser = argparse.ArgumentParser(description="Populate 410/710 Buckets/Wheels sheets from the source list.")
    parser.add_argument("--input", default="BACKHOE BUCKETS, CWS, AND SP.xlsx")
    parser.add_argument("--output", default="BACKHOE BUCKETS, CWS, AND SP_filled.xlsx")
    args = parser.parse_args()

    input_path = Path(args.input)
    output_path = Path(args.output)

    wb = openpyxl.load_workbook(input_path)
    source = wb.active  # expects Sheet1 with 410 in col A (+ optional note in C), 710 in col E (+ optional note in G)

    # Excel sheet titles cannot contain: : \ / ? * [ ]
    sheet_410 = _upsert_sheet(wb, "410 Buckets-Wheels")
    sheet_710 = _upsert_sheet(wb, "710 Buckets-Wheels")

    sheet_410.append(["Part Number", "Note"])
    sheet_710.append(["Part Number", "Note"])

    for row in range(1, source.max_row + 1):
        v410 = source.cell(row=row, column=1).value
        if isinstance(v410, str) and v410.strip().startswith("410-"):
            note = source.cell(row=row, column=3).value
            sheet_410.append([v410.strip(), (str(note).strip() if note not in (None, "") else None)])

        v710 = source.cell(row=row, column=5).value
        if isinstance(v710, str) and v710.strip().startswith("710-"):
            note = source.cell(row=row, column=7).value
            sheet_710.append([v710.strip(), (str(note).strip() if note not in (None, "") else None)])

    # Keep the original sheet first (Excel UX)
    sheet_order = [wb.sheetnames.index(source.title)]
    for name in ("410 Buckets-Wheels", "710 Buckets-Wheels"):
        if name in wb.sheetnames:
            sheet_order.append(wb.sheetnames.index(name))
    remaining = [i for i in range(len(wb.worksheets)) if i not in sheet_order]
    wb._sheets = [wb.worksheets[i] for i in sheet_order + remaining]  # type: ignore[attr-defined]

    wb.save(output_path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
