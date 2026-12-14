"use client";

import Link from "next/link";
import { Select } from "@/components/ui/input";
import { orderSource } from "@/lib/menu-order";
import { useFoodTypes } from "@/lib/services";
import { useStore } from "@/lib/store";
import type { Order } from "@/lib/types";
import { fmtDate } from "@/lib/utils";

/**
 * Order → Documents: which menu order each event's menu prints in on the PDFs below (menu card, confirmation,
 * letterhead menu, small quotation). Set in Step 2 while booking; changed here once the booking is confirmed.
 */
export function EventMenuOrders({ order }: { order: Order }) {
  const docs = useStore((s) => s.tenant.docs);
  const ready = useStore((s) => s.menuOrderReady);
  const setEventMenuOrder = useStore((s) => s.setEventMenuOrder);
  const foodTypes = useFoodTypes();
  const orders = docs?.menuOrders ?? [];
  if (!ready) return null;
  if (!orders.length) return <p className="text-xs text-text-muted">Menus print A to Z. <Link href="/settings?tab=menu-order" className="text-primary hover:underline">Set your own menu order</Link> (Soup → Live counter → Sweets…).</p>;
  const fns = [...order.functions].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return (
    <div className="rounded-xl border bg-surface-muted/40 p-3">
      <p className="mb-2 text-xs font-medium text-text-muted">Menu PDF order · the sequence each event&apos;s dishes print in (<Link href="/settings?tab=menu-order" className="text-primary hover:underline">edit orders</Link>)</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {fns.map((f) => (
          <label key={f.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 truncate" data-no-title-case>{f.name}{f.date ? ` · ${fmtDate(f.date, { day: "numeric", month: "short" })}` : ""}</span>
            <span className="w-52 shrink-0">
              <Select aria-label={`Menu PDF order for ${f.name}`} value={f.menuOrderId && orders.some((o) => o.id === f.menuOrderId) ? f.menuOrderId : ""} onChange={(e) => setEventMenuOrder(order.id, f.id, e.target.value || undefined)}>
                <option value="">{`Auto: ${orderSource(f, docs, foodTypes)}`}</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.name || "Untitled order"}</option>)}
              </Select>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
