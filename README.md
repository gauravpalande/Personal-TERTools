# Employee Project Planner (React + Supabase + Vercel)

Drag employees into project boxes. Moving an employee updates a single active assignment row. Realtime sync via Supabase.

## Stack
- React + Vite + TypeScript
- Tailwind CSS
- Drag & Drop: @hello-pangea/dnd
- Supabase JS + Auth UI
- Vercel hosting

## 1) Supabase Setup
1. Create a new Supabase project.
2. Copy your **Project URL** and **anon key**.
3. In SQL Editor, paste and run `supabase/seed.sql` from this repo.
   - This creates tables, view, RLS policies, and seed data.
4. In Authentication -> Providers, enable **Email** (or **Google**) for login.

## 2) Local Dev
```bash
pnpm i   # or npm i / yarn
cp .env.example .env
# fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
pnpm dev
```

Open http://localhost:5173

## 3) Deploy to Vercel
- Import the repo into Vercel.
- Add env vars in Project Settings:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- Deploy.

## Behavior
- Left column = **Available** (employees with no assignment).
- Drag to a project -> UPSERT into `project_assignments` (one active project per employee).
- Drag back to **Available** -> DELETE their row.
- Realtime updates via Postgres changes on `project_assignments`.

## Notes
- To enforce capacity limits, create a trigger on `project_assignments` that counts members before insert.
- To keep `is_available` in sync, you can add triggers to set false on assign and true on delete.
