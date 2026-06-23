// scripts/import-equipment.ts
//
// Usage (from project root):
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//   npx ts-node -P tsconfig.scripts.json scripts/import-equipment.ts "./equipment-clean.xlsx"
//
// After compiling with tsc to scripts-dist/import-equipment.cjs:
//   node -r dotenv/config scripts-dist/import-equipment.cjs "./equipment-clean.xlsx"

import 'dotenv/config';
import * as XLSX from 'xlsx';
import { createClient } from '@supabase/supabase-js';

type EquipmentRow = {
  category_name: string;
  eqpt_no: string;

  sage_no?: string | null;
  year?: number | null;
  make?: string | null;
  model?: string | null;
  model_number?: string | null;

  license?: string | null;
  serial_number?: string | null;
  vin?: string | null;

  engine_tier?: string | null;
  ein?: string | null;

  purchase_date?: string | null; // ISO yyyy-mm-dd
  purchase_price?: number | null;
  insured_amount?: number | null;

  purchased_from?: string | null;
  teletrac?: string | null;
  dashcams?: string | null;

  crew?: string | null;
  location?: string | null;
  notes?: string | null; // includes Comments column
};

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY env vars.'
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

/** Get by exact header name(s). Trims, skips empty. */
function get(row: any, ...names: string[]): any {
  for (const n of names) {
    if (Object.prototype.hasOwnProperty.call(row, n)) {
      const v = row[n];
      if (
        v !== undefined &&
        v !== null &&
        String(v).trim() !== ''
      ) {
        return v;
      }
    }
  }
  return null;
}

/** Get first value where header *contains* any of the substrings. */
function getByContains(row: any, ...needles: string[]): any {
  const entries = Object.entries(row) as [string, any][];
  for (const [key, value] of entries) {
    if (
      value === undefined ||
      value === null ||
      String(value).trim() === ''
    ) {
      continue;
    }
    const lk = key.toLowerCase();
    if (needles.some((n) => lk.includes(n.toLowerCase()))) {
      return value;
    }
  }
  return null;
}

