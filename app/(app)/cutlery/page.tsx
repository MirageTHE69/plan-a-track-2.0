"use client";

/* eslint-disable @next/next/no-img-element -- item photos from the account's own storage, shown small */

import { ClipboardList, ImagePlus, Plus, Trash2, Wine } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { toast } from "sonner";
import { EmptyState, MoneyInput, PageHeader } from "@/components/shared/blocks";
import { ChallanBadge } from "@/components/supply/challan";
import { AssetThumb, Num, SupplyGate } from "@/components/supply/common";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { Card, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { Sheet } from "@/components/ui/sheet";
import { mediaUrl } from "@/lib/db";
import { useStore } from "@/lib/store";
import { challanLoss } from "@/lib/supply";
import { useSupply } from "@/lib/supply-store";
import type { Asset, RuleBasis } from "@/lib/supply-types";
import { cn, fmtDate, missingFirst, money, num, rate } from "@/lib/utils";
import { Badge } from "@/components/shared/badges";

const categories = ["Crockery", "Cutlery", "Glassware", "Serving", "Kitchen", "Furniture", "Linen", "Other"];
const bases: { id: RuleBasis; label: string }[] = [
  { id: "per_guest", label: "Per guest" },
  { id: "per_guests", label: "For every so many guests (slab)" },
  { id: "per_dish", label: "Per dish on the menu" },
  { id: "per_function", label: "Fixed number per function" },
  { id: "manual", label: "Entered by hand each time" },
];

function ruleText(a: Asset, categoryName?: string) {
  if (a.ruleBasis === "per_guest") return `${a.ruleValue} per guest`;
  if (a.ruleBasis === "per_dish") return `${a.ruleValue} per ${categoryName ? `${categoryName.toLowerCase()} dish` : "dish"}`;
  if (a.ruleBasis === "per_function") return `${a.ruleValue} per function`;
  if (a.ruleBasis === "per_guests") return a.ruleGuests ? `${a.ruleValue} per ${a.ruleGuests} guests` : "Set the guests per slab";
  return "By hand";
}

function AssetSheet({ asset, onClose }: { asset?: Asset; onClose: () => void }) {
  const menuCategories = useStore((s) => s.categories);
  const saveAsset = useSupply((s) => s.saveAsset);
  const chargesReady = useStore((s) => s.chargesReady);
  const photosReady = useStore((s) => s.assetPhotosReady);
  const slabsReady = useStore((s) => s.guestSlabsReady);
  const [form, setForm] = React.useState<Omit<Asset, "id">>(() => asset ?? { name: "", category: "Crockery", totalQty: 0, replacementCost: 0, location: "", ruleBasis: "per_guest", ruleValue: 1 });
  const slab = form.ruleGuests ?? 0;
  const perSlab = Math.ceil(form.ruleValue);
  const example = form.ruleBasis === "per_guests" ? (slab > 0 ? `Up to ${num(slab)} guests: ${num(perSlab)}. ${num(slab + 1)} to ${num(slab * 2)}: ${num(perSlab * 2)}. ${num(slab * 2 + 1)} to ${num(slab * 3)}: ${num(perSlab * 3)}.` : "Type how many guests one slab covers.") : form.ruleBasis === "per_guest" ? `300 guests need ${num(Math.ceil(300 * form.ruleValue))}.` : form.ruleBasis === "per_dish" ? `A menu with 5 such dishes needs ${num(Math.ceil(5 * form.ruleValue))}.` : form.ruleBasis === "per_function" ? `Every function gets ${num(Math.ceil(form.ruleValue))}.` : "Nothing is added automatically.";
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()} title={asset ? asset.name : "Add item"} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!form.name.trim() || (form.ruleBasis === "per_guests" && !(slab > 0))} onClick={() => { saveAsset({ ...form, name: form.name.trim(), id: asset?.id }); toast.success(asset ? "Item updated" : "Item added"); onClose(); }}>Save</Button></>}>
      <div className="grid grid-cols-2 gap-3">
        {photosReady && <AssetPhoto path={form.photoPath} name={form.name} onChange={(photoPath) => setForm((f) => ({ ...f, photoPath }))} />}
        <Field label="Item" className="col-span-2"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Dinner plate" /></Field>
        <Field label="Category"><Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{categories.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Storage location"><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Godown rack 3" /></Field>
        <Field label="Total you own"><Num className="text-left" value={form.totalQty} onChange={(v) => setForm({ ...form, totalQty: Math.round(v) })} /></Field>
        <Field label="Replacement cost each" hint="Used to value breakage and loss."><MoneyInput value={form.replacementCost} onChange={(v) => setForm({ ...form, replacementCost: v })} /></Field>
        {chargesReady && <Field label="Rent per piece" className="col-span-2" hint="What the client is charged for one piece for one event. Fills in when cutlery is added to an event in a quotation or booking."><MoneyInput label="Rent per piece" value={form.rentRate ?? 0} onChange={(v) => setForm({ ...form, rentRate: v })} /></Field>}
        <Field label="How many does an event need?" className="col-span-2"><Select value={form.ruleBasis} onChange={(e) => setForm({ ...form, ruleBasis: e.target.value as RuleBasis })}>{bases.filter((b) => b.id !== "per_guests" || slabsReady || form.ruleBasis === "per_guests").map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</Select></Field>
        {form.ruleBasis === "per_guests" && <Field label="Guests per slab" hint="150 means one set for up to 150 guests, two for 151 to 300."><Num className="text-left" value={form.ruleGuests ?? 0} onChange={(v) => setForm({ ...form, ruleGuests: Math.max(0, Math.round(v)) || undefined })} /></Field>}
        {form.ruleBasis !== "manual" && <Field label={form.ruleBasis === "per_guests" ? "Quantity per slab" : "Quantity"} hint={example}><Num className="text-left" value={form.ruleValue} onChange={(v) => setForm({ ...form, ruleValue: v })} /></Field>}
        {form.ruleBasis === "per_dish" && (
          <Field label="Count dishes from"><Select value={form.ruleCategoryId ?? ""} onChange={(e) => setForm({ ...form, ruleCategoryId: e.target.value || undefined })}><option value="">Every category</option>{menuCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        )}
      </div>
    </Sheet>
  );
}

/** The item's photo: upload from the phone or computer (it goes to the account's own storage), replace or remove. */
function AssetPhoto({ path, name, onChange }: { path?: string; name: string; onChange: (path: string | undefined) => void }) {
  const uploadMedia = useStore((s) => s.uploadMedia);
  const input = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) return toast.error("Choose a photo (JPG, PNG or WEBP)");
    if (file.size > 8 * 1024 * 1024) return toast.error("That photo is over 8 MB", { description: "Send it to yourself on WhatsApp and save it again; that makes it smaller." });
    setBusy(true);
    try {
      onChange(await uploadMedia(file, file.name));
    } catch (e) {
      toast.error("The photo was not uploaded", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="col-span-2 flex items-center gap-3">
      {path ? <img src={mediaUrl(path)} alt={name || "Item photo"} className="size-24 shrink-0 rounded-xl border bg-white object-cover" /> : <span className="grid size-24 shrink-0 place-items-center rounded-xl border border-dashed text-text-muted"><Wine className="size-8" strokeWidth={1.25} /></span>}
      <div className="min-w-0">
        <p className="text-sm font-medium">Photo</p>
        <p className="text-xs text-text-muted">A photo of the item, to know it at a glance in the godown and at dispatch.</p>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" capture="environment" className="sr-only" tabIndex={-1} aria-label="Choose a photo of the item" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        <div className="mt-1.5 flex gap-1">
          <Button loading={busy} onClick={() => input.current?.click()}><ImagePlus strokeWidth={1.75} />{path ? "Replace photo" : "Add photo"}</Button>
          {path && <Button variant="ghost" aria-label="Remove the photo" onClick={() => onChange(undefined)}><Trash2 strokeWidth={1.75} /></Button>}
        </div>
      </div>
    </div>
  );
}

export default function CutleryPage() {
  const { assets, challans } = useSupply();
  const orders = useStore((s) => s.orders);
  const clients = useStore((s) => s.clients);
  const menuCategories = useStore((s) => s.categories);
  const chargesReady = useStore((s) => s.chargesReady);
  const [open, setOpen] = React.useState<string | "new" | null>(null);
  const out = new Map<string, number>();
  for (const c of challans) if (c.status === "issued") for (const l of c.lines) out.set(l.assetId, (out.get(l.assetId) ?? 0) + Math.max(0, l.issued - l.rentedQty));
  const value = assets.reduce((s, a) => s + a.totalQty * a.replacementCost, 0);

  return (
    <>
      <PageHeader title="Cutlery" subtitle="Crockery, serving ware and equipment: what you own, what is out, and what came back." action={<Button variant="primary" onClick={() => setOpen("new")}><Plus strokeWidth={2} /><span className="max-sm:hidden">Add item</span></Button>} />
      <SupplyGate>
        <Tabs defaultValue="items">
          <TabsList>
            <TabsTrigger value="items"><Wine className="size-5" strokeWidth={1.75} />Items</TabsTrigger>
            <TabsTrigger value="challans"><ClipboardList className="size-5" strokeWidth={1.75} />Challans{challans.some((c) => c.status === "issued") && <span className="tnum rounded-full bg-surface-muted px-1.5 text-xs">{challans.filter((c) => c.status === "issued").length} out</span>}</TabsTrigger>
          </TabsList>

          <TabsContent value="items">
            {assets.length === 0 ? (
              <EmptyState icon={Wine} title="No items yet" help="Add plates, spoons, chafing dishes, counters and the rest, with a rule for how many each event needs." action={<Button variant="primary" onClick={() => setOpen("new")}>Add item</Button>} />
            ) : (
              <>
                <p className="tnum mb-2 text-xs text-text-muted">{assets.length} items · replacement value {money(value)}</p>
                <Card className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead className="bg-surface-muted text-left text-xs text-text-muted"><tr><th className="px-4 py-3 font-medium">Item</th><th className="px-4 py-3 text-right font-medium">Own</th><th className="px-4 py-3 text-right font-medium">Out now</th><th className="px-4 py-3 font-medium">Requirement rule</th><th className="px-4 py-3 text-right font-medium">Replacement</th>{chargesReady && <th className="px-4 py-3 text-right font-medium">Rent</th>}</tr></thead>
                    <tbody className="tnum divide-y">
                      {missingFirst(assets, (a) => a.name, (a) => !(a.replacementCost > 0)).map((a) => (
                        <tr key={a.id} tabIndex={0} onClick={() => setOpen(a.id)} onKeyDown={(e) => e.key === "Enter" && setOpen(a.id)} className="cursor-pointer hover:bg-surface-muted/60">
                          <td className="px-4 py-2.5"><span className="flex items-center gap-3"><AssetThumb asset={a} /><span className="min-w-0"><span className="font-medium">{a.name}</span>{!(a.replacementCost > 0) && <Badge tone="warning" className="ml-2 align-middle">No price</Badge>}<span className="block text-xs text-text-muted">{a.category}{a.location ? ` · ${a.location}` : ""}</span></span></span></td>
                          <td className="px-4 py-2.5 text-right font-medium">{num(a.totalQty)}</td>
                          <td className={cn("px-4 py-2.5 text-right", out.get(a.id) ? "text-primary" : "text-text-muted")}>{out.get(a.id) ? num(out.get(a.id)!) : "–"}</td>
                          <td className="px-4 py-2.5 text-text-muted">{ruleText(a, menuCategories.find((c) => c.id === a.ruleCategoryId)?.name)}</td>
                          <td className="px-4 py-2.5 text-right">{rate(a.replacementCost)}</td>
                          {chargesReady && <td className="px-4 py-2.5 text-right">{a.rentRate ? rate(a.rentRate) : "–"}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </>
            )}
          </TabsContent>

          <TabsContent value="challans">
            {challans.length === 0 ? (
              <EmptyState icon={ClipboardList} title="No challans yet" help="Open an order, go to its Cutlery tab and press Work out the cutlery. The counts come from the guests and the menu." action={<Button variant="primary" asChild><Link href="/orders">Open orders</Link></Button>} />
            ) : (
              <Card className="divide-y">
                {challans.map((c) => {
                  const order = orders.find((o) => o.id === c.orderId);
                  const fn = order?.functions.find((f) => f.id === c.functionId);
                  const loss = challanLoss(c, assets);
                  return (
                    <Link key={c.id} href={`/orders/${c.orderId}?tab=cutlery`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-muted/60">
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{clients.find((x) => x.id === order?.clientId)?.name} · {fn?.name}</span><span className="tnum block truncate text-xs text-text-muted">{c.number} · {fn ? fmtDate(fn.date, { day: "numeric", month: "short" }) : ""} · {c.lines.length} items</span></span>
                      {loss > 0 && <span className="tnum text-sm text-danger">{money(loss)} loss</span>}
                      <ChallanBadge status={c.status} />
                    </Link>
                  );
                })}
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </SupplyGate>
      {open && <AssetSheet key={open} asset={assets.find((a) => a.id === open)} onClose={() => setOpen(null)} />}
    </>
  );
}
