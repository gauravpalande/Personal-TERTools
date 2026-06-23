-- Idempotent backhoe bucket inventory seed
-- Source: BACKHOE BUCKETS, CWS, AND SP.xlsx (Sheet1)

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
    ('410-CW-001', NULL),
    ('410-CW-002', NULL),
    ('410-CW-003', NULL),
    ('410-CW-004', NULL),
    ('410-CW-005', NULL),
    ('410-12-001', NULL),
    ('410-12-002', NULL),
    ('410-12-003', NULL),
    ('410-12-004', NULL),
    ('410-18-001', NULL),
    ('410-18-002', NULL),
    ('410-24-001', NULL),
    ('410-24-002', NULL),
    ('410-24-003', NULL),
    ('410-24-004', NULL),
    ('410-24-005', NULL),
    ('410-24-006', NULL),
    ('410-24-007', NULL),
    ('410-24-008', NULL),
    ('410-30-001', NULL),
    ('410-R30-001', 'RIPPER'),
    ('410-36-001', NULL),
    ('410-36-002', NULL),
    ('410-36-003', NULL),
    ('410-48-001', NULL),
    ('410-60-001', NULL),
    ('410-18-003', NULL),
    ('410-CW-006', NULL),
    ('410-CW-007', NULL),
    ('410-CW-008', NULL),
    ('410-CW-009', NULL),
    ('410-36-004', NULL),
    ('410-30-002', NULL),
    ('410-30-003', NULL),
    ('410-12-005', NULL),
    ('410-18-004', NULL),
    ('410-18-005', NULL),
    ('410-24-010', NULL),
    ('410-18-006', NULL),
    ('410-36-005', NULL),
    ('410-24-011', NULL)
),
src_710(eqpt_no, note) AS (
  VALUES
    ('710-CW-001', NULL),
    ('710-CW-002', NULL),
    ('710-CW-003', NULL),
    ('710-18-001', NULL),
    ('710-18-002', NULL),
    ('710-18-003', NULL),
    ('710-24-001', NULL),
    ('710-24-002', NULL),
    ('710-24-003', NULL),
    ('710-24-004', NULL),
    ('710-24-005', NULL),
    ('710-30-001', NULL),
    ('710-30-002', NULL),
    ('710-R30-001', 'RIPPER'),
    ('710-R30-002', 'RIPPER'),
    ('710-36-001', NULL),
    ('710-36-002', NULL),
    ('710-36-003', NULL),
    ('710-36-004', NULL),
    ('710-36-005', NULL),
    ('710-48-001', NULL),
    ('710-48-002', NULL),
    ('710-48-003', NULL),
    ('710-48-004', NULL)
)
INSERT INTO public.equipment (category_id, eqpt_no, notes)
SELECT (SELECT id FROM cat_410), s.eqpt_no, s.note
FROM src_410 s
WHERE NOT EXISTS (SELECT 1 FROM public.equipment e WHERE e.eqpt_no = s.eqpt_no)
UNION ALL
SELECT (SELECT id FROM cat_710), s.eqpt_no, s.note
FROM src_710 s
WHERE NOT EXISTS (SELECT 1 FROM public.equipment e WHERE e.eqpt_no = s.eqpt_no);

