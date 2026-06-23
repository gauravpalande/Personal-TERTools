// pages/assignment/inventoryGroups.ts
export type InventoryGroup<T = any> = { category: string; items: T[] };

const natCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function getEquipmentSortKey(it: any): string {
  const eqptNo = it?.eqpt_no;
  if (eqptNo && typeof eqptNo === "string") return eqptNo;
  const full = String(it?.full_name ?? "").trim();
  if (full) return full;
  return "";
}

export function buildInventoryGroupsAll(items: any[]): InventoryGroup<any>[] {
  const map = new Map<string, any[]>();

  for (const it of items ?? []) {
    const category =
      String(it?.category_name ?? it?.designation ?? "Uncategorized").trim() ||
      "Uncategorized";

    const arr = map.get(category) ?? [];
    arr.push(it);
    map.set(category, arr);
  }

  const groups: InventoryGroup<any>[] = Array.from(map.entries()).map(
    ([category, arr]) => ({
      category,
      items: [...arr].sort((a, b) =>
        natCollator.compare(getEquipmentSortKey(a), getEquipmentSortKey(b)),
      ),
    }),
  );

  groups.sort((a, b) => a.category.localeCompare(b.category));
  return groups;
}