function parseMoney(v: any): number | null {
  if (v === null || v === undefined || v === '') return null;
  const s = String(v).replace(/[\$,]/g, '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function excelValueToISODate(v: any): string | null {
  if (v === null || v === undefined || v === '') return null;

  // Already a JS Date
  if (v instanceof Date) {
    return v.toISOString().slice(0, 10);
  }

  // Excel serial number
  if (typeof v === 'number') {
    const parsed = XLSX.SSF.parse_date_code(v);
    if (!parsed) return null;
    const jsDate = new Date(
      Date.UTC(parsed.y, parsed.m - 1, parsed.d)
    );
    return jsDate.toISOString().slice(0, 10);
  }

  // String
  const s = String(v).trim();
  if (!s) return null;
  const d = new Date(s);
  if (isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * Map one raw JSON row from a sheet into our EquipmentRow.
 * rowIndex is 0-based index within the sheet's JSON array.
 */
function mapRow(
  sheetName: string,
  row: any,
  rowIndex: number
): EquipmentRow | null {
  // 1) Skip truly empty rows
  const hasAnyData = Object.values(row).some((v) => {
    if (v === undefined || v === null) return false;
    return String(v).trim() !== '';
  });
  if (!hasAnyData) return null;

  // 2) Eqpt # / Jim's Eqpt / any-col-with-eqpt
  let eqptRaw =
    get(row, 'Eqpt', 'Eqpt #', 'Eqpt#', "Jim's Eqpt") ?? getByContains(row, 'eqpt');
  let eqpt_no =
    eqptRaw !== null && eqptRaw !== undefined
      ? String(eqptRaw).trim()
      : '';

  // If still missing, synthesize an ID from sheet + row index + serial/license
  if (!eqpt_no) {
    const serialLike =
      get(row, 'Serial #', 'Serial Number') ?? getByContains(row, 'serial');
    const licenseLike =
      get(row, 'License') ?? getByContains(row, 'license');

    const keySource =
      (serialLike ?? licenseLike ?? '').toString().trim();
    const sheetCode = sheetName
      .replace(/\s+/g, '_')
      .replace(/[^A-Za-z0-9_]/g, '')
      .toUpperCase()
      .slice(0, 12);

    const tail = keySource
      ? keySource.replace(/[^A-Za-z0-9]/g, '').slice(-6)
      : String(rowIndex + 1);

    eqpt_no = `${sheetCode || 'EQPT'}_${tail}`;
  }

  // 3) Year (some sheets have typos)
  const yearRaw =
    get(row, 'Year', 'Yeah', 'Yeaf', 'Yeaf ') ?? getByContains(row, 'year');
  const year =
    yearRaw !== null && yearRaw !== ''
      ? Number(String(yearRaw).replace(/\D/g, '')) || null
      : null;

  // 4) Dates / money
  const purchaseDateRaw =
    get(
      row,
      'Purchase Date',
      'Purchase Dat',
      'Purchase Da',
      'Date Purchase',
      'Date Purchas',
      'Date Purchas.',
      'Date Purch',
      'Date Purch.'
    ) ?? getByContains(row, 'purchase date', 'date purch');

  const purchasePriceRaw =
    get(
      row,
      'Purchase Price',
      'Purchase Pric',
      'Purchase Pri',
      'Purchase Amount',
      'Purchase Amoun',
      ' Purchase Price '
    ) ?? getByContains(row, 'purchase price', 'purchase amount');

  const insuredAmountRaw =
    get(
      row,
      'Insured Amount',
      'Insured Amou',
      'Insured Amoun'
    ) ?? getByContains(row, 'insured');

  // 5) EIN / PERP license
  const einRaw =
    get(
      row,
      'EIN#',
      'EIN',
      'EIN/PERP LICENSE',
      'EIN/PERP LICENSE#',
      'EIN/PERP LICENSE ',
      'EIN/PERP LIC',
      'EIN/PERP LICENS'
    ) ?? getByContains(row, 'ein/perp', 'ein', 'perp');

  // 6) Dashcams (separate column, not shoved into notes)
  const dashcamsVal =
    get(row, 'Dashcams', 'Dashcam') ?? getByContains(row, 'dashcam');

  // 7) Notes pieces (including Comments now)
  const notesPieces: string[] = [];

  const primaryNotes = get(row, 'Notes', 'Note');
  if (primaryNotes) notesPieces.push(String(primaryNotes));

  const comments = get(row, 'Comments', 'Comment');
  if (comments) notesPieces.push(String(comments));

  const recovered = get(row, 'Recovered on', 'Recovered On');
  if (recovered) notesPieces.push(`Recovered: ${recovered}`);

  const usedFor = get(row, 'Used for', 'Used For');
  if (usedFor) notesPieces.push(`Used for: ${usedFor}`);

  const notes =
    notesPieces.length > 0
      ? notesPieces
          .map((s) => String(s).trim())
          .filter(Boolean)
          .join(' | ')
      : null;

  // 8) Model number ("Model #", "Model No", etc.)
  const modelNumberRaw =
    get(
      row,
      'Model #',
      'Model # ',
      'Model#',
      'Model No',
      'Model No.',
      'Model Number',
      'Model Num'
    ) ?? getByContains(row, 'model #', 'model no', 'model num');

  const model_number =
    modelNumberRaw !== null && modelNumberRaw !== undefined
      ? String(modelNumberRaw).trim()
      : null;

  return {
    category_name: sheetName.trim(),

    eqpt_no,

    sage_no:
      get(row, 'Sage#', 'Sage #', 'Sage # ')?.toString().trim() ?? null,
    year,
    make: get(row, 'Make')?.toString().trim() ?? null,
    model: get(row, 'Model')?.toString().trim() ?? null,
    model_number,

    license:
      get(row, 'License')?.toString().trim() ??
      getByContains(row, 'license')?.toString().trim() ??
      null,
    serial_number:
      get(row, 'Serial #', 'Serial Number')?.toString().trim() ??
      getByContains(row, 'serial')?.toString().trim() ??
      null,
    vin:
      get(row, 'Vin #', 'VIN#', 'VIN', 'Vin')?.toString().trim() ??
      getByContains(row, 'vin')?.toString().trim() ??
      null,

    engine_tier:
      get(row, 'Engine Tier', 'Engine Tie')?.toString().trim() ??
      getByContains(row, 'engine tier')?.toString().trim() ??
      null,
    ein:
      einRaw !== null && einRaw !== undefined
        ? String(einRaw).trim()
        : null,

    purchase_date: excelValueToISODate(purchaseDateRaw),
    purchase_price: parseMoney(purchasePriceRaw),
    insured_amount: parseMoney(insuredAmountRaw),

    purchased_from:
      get(row, 'Purchased From', 'Purchased Fro', 'Purchased from')
        ?.toString()
        .trim() ??
      getByContains(row, 'purchased from')?.toString().trim() ??
      null,

    teletrac:
      get(row, 'Teletrac')?.toString().trim() ??
      getByContains(row, 'teletrac')?.toString().trim() ??
      null,
    dashcams:
      dashcamsVal !== null && dashcamsVal !== undefined
        ? String(dashcamsVal).trim()
        : null,

    crew:
      get(row, 'Crew', 'Employee Name')?.toString().trim() ?? null,
    location:
      get(row, 'Location')?.toString().trim() ??
      getByContains(row, 'location')?.toString().trim() ??
      null,

    notes,
  };
}

async function main() {
  const excelPath = process.argv[2] || './equipment-clean.xlsx';
  console.log(`Reading workbook: ${excelPath}`);

  const wb = XLSX.readFile(excelPath);

  const allRows: EquipmentRow[] = [];

  for (const sheetName of wb.SheetNames) {
    const trimmedName = sheetName.trim();
    const lower = trimmedName.toLowerCase();

    // ❌ Skip all SOLD sheets
    if (lower.includes('sold')) {
      console.log(`Skipping sheet "${sheetName}" (SOLD sheet)`);
      continue;
    }

    // ❌ Skip "Miscellaneous Tools" category completely
    if (lower === 'miscellaneous tools' || lower.includes('miscellaneous tools')) {
      console.log(
        `Skipping sheet "${sheetName}" (Miscellaneous Tools – not imported)`
      );
      continue;
    }

    const ws = wb.Sheets[sheetName];
    const json: any[] = XLSX.utils.sheet_to_json(ws, {
      defval: '',
      raw: true,
    });

    console.log(
      `Parsing sheet "${sheetName}" – ${json.length} raw rows`
    );

    json.forEach((row, idx) => {
      const mapped = mapRow(sheetName, row, idx);
      if (mapped) allRows.push(mapped);
    });
  }

  console.log(`Mapped ${allRows.length} equipment rows total.`);

  if (allRows.length === 0) {
    console.warn(
      'No equipment rows were mapped. Check headers / sheet structure.'
    );
  }

  // 1) Upsert categories
  const categoryNames = Array.from(
    new Set(allRows.map((r) => r.category_name.trim()))
  ).sort();

  console.log('Upserting categories:', categoryNames);

  const { data: catData, error: catErr } = await supabase
    .from('equipment_categories')
    .upsert(
      categoryNames.map((name) => ({ name })),
      { onConflict: 'name' }
    )
    .select();

  if (catErr) {
    console.error('Failed to upsert categories:', catErr);
    process.exit(1);
  }

  const catMap = new Map<string, string>();
  for (const c of catData ?? []) {
    catMap.set(c.name, c.id);
  }

  // 2) Upsert equipment in batches
  const batchSize = 500;
  console.log('Upserting equipment in batches of', batchSize);

  for (let i = 0; i < allRows.length; i += batchSize) {
    const batch = allRows.slice(i, i + batchSize);

    const payload = batch.map((r) => ({
      category_id: catMap.get(r.category_name.trim()) ?? null,
      eqpt_no: r.eqpt_no,

      sage_no: r.sage_no,
      year: r.year,
      make: r.make,
      model: r.model,
      model_number: r.model_number,

      license: r.license,
      serial_number: r.serial_number,
      vin: r.vin,

      engine_tier: r.engine_tier,
      ein: r.ein,

      purchase_date: r.purchase_date,
      purchase_price: r.purchase_price,
      insured_amount: r.insured_amount,

      purchased_from: r.purchased_from,
      teletrac: r.teletrac,
      dashcams: r.dashcams,

      crew: r.crew,
      location: r.location,
      notes: r.notes,
    }));

    console.log(
      `Upserting rows ${i + 1}–${i + payload.length} of ${
        allRows.length
      }`
    );

    const { error } = await supabase
      .from('equipment')
      .upsert(payload, { onConflict: 'eqpt_no' });

    if (error) {
      console.error(
        `Error upserting batch ${i + 1}–${i + payload.length}:`,
        error
      );
      process.exit(1);
    }
  }

  console.log('Import complete ✅');
}

main().catch((err) => {
  console.error('Fatal error in import:', err);
  process.exit(1);
});
