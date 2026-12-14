"use client";

import { ArrowDown, ArrowUp, ChevronDown, Copy, GripVertical, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { useDocs } from "@/components/documents/theme";
import { Badge } from "@/components/shared/badges";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { homesOf } from "@/lib/categories";
import { categoryIcon } from "@/lib/icons";
import { flatten, sequence, type Sequence } from "@/lib/menu-order";
import { useFoodTypes } from "@/lib/services";
import { useCurrentUser, useStore } from "@/lib/store";
import type { MenuCategory, MenuItem, MenuOrder } from "@/lib/types";
import { cn, uid } from "@/lib/utils";

/** Moves one entry of a list to another place. */
const moved = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, x);
  return next;
};

/** The whole sequence again, with one parent's categories ("" for the top level) put in a new order. */
function withSiblings(seq: Sequence, parentId: string, siblings: MenuCategory[]) {
  const childrenOf = (id: string) => (id === parentId ? siblings : seq.children(id));
  const out: string[] = [];
  const walk = (list: MenuCategory[]) => { for (const c of list) { out.push(c.id); walk(childrenOf(c.id)); } };
  walk(parentId ? seq.roots : siblings);
  return out;
}

/**
 * Settings → Menu PDF order: the caterer's named orders for printed menus ("Simple: Sweet, Indian bread, Sabji";
 * "Gala dinner: Soup, Live counter, Sweets"), which food type uses which, and the order of dishes inside each
 * category. Also the optional step after sign-up (`compact`).
 */
