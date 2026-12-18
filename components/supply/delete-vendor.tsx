"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/sheet";
import { useOps } from "@/lib/operations";
import { useStaff } from "@/lib/staff";
import { useStore } from "@/lib/store";
import { vendorBalance } from "@/lib/supply";
import { useSupply } from "@/lib/supply-store";
import type { Vendor } from "@/lib/supply-types";
import { money } from "@/lib/utils";
import { linkText, vendorLinks } from "@/lib/vendor-links";

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0900-\u0aff]/g, "");

/** Letters to change to turn one name into the other, to spot a copy typed slightly differently ("Dilip Khamn"). */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

/**
 * Deleting a vendor added twice or by mistake. Refused while anything in the accounts points at them (bills,
 * payments, purchase or agency orders, contractor payments, a pending balance) or a booking's service is supplied
 * by them; the store asks the database again before deleting. Their rates and price list go with them; dishes,
 * workers and vehicles that name them are kept, without the link.
 */
export function DeleteVendorDialog({ vendor, open, onOpenChange, onDeleted }: { vendor: Vendor; open: boolean; onOpenChange: (open: boolean) => void; onDeleted?: () => void }) {
  const { vendors, bills, vendorPayments, purchaseOrders, outsourceOrders, vendorRates, vendorItems, deleteVendor } = useSupply();
  const orders = useStore((s) => s.orders);
  const items = useStore((s) => s.items);
  const workerPayments = useStaff((s) => s.payments);
  const workers = useStaff((s) => s.workers);
  const vehicles = useOps((s) => s.vehicles);
  const [busy, setBusy] = React.useState(false);

  const links = vendorLinks(vendor.id, { bills, vendorPayments, purchaseOrders, outsourceOrders, workerPayments, orders });
  const balance = vendorBalance(vendor.id, bills, vendorPayments).balance;
  const blocked = links.length > 0 || Math.abs(balance) > 0.005;
  const me = plain(vendor.name);
  const twin = vendors.find((v) => v.id !== vendor.id && me.length > 3 && distance(plain(v.name), me) <= 2);
  const goes = [
    vendorRates.filter((r) => r.vendorId === vendor.id).length && `${vendorRates.filter((r) => r.vendorId === vendor.id).length} raw material rates`,
    vendorItems.filter((v) => v.vendorId === vendor.id).length && `${vendorItems.filter((v) => v.vendorId === vendor.id).length} lines of their price list`,
  ].filter(Boolean) as string[];
  const unlinked = [
    items.filter((i) => i.agencyId === vendor.id).length && `${items.filter((i) => i.agencyId === vendor.id).length} dishes made by them`,
    workers.filter((w) => w.contractorId === vendor.id).length && `${workers.filter((w) => w.contractorId === vendor.id).length} workers under them`,
    vehicles.filter((v) => v.vendorId === vendor.id).length && `${vehicles.filter((v) => v.vendorId === vendor.id).length} vehicles hired from them`,
  ].filter(Boolean) as string[];

  const remove = async () => {
    setBusy(true);
    try {
      await deleteVendor(vendor.id);
      // Workers and vehicles that named them were let go of by the database; read them again.
      void Promise.all([useStaff.getState().load(), useOps.getState().load()]).catch(() => undefined);
      toast(`${vendor.name} deleted`);
      onOpenChange(false);
      onDeleted?.();
    } catch (e) {
      toast.error("The vendor was not deleted", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !busy && onOpenChange(o)}
      title={blocked ? `${vendor.name} cannot be deleted` : `Delete ${vendor.name}?`}
      description={blocked ? "They are part of your accounts. Deleting them would break the purchase and payment records, so they are kept." : "For a vendor added twice or by mistake. This cannot be undone."}
      footer={
        blocked ? (
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
        ) : (
          <>
            <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>Keep vendor</Button>
            <Button variant="danger" disabled={busy} onClick={remove}><Trash2 strokeWidth={1.75} />{busy ? "Deleting…" : "Delete vendor"}</Button>
          </>
        )
      }
    >
      <div className="space-y-3 text-sm">
        <p className="rounded-lg border bg-surface-muted/50 px-3 py-2"><span className="font-medium" data-no-title-case>{vendor.name}</span> · {vendor.phone || "no phone"}</p>
        {twin && !blocked && <p className="text-text-muted">Looks like a copy of <span className="font-medium text-text" data-no-title-case>{twin.name}</span>{twin.phone ? ` (${twin.phone})` : ""}, which stays.</p>}
        {blocked ? (
          <div className="flex gap-2 rounded-lg bg-warning/10 p-3 text-warning">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
            <div>
              <p className="font-medium">Linked to:</p>
              <ul className="mt-1 list-disc pl-5">
                {links.map((l) => <li key={l.what}>{linkText(l)}</li>)}
                {Math.abs(balance) > 0.005 && <li data-no-title-case>{balance > 0 ? `${money(balance)} still to pay them` : `${money(-balance)} paid in advance to them`}</li>}
              </ul>
              {twin && <p className="mt-2">A similar vendor, <span className="font-medium" data-no-title-case>{twin.name}</span>{twin.phone ? "" : " (no phone)"}, is also on the list. If that one is the copy, delete it instead.</p>}
            </div>
          </div>
        ) : (
          <>
            {goes.length > 0 && (
              <div>
                <p className="font-medium">This also deletes:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-text-muted">{goes.map((g) => <li key={g}>{g}</li>)}</ul>
              </div>
            )}
            {unlinked.length > 0 && (
              <div>
                <p className="font-medium">Kept, without this vendor:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-text-muted">{unlinked.map((g) => <li key={g}>{g}</li>)}</ul>
              </div>
            )}
            {!goes.length && !unlinked.length && <p className="text-text-muted">Nothing else uses this vendor.</p>}
          </>
        )}
      </div>
    </Modal>
  );
}
