"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/sheet";
import { useBilling } from "@/lib/billing";
import { paidAmount } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { useSupply } from "@/lib/supply-store";
import type { Order } from "@/lib/types";
import { fmtDate, money } from "@/lib/utils";

/**
 * Deleting a booking that is not needed (made by mistake, a test, a duplicate). Unlike Cancel order, nothing is kept:
 * its events and menus, payments, proforma invoices, agency orders, staff tasks and cutlery go with it. A booking
 * with a tax invoice or credit note cannot be deleted (GST records are kept); the dialog says to cancel it instead.
 * With money received, DELETE has to be typed. Only the owner sees it.
 */
export function DeleteOrderDialog({ order, open, onOpenChange, onDeleted }: { order: Order | null; open: boolean; onOpenChange: (open: boolean) => void; onDeleted?: () => void }) {
  const deleteOrder = useStore((s) => s.deleteOrder);
  const client = useStore((s) => s.clients.find((c) => c.id === order?.clientId));
  const quote = useStore((s) => s.quotations.find((q) => q.id === order?.quotationId));
  const allInvoices = useBilling((s) => s.invoices);
  const allCredits = useBilling((s) => s.credits);
  const allWorks = useSupply((s) => s.outsourceOrders);
  const [withQuote, setWithQuote] = React.useState(true);
  const [typed, setTyped] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [shownFor, setShownFor] = React.useState<string>();
  // Opened for another booking: start again.
  if (open && order && shownFor !== order.id) {
    setShownFor(order.id);
    setTyped("");
    setWithQuote(true);
  }
  if (!order) return null;

  const invoices = allInvoices.filter((i) => i.orderId === order.id);
  const credits = allCredits.filter((c) => c.orderId === order.id);
  const works = allWorks.filter((w) => w.orderId === order.id && w.status !== "cancelled");
  const paid = paidAmount(order.payments);
  const tax = invoices.filter((i) => i.kind === "tax");
  const proforma = invoices.filter((i) => i.kind === "proforma");
  const blocked = tax.length > 0 || credits.length > 0;
  const needsTyping = paid > 0;
  const dates = order.functions.map((f) => f.date).sort();
  const goes = [
    `${order.functions.length} ${order.functions.length === 1 ? "event" : "events"} with their menus, charges and kitchen guests`,
    order.payments.length > 0 && `${order.payments.length} ${order.payments.length === 1 ? "payment" : "payments"} of ${money(paid)} in all, and their receipts`,
    proforma.length > 0 && `${proforma.length} proforma ${proforma.length === 1 ? "invoice" : "invoices"} (${proforma.map((i) => i.number).join(", ")})`,
    works.length > 0 && `${works.length} agency ${works.length === 1 ? "order" : "orders"} (${works.map((w) => w.number).join(", ")})`,
    "staff tasks, cutlery issued and event-day records for it",
  ].filter(Boolean) as string[];

  const remove = async () => {
    setBusy(true);
    try {
      await deleteOrder(order.id, withQuote && !!quote);
      toast(`Order ${order.number} deleted`);
      onOpenChange(false);
      onDeleted?.();
    } catch (e) {
      toast.error("The order was not deleted", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !busy && onOpenChange(o)}
      title={blocked ? `${order.number} cannot be deleted` : `Delete order ${order.number}?`}
      description={blocked ? "It has a tax invoice or a credit note. GST records must be kept, so cancel the order instead: it stays in Cancelled with its invoices." : "Use this for a booking that is not needed: made by mistake, a test or a duplicate. It is removed for good and cannot be undone. If the client may come back, cancel the order instead."}
      footer={
        blocked ? (
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
        ) : (
          <>
            <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>Keep order</Button>
            <Button variant="danger" disabled={busy || (needsTyping && typed.trim().toUpperCase() !== "DELETE")} onClick={remove}><Trash2 strokeWidth={1.75} />{busy ? "Deleting…" : "Delete order"}</Button>
          </>
        )
      }
    >
      <div className="space-y-3 text-sm">
        <p className="rounded-lg border bg-surface-muted/50 px-3 py-2">
          <span className="font-medium" data-no-title-case>{client?.name ?? "Client"}</span> · {order.eventType} · {dates.length ? fmtDate(dates[0], { day: "numeric", month: "short", year: "numeric" }) : ""}{dates.length > 1 && dates.at(-1) !== dates[0] ? ` to ${fmtDate(dates.at(-1)!, { day: "numeric", month: "short" })}` : ""}
        </p>
        {blocked ? (
          <p className="flex gap-2 rounded-lg bg-warning/10 p-3 text-warning"><AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />{tax.length ? `Tax ${tax.length === 1 ? "invoice" : "invoices"} ${tax.map((i) => i.number).join(", ")}` : "A credit note"} {tax.length === 1 || !tax.length ? "is" : "are"} on this order.</p>
        ) : (
          <>
            <div>
              <p className="font-medium">This also deletes:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-text-muted">{goes.map((g) => <li key={g}>{g}</li>)}</ul>
              <p className="mt-1.5 text-xs text-text-muted">The client stays in Clients. Raw material already bought and expenses stay, without the link to this order.</p>
            </div>
            {quote && (
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={withQuote} onChange={(e) => setWithQuote(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-primary)]" />
                <span>Also delete quotation <span className="tnum font-medium">{quote.number}</span> it was made from. Untick to keep it in Quotations.</span>
              </label>
            )}
            {needsTyping && (
              <div className="space-y-2">
                <p className="flex gap-2 rounded-lg bg-warning/10 p-3 text-warning" data-no-title-case><AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />{money(paid)} has been received on this order. Its payment records are deleted too.</p>
                <Field label="Type DELETE to confirm">
                  <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="DELETE" autoComplete="off" aria-label="Type DELETE to confirm" />
                </Field>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
