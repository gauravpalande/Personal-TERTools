import 'dotenv/config';
import XLSX from 'xlsx';
import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  EMPLOYEE_TABLE = 'employees',
  EXCEL_PATH = './12.03.25.xlsx',
  SHEET_NAME = '2020, ALPHA LN KN 070123',
} = process.env;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// --- role mapping from your photo + codes in column D ---
const ROLE_MAP = {
  S: 'Superintendent',

  OE: 'Operating Engineer',
  OEF: 'Operating Engineer Foreman',
  'OE/FM': 'Operating Engineer Foreman',

  FM: 'Laborer / Foreman',
  'L/FM': 'Laborer / Foreman',
  LF: 'Laborer / Foreman',

  L1: 'Laborer',
  L4: 'Pipe Layer',
  PL: 'Pipe Layer',
  L5: 'Welder',
  W: 'Welder',

  LA1: 'Laborer Apprentice',
  LA2: 'Laborer Apprentice',
  LA3: 'Laborer Apprentice',
  LA4: 'Laborer Apprentice',
  LA5: 'Laborer Apprentice',
  LA6: 'Laborer Apprentice',

  TM: 'Teamster / Driver',
  T: 'Teamster / Driver',

  HDD: 'Vac Truck Driver',
  M: 'Mechanic (Yard)',
};

// Parse a raw designation like "TM/OE", "UN/L4", "*40/OE", "L1/TM"
function parseDesignation(raw) {
  if (!raw) return { codes: [], roles: [] };

  const parts = String(raw)
    .split(/[\/,]/)
    .map((p) => p.trim())
    .filter(Boolean);

  const normalizedCodes = [];
  const roles = [];

  for (const part of parts) {
    // Strip everything except A–Z 0–9
    const code = part.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) continue;
    if (!ROLE_MAP[code]) {
      // unknown flags like UN, U, Y, 40 – we ignore them
      continue;
    }
    if (!normalizedCodes.includes(code)) {
      normalizedCodes.push(code);
      roles.push(ROLE_MAP[code]);
    }
  }

  return { codes: normalizedCodes, roles };
}

async function main() {
  console.log(`Reading Excel: ${EXCEL_PATH}`);

  const wb = XLSX.readFile(EXCEL_PATH);
  const sheet = wb.Sheets[SHEET_NAME];
  if (!sheet) {
    console.error(`Sheet "${SHEET_NAME}" not found`);
    process.exit(1);
  }

  const employees = [];
  // rows C6–C117, D6–D117
  for (let row = 6; row <= 117; row++) {
    const nameCell = sheet[`C${row}`];
    const desigCell = sheet[`D${row}`];

    const name = nameCell?.v && String(nameCell.v).trim();
    if (!name) continue; // skip empty rows

    const rawDesignation = desigCell?.v ?? '';
    const { codes, roles } = parseDesignation(rawDesignation);

    // Choose primary_role with priority: Operating Engineer first,
    // otherwise fall back to the first mapped role.
    // Primary role selection priority list
    const ROLE_PRIORITY = [
    "Operating Engineer",
    "Operating Engineer Foreman",
    "Pipe Layer",
    "Welder",
    "Laborer / Foreman",
    "Laborer",
    "Laborer Apprentice",
    "Teamster / Driver",
    "Vac Truck Driver",
    "Mechanic (Yard)"
    ];

    // Choose the highest-priority matched role
    let primaryRole = null;


    for (const pr of ROLE_PRIORITY) {
    if (roles.includes(pr)) {
        primaryRole = pr;
        break;
    }
    }

    employees.push({
    full_name: name,
    designation_raw: String(rawDesignation),
    designation_codes: codes,
    roles,
    primary_role: primaryRole,
    role: primaryRole,          // 👈 this is the column you’re looking at
    });
  }

  console.log(`Prepared ${employees.length} employees to insert.`);

  // batch insert (Supabase/Postgres)
 const { data, error } = await supabase
  .from(EMPLOYEE_TABLE)
  .upsert(employees, { onConflict: 'full_name' })
  .select();              // 👈 this makes Supabase return the rows

  if (error) {
    console.error('Error inserting employees:', error);
    process.exit(1);
  }

  console.log('Insert completed. Rows:', data?.length ?? 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
