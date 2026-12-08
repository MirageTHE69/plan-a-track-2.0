"use client";

import { ChevronDown, Plus, RotateCcw, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Badge } from "@/components/shared/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/primitives";
import { categoryIcon } from "@/lib/icons";
import { defaultFoodTypes, useFoodTypes } from "@/lib/services";
import { useCurrentUser, useStore } from "@/lib/store";
import { byName, isWithin, roots } from "@/lib/categories";
import type { FoodType } from "@/lib/types";
import { cn, uid } from "@/lib/utils";

/** The owner's food types and the categories each one offers when a service's menu is picked. */
export function FoodTypesEditor() {
  const foodTypes = useFoodTypes();
  const categories = useStore((s) => s.categories);
  const packages = useStore((s) => s.packages);
  const ready = useStore((s) => s.servicesReady);
  const updateTenant = useStore((s) => s.updateTenant);
  const isOwner = useCurrentUser().role === "owner";
  const canEdit = isOwner && ready;

  const save = (next: FoodType[]) => updateTenant({ foodTypes: next });
  const patch = (id: string, change: Partial<FoodType>) => save(foodTypes.map((t) => (t.id === id ? { ...t, ...change } : t)));
  // A food type ticks a whole category or only some categories inside it (Gala Dinner: Main course › Farshan).
  // Ticking one drops any tick above or below it, so the list never says the same thing twice.
  const toggle = (t: FoodType, categoryId: string) =>
    patch(t.id, { categoryIds: t.categoryIds.includes(categoryId) ? t.categoryIds.filter((x) => x !== categoryId) : [...t.categoryIds.filter((x) => !isWithin(x, categoryId) && !isWithin(categoryId, x)), categoryId] });
  const [open, setOpen] = React.useState<string | null>(null);
  const kids = (id: string) => categories.filter((c) => c.parentId === id).sort(byName);
  const remove = (t: FoodType) => {
    const before = foodTypes;
    save(foodTypes.filter((x) => x.id !== t.id));
    toast(`${t.name} removed`, { action: { label: "Undo", onClick: () => save(before) } });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <p className="text-sm text-text-muted">Each catering service in an enquiry, quotation or booking has a food type. When its menu is picked, only the categories ticked here are shown, along with the packages made for that food type.</p>
          {!ready && <p className="mt-2 rounded-lg bg-warning/10 p-3 text-sm text-warning">Run the 0012 database update to save food types. Until then the starting list below is used.</p>}
          {ready && !isOwner && <p className="mt-2 text-sm text-text-muted">Only the owner can change food types.</p>}
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => { const before = foodTypes; save(defaultFoodTypes(categories)); toast("Food types reset to the starting list", { action: { label: "Undo", onClick: () => save(before) } }); }}><RotateCcw strokeWidth={1.75} />Reset</Button>
            <Button variant="primary" onClick={() => save([...foodTypes, { id: uid(), name: "", categoryIds: [] }])}><Plus strokeWidth={2} />Add food type</Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {foodTypes.map((t) => {
          const pkgCount = packages.filter((p) => p.foodTypeId === t.id).length;
          return (
            <Card key={t.id} className="p-4">
              <div className="flex items-center gap-2">
                {canEdit ? (
                  <Input aria-label="Food type name" value={t.name} onChange={(e) => patch(t.id, { name: e.target.value })} placeholder="Gala Dinner" className="font-heading text-base font-semibold" />
                ) : (
                  <h3 className="flex-1 font-heading text-lg font-semibold">{t.name}</h3>
                )}
                {canEdit && <Button variant="ghost" size="icon" aria-label={`Remove ${t.name || "food type"}`} onClick={() => remove(t)}><Trash2 strokeWidth={1.75} /></Button>}
              </div>
              <p className="tnum mt-2 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                {t.categoryIds.length} {t.categoryIds.length === 1 ? "category" : "categories"} ticked · open a category to tick only some of it
                {pkgCount > 0 && <Badge>{pkgCount} {pkgCount === 1 ? "package" : "packages"}</Badge>}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {roots(categories).map((c) => {
                  const on = t.categoryIds.includes(c.id);
                  const some = !on && t.categoryIds.some((x) => x !== c.id && isWithin(x, c.id));
                  const Icon = categoryIcon(c.icon);
                  const expandable = kids(c.id).length > 0;
                  const key = `${t.id}:${c.id}`;
                  return (
                    <span key={c.id} className={cn("inline-flex h-9 items-center overflow-hidden rounded-full border text-sm transition-colors duration-150", on ? "border-primary bg-primary-soft font-medium text-primary" : some ? "border-primary/60 border-dashed bg-primary-soft/40 text-primary" : "bg-surface text-text-muted")}>
                      <button type="button" disabled={!canEdit} aria-pressed={on} onClick={() => toggle(t, c.id)} className={cn("inline-flex h-full items-center gap-1.5 pl-3 disabled:cursor-default", expandable ? "pr-1.5" : "pr-3", canEdit && !on && "hover:text-text")}>
                        <Icon className="size-4" strokeWidth={1.75} />{c.name}{some && <span className="text-xs font-normal">(some)</span>}
                      </button>
                      {expandable && <button type="button" onClick={() => setOpen(open === key ? null : key)} aria-expanded={open === key} aria-label={`Choose inside ${c.name}`} className="grid h-full w-7 place-items-center border-l border-current/20 hover:bg-primary/10"><ChevronDown className={cn("size-3.5 transition-transform", open === key && "rotate-180")} strokeWidth={2} /></button>}
                    </span>
                  );
                })}
              </div>
              {roots(categories).filter((c) => open === `${t.id}:${c.id}`).map((c) => (
                <div key={c.id} className="mt-2 rounded-xl border bg-surface-muted/40 p-3">
                  <p className="mb-2 text-xs text-text-muted">Inside {c.name}: tick only the parts this food type offers. Ticking {c.name} itself offers all of it.</p>
                  <SubTicks parentId={c.id} depth={0} t={t} kids={kids} toggle={toggle} canEdit={canEdit} />
                </div>
              ))}
              {t.categoryIds.length === 0 && <p className="mt-2 text-xs text-warning">Tick at least one category, or this food type shows an empty menu.</p>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/** The categories under one, each tickable, with theirs nested below. */
function SubTicks({ parentId, depth, t, kids, toggle, canEdit }: { parentId: string; depth: number; t: FoodType; kids: (id: string) => { id: string; name: string }[]; toggle: (t: FoodType, id: string) => void; canEdit: boolean }) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", depth > 0 && "mt-1.5 border-l pl-3")}>
      {kids(parentId).map((c) => {
        const on = t.categoryIds.includes(c.id);
        const inherited = !on && t.categoryIds.some((x) => x !== c.id && isWithin(c.id, x));
        return (
          <div key={c.id} className="w-full sm:w-auto">
            <button type="button" disabled={!canEdit} aria-pressed={on} onClick={() => toggle(t, c.id)} className={cn("inline-flex h-8 items-center rounded-full border px-3 text-xs transition-colors disabled:cursor-default", on ? "border-primary bg-primary-soft font-medium text-primary" : inherited ? "border-primary/40 text-primary/80" : "bg-surface text-text-muted hover:text-text")}>
              {c.name}{inherited && " ✓"}
            </button>
            {kids(c.id).length > 0 && <SubTicks parentId={c.id} depth={depth + 1} t={t} kids={kids} toggle={toggle} canEdit={canEdit} />}
          </div>
        );
      })}
    </div>
  );
}
