import { byName, lineage } from "./categories";
import type { DocSettings, EventFunction, FoodType, MenuCategory, MenuItem, MenuOrder } from "./types";

// The order the menu PDFs print an event's menu in. Each caterer keeps named orders ("Simple: Sweet, Indian bread,
// Sabji"; "Gala dinner: Soup, Live counter, Sweets") in Settings → Menu PDF order. An event prints in its own pick,
// else its food type's, else the default; with none, A to Z as before. Dishes inside a category follow that
// category's dish order (the same in every named order), then A to Z.

/** The named order an event prints in, if any. */
export function orderFor(f: Pick<EventFunction, "menuOrderId" | "foodTypeId"> | undefined, docs: DocSettings | undefined, foodTypes: FoodType[]): MenuOrder | undefined {
  const list = docs?.menuOrders ?? [];
  if (!list.length) return undefined;
  const find = (id?: string) => (id ? list.find((o) => o.id === id) : undefined);
  return find(f?.menuOrderId) ?? find(foodTypes.find((t) => t.id === f?.foodTypeId)?.menuOrderId) ?? find(docs?.menuOrderId);
}

/** Where the event's order comes from, for the picker: "Gala dinner (food type)". */
export function orderSource(f: Pick<EventFunction, "foodTypeId">, docs: DocSettings | undefined, foodTypes: FoodType[]) {
  const o = orderFor({ foodTypeId: f.foodTypeId }, docs, foodTypes);
  if (!o) return "A to Z";
  const viaType = foodTypes.find((t) => t.id === f.foodTypeId)?.menuOrderId === o.id;
  return `${o.name} (${viaType ? "food type" : "default"})`;
}

export interface Sequence {
  /** Categories with no parent, first to last */
  roots: MenuCategory[];
  /** A category's sub-categories, first to last */
  children: (id: string) => MenuCategory[];
  /** Sorts categories that share a parent */
  sortCats: (list: MenuCategory[]) => MenuCategory[];
  /** Sorts dishes as placed on an event (categoryId is where each was picked): by category in tree order, then each category's dish order, then A to Z */
  sortDishes: <T extends Pick<MenuItem, "id" | "name" | "categoryId">>(list: T[]) => T[];
  /** A category's place in the whole tree, first to last (for sorting anything keyed by category) */
  rank: (categoryId: string) => number;
}

/** How to lay out a menu in one named order (or A to Z without one). */
export function sequence(order: MenuOrder | undefined, categories: MenuCategory[]): Sequence {
  const listed = new Map((order?.categoryIds ?? []).map((id, i) => [id, i]));
  const sortCats = (list: MenuCategory[]) =>
    [...list].sort((a, b) => (listed.get(a.id) ?? Infinity) - (listed.get(b.id) ?? Infinity) || byName(a, b));
  const ids = new Set(categories.map((c) => c.id));
  const kids = new Map<string, MenuCategory[]>();
  for (const c of categories) {
    const p = c.parentId && ids.has(c.parentId) ? c.parentId : "";
    kids.set(p, [...(kids.get(p) ?? []), c]);
  }
  for (const [k, v] of kids) kids.set(k, sortCats(v));
  const children = (id: string) => kids.get(id) ?? [];
  const roots = children("");
  // Each category's place when the whole tree is read top to bottom.
  const tree = new Map<string, number>();
  const walk = (list: MenuCategory[]) => { for (const c of list) { if (tree.has(c.id)) continue; tree.set(c.id, tree.size); walk(children(c.id)); } };
  walk(roots);
  const rank = (id: string) => tree.get(id) ?? Infinity;
  const byCat = new Map(categories.map((c) => [c.id, new Map((c.dishOrder ?? []).map((d, i) => [d, i]))]));
  const sortDishes = <T extends Pick<MenuItem, "id" | "name" | "categoryId">>(list: T[]) =>
    [...list].sort((a, b) => {
      // A dish in a category that is gone sorts by the nearest category above it that is still there.
      const ca = lineage(a.categoryId).find((x) => tree.has(x)) ?? a.categoryId;
      const cb = lineage(b.categoryId).find((x) => tree.has(x)) ?? b.categoryId;
      if (ca !== cb) return rank(ca) - rank(cb) || ca.localeCompare(cb);
      const at = byCat.get(ca);
      return (at?.get(a.id) ?? Infinity) - (at?.get(b.id) ?? Infinity) || byName(a, b);
    });
  return { roots, children, sortCats, sortDishes, rank };
}

/** Every category in an order's sequence, each followed by those inside it, for the editor. */
export function flatten(seq: Sequence) {
  const out: { c: MenuCategory; depth: number }[] = [];
  const walk = (list: MenuCategory[], depth: number) => { for (const c of list) { out.push({ c, depth }); walk(seq.children(c.id), depth + 1); } };
  walk(seq.roots, 0);
  return out;
}