export function MenuOrderForm({ compact }: { compact?: boolean }) {
  const docs = useDocs();
  const categories = useStore((s) => s.categories);
  const items = useStore((s) => s.items);
  const update = useStore((s) => s.updateTenant);
  const servicesReady = useStore((s) => s.servicesReady);
  const ready = useStore((s) => s.menuOrderReady);
  const foodTypes = useFoodTypes();
  const isOwner = useCurrentUser().role === "owner";
  const orders = docs.menuOrders ?? [];
  const [pickedId, setPickedId] = React.useState<string>();
  const current = orders.find((o) => o.id === pickedId) ?? orders.find((o) => o.id === docs.menuOrderId) ?? orders[0];

  const save = (next: MenuOrder[], defaultId = docs.menuOrderId) =>
    update({ docs: { ...docs, menuOrders: next, menuOrderId: next.some((o) => o.id === defaultId) ? defaultId : next[0]?.id } });
  const patch = (id: string, change: Partial<MenuOrder>) => save(orders.map((o) => (o.id === id ? { ...o, ...change } : o)));
  const add = (from?: MenuOrder) => {
    const seq = sequence(from, categories);
    const o: MenuOrder = { id: uid(), name: from ? `${from.name} copy` : orders.length ? "" : "Standard", categoryIds: flatten(seq).map((x) => x.c.id) };
    save([...orders, o]);
    setPickedId(o.id);
  };
  const remove = (o: MenuOrder) => {
    const before = { list: orders, def: docs.menuOrderId, types: foodTypes };
    save(orders.filter((x) => x.id !== o.id));
    // Food types and events that used it fall back to the default.
    if (servicesReady && foodTypes.some((t) => t.menuOrderId === o.id)) update({ foodTypes: foodTypes.map((t) => (t.menuOrderId === o.id ? { ...t, menuOrderId: undefined } : t)) });
    setPickedId(undefined);
    toast(`${o.name || "Order"} removed`, { action: { label: "Undo", onClick: () => { update({ docs: { ...docs, menuOrders: before.list, menuOrderId: before.def } }); if (servicesReady) update({ foodTypes: before.types }); } } });
  };
  const linkType = (typeId: string, orderId: string) => update({ foodTypes: foodTypes.map((t) => (t.id === typeId ? { ...t, menuOrderId: orderId || undefined } : t)) });

  if (!categories.length) return <p className="text-sm text-text-muted">Add your menu first (Menu, or Import → Menu items). Then set the order it prints in here.</p>;

  return (
    <div className="space-y-5">
      <div className="text-sm text-text-muted">
        <p>Choose the order your categories and dishes print in on the menu PDF, the quotation, the letterhead menu and the small quotation. Make one order for each kind of menu, for example:</p>
        <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
          <li><span className="font-medium text-text">Simple</span>: Sweet → Indian bread → Sabji → Dal → Rice</li>
          <li><span className="font-medium text-text">Gala dinner</span>: Soup → Live counter → Sweets → Indian bread</li>
        </ul>
        <p className="mt-1.5">Link each food type to an order below. A booking&apos;s event uses its food type&apos;s order, and you can change it per event in Step 2 of the booking. Without any order, menus print A to Z.</p>
      </div>
      {!isOwner && <p className="text-sm text-text-muted">Only the owner can change the menu order.</p>}

      <div className="flex flex-wrap items-center gap-2">
        {orders.map((o) => (
          <button key={o.id} type="button" onClick={() => setPickedId(o.id)} aria-pressed={o.id === current?.id} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors", o.id === current?.id ? "border-primary bg-primary-soft font-medium text-primary" : "bg-surface text-text-muted hover:text-text")}>
            {o.id === docs.menuOrderId && <Star className="size-3.5 fill-current" strokeWidth={1.75} aria-label="Default" />}
            <span data-no-title-case>{o.name || "Untitled order"}</span>
          </button>
        ))}
        {isOwner && <Button variant={orders.length ? "ghost" : "primary"} onClick={() => add()}><Plus strokeWidth={2} />{orders.length ? "New order" : "Create your first order"}</Button>}
      </div>

      {current && (
        <OrderEditor
          key={current.id}
          order={current}
          canEdit={isOwner}
          isDefault={current.id === docs.menuOrderId}
          categories={categories}
          items={items}
          ready={ready}
          onChange={(change) => patch(current.id, change)}
          onDefault={() => save(orders, current.id)}
          onCopy={() => add(current)}
          onRemove={() => remove(current)}
          compact={compact}
        />
      )}

      {orders.length > 0 && !compact && (
        <section className="rounded-xl border p-4">
          <h3 className="font-heading text-base font-semibold">Which order each food type uses</h3>
          <p className="mt-0.5 text-sm text-text-muted">An event with this food type prints in this order unless another is picked for it in the booking.</p>
          {!servicesReady && <p className="mt-2 rounded-lg bg-warning/10 p-3 text-sm text-warning">Run the 0012 database update to link food types.</p>}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {foodTypes.map((t) => (
              <label key={t.id} className="flex items-center justify-between gap-3 rounded-lg border bg-surface px-3 py-2 text-sm">
                <span className="font-medium" data-no-title-case>{t.name || "Unnamed"}</span>
                <span className="w-44 shrink-0">
                  <Select aria-label={`Menu order for ${t.name}`} value={t.menuOrderId && orders.some((o) => o.id === t.menuOrderId) ? t.menuOrderId : ""} disabled={!isOwner || !servicesReady} onChange={(e) => linkType(t.id, e.target.value)}>
                    <option value="">Default order</option>
                    {orders.map((o) => <option key={o.id} value={o.id}>{o.name || "Untitled order"}</option>)}
                  </Select>
                </span>
              </label>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function OrderEditor({ order, canEdit, isDefault, categories, items, ready, onChange, onDefault, onCopy, onRemove, compact }: {
  order: MenuOrder; canEdit: boolean; isDefault: boolean; categories: MenuCategory[]; items: MenuItem[]; ready: boolean;
  onChange: (change: Partial<MenuOrder>) => void; onDefault: () => void; onCopy: () => void; onRemove: () => void; compact?: boolean;
}) {
  const seq = React.useMemo(() => sequence(order, categories), [order, categories]);
  const [open, setOpen] = React.useState<string[]>([]);
  const toggle = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const reorder = (parentId: string, siblings: MenuCategory[]) => onChange({ categoryIds: withSiblings(seq, parentId, siblings) });

  return (
    <section className="rounded-xl border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Order name" value={order.name} disabled={!canEdit} onChange={(e) => onChange({ name: e.target.value })} placeholder="Gala dinner" className="max-w-xs font-heading text-base font-semibold" data-no-title-case />
        {isDefault ? <Badge>Default</Badge> : canEdit && <Button variant="ghost" onClick={onDefault}><Star strokeWidth={1.75} />Make default</Button>}
        {canEdit && (
          <span className="ml-auto flex gap-1">
            <Button variant="ghost" onClick={onCopy}><Copy strokeWidth={1.75} />Copy</Button>
            <Button variant="ghost" onClick={() => { const before = order.categoryIds; onChange({ categoryIds: flatten(sequence(undefined, categories)).map((x) => x.c.id) }); toast("Order reset to A to Z", { action: { label: "Undo", onClick: () => onChange({ categoryIds: before }) } }); }}><RotateCcw strokeWidth={1.75} />A to Z</Button>
            <Button variant="ghost" size="icon" aria-label={`Remove ${order.name || "order"}`} onClick={onRemove}><Trash2 strokeWidth={1.75} /></Button>
          </span>
        )}
      </div>
      <p className="mt-3 text-xs text-text-muted" data-no-title-case>
        Prints as: {seq.roots.map((c) => c.name).join(" → ")}
      </p>
      <p className="mt-1 text-xs text-text-muted">Drag a row, or use the arrows. Open a category to order the categories and dishes inside it.{!compact && " The order of dishes inside a category is the same in every order."}</p>
      <div className="mt-3">
        <CategoryList parentId="" list={seq.roots} seq={seq} items={items} canEdit={canEdit} ready={ready} open={open} toggle={toggle} reorder={reorder} depth={0} />
      </div>
    </section>
  );
}

/** One level of categories, each draggable, with what is inside it below when opened. */
function CategoryList({ parentId, list, seq, items, canEdit, ready, open, toggle, reorder, depth }: {
  parentId: string; list: MenuCategory[]; seq: Sequence; items: MenuItem[]; canEdit: boolean; ready: boolean; open: string[]; toggle: (id: string) => void; reorder: (parentId: string, siblings: MenuCategory[]) => void; depth: number;
}) {
  return (
    <Sortable
      list={list}
      keyOf={(c) => c.id}
      canEdit={canEdit}
      label={(c) => c.name}
      onMove={(from, to) => reorder(parentId, moved(list, from, to))}
      render={(c, controls) => {
        const kids = seq.children(c.id);
        const dishes = items.filter((i) => homesOf(i).includes(c.id));
        const Icon = categoryIcon(c.icon);
        const isOpen = open.includes(c.id);
        const expandable = kids.length > 0 || dishes.length > 1;
        return (
          <div>
            <div className="flex items-center gap-2 px-2 py-1.5">
              {controls.handle}
              <Icon className="size-4 shrink-0 text-text-muted" strokeWidth={1.75} />
              <span className={cn("min-w-0 flex-1 truncate text-sm", depth === 0 && "font-medium")} data-no-title-case>{c.name}</span>
              <span className="tnum shrink-0 text-xs text-text-muted">{kids.length ? `${kids.length} inside · ` : ""}{dishes.length} {dishes.length === 1 ? "dish" : "dishes"}</span>
              {controls.arrows}
              {expandable && <button type="button" onClick={() => toggle(c.id)} aria-expanded={isOpen} aria-label={`Open ${c.name}`} className="grid size-8 place-items-center rounded-lg text-text-muted hover:bg-surface-muted hover:text-text"><ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} strokeWidth={2} /></button>}
            </div>
            {isOpen && (
              <div className="mb-2 ml-6 space-y-2 border-l pl-3">
                {kids.length > 0 && <CategoryList parentId={c.id} list={kids} seq={seq} items={items} canEdit={canEdit} ready={ready} open={open} toggle={toggle} reorder={reorder} depth={depth + 1} />}
                {dishes.length > 1 && <DishList category={c} dishes={dishes} seq={seq} canEdit={canEdit} ready={ready} />}
              </div>
            )}
          </div>
        );
      }}
    />
  );
}

/** The dishes straight in one category, in the order they print. */
function DishList({ category, dishes, seq, canEdit, ready }: { category: MenuCategory; dishes: MenuItem[]; seq: Sequence; canEdit: boolean; ready: boolean }) {
  const setDishOrder = useStore((s) => s.setDishOrder);
  // Sorted as placed in this category, so a dish shown here from another category takes this category's order.
  const list = seq.sortDishes(dishes.map((d) => ({ ...d, categoryId: category.id })));
  return (
    <div>
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-text-muted">Dishes in {category.name}</p>
      {!ready ? (
        <p className="rounded-lg bg-warning/10 p-2 text-xs text-warning">Run the 0032 database update to set the order of dishes. Until then they print A to Z.</p>
      ) : (
        <Sortable list={list} keyOf={(d) => d.id} canEdit={canEdit} label={(d) => d.name} onMove={(from, to) => setDishOrder(category.id, moved(list, from, to).map((d) => d.id))} render={(d, controls) => (
          <div className="flex items-center gap-2 px-2 py-1">
            {controls.handle}
            <span className="min-w-0 flex-1 truncate text-sm" data-no-title-case>{d.name}</span>
            {controls.arrows}
          </div>
        )} />
      )}
    </div>
  );
}

/** A list whose rows can be dragged, or moved with up and down buttons (phones, keyboards). */
function Sortable<T>({ list, keyOf, render, onMove, canEdit, label }: {
  list: T[]; keyOf: (x: T) => string; label: (x: T) => string; canEdit: boolean; onMove: (from: number, to: number) => void;
  render: (x: T, controls: { handle: React.ReactNode; arrows: React.ReactNode }) => React.ReactNode;
}) {
  const [dragging, setDragging] = React.useState<number | null>(null);
  const [over, setOver] = React.useState<number | null>(null);
  return (
    <ol className="divide-y rounded-lg border bg-surface">
      {list.map((x, i) => (
        <li
          key={keyOf(x)}
          draggable={canEdit}
          onDragStart={(e) => { e.stopPropagation(); setDragging(i); e.dataTransfer.effectAllowed = "move"; }}
          onDragOver={(e) => { if (dragging === null) return; e.preventDefault(); e.stopPropagation(); setOver(i); }}
          onDrop={(e) => { if (dragging === null) return; e.preventDefault(); e.stopPropagation(); if (dragging !== i) onMove(dragging, i); setDragging(null); setOver(null); }}
          onDragEnd={() => { setDragging(null); setOver(null); }}
          className={cn("transition-colors", dragging === i && "opacity-50", over === i && dragging !== null && dragging !== i && "bg-primary-soft/60")}
        >
          {render(x, {
            handle: (
              <span className="flex shrink-0 items-center gap-1 text-text-muted">
                {canEdit && <GripVertical className="size-4 cursor-grab" strokeWidth={1.75} aria-hidden />}
                <span className="tnum w-5 text-right text-xs">{i + 1}</span>
              </span>
            ),
            arrows: canEdit && list.length > 1 ? (
              <span className="flex shrink-0">
                <button type="button" disabled={i === 0} onClick={() => onMove(i, i - 1)} aria-label={`Move ${label(x)} up`} className="grid size-8 place-items-center rounded-lg text-text-muted hover:bg-surface-muted hover:text-text disabled:opacity-30"><ArrowUp className="size-4" strokeWidth={1.75} /></button>
                <button type="button" disabled={i === list.length - 1} onClick={() => onMove(i, i + 1)} aria-label={`Move ${label(x)} down`} className="grid size-8 place-items-center rounded-lg text-text-muted hover:bg-surface-muted hover:text-text disabled:opacity-30"><ArrowDown className="size-4" strokeWidth={1.75} /></button>
              </span>
            ) : null,
          })}
        </li>
      ))}
    </ol>
  );
}
