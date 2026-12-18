import type { WorkerPayment } from "./staff";
import type { OutsourceOrder, PurchaseOrder, VendorBill, VendorPayment } from "./supply-types";
import type { Order } from "./types";

/** One kind of record that ties a vendor to the books, and how many there are. */
export interface VendorLink { what: string; many: string; count: number }

/**
 * What keeps a vendor from being deleted: anything in the accounts (bills, payments, purchase and agency orders,
 * contractor payments) or a booking's service line supplied by them. Rates, the price list, dishes, cutlery,
 * workers and vehicles that only point at the vendor do not block it; they are let go of.
 */
export function vendorLinks(
  vendorId: string,
  d: { bills: VendorBill[]; vendorPayments: VendorPayment[]; purchaseOrders: PurchaseOrder[]; outsourceOrders: OutsourceOrder[]; workerPayments: WorkerPayment[]; orders: Order[] },
): VendorLink[] {
  const bookings = d.orders.filter((o) => o.functions.some((f) => f.charges?.some((c) => c.vendorId === vendorId)));
  return [
    { what: "bill", many: "bills", count: d.bills.filter((b) => b.vendorId === vendorId).length },
    { what: "payment", many: "payments", count: d.vendorPayments.filter((p) => p.vendorId === vendorId).length },
    { what: "purchase order", many: "purchase orders", count: d.purchaseOrders.filter((p) => p.vendorId === vendorId).length },
    { what: "agency order", many: "agency orders", count: d.outsourceOrders.filter((o) => o.vendorId === vendorId).length },
    { what: "contractor payment", many: "contractor payments", count: d.workerPayments.filter((p) => p.contractorId === vendorId).length },
    { what: "booking with a service from them", many: "bookings with a service from them", count: bookings.length },
  ].filter((l) => l.count > 0);
}

export const linkText = (l: VendorLink) => `${l.count} ${l.count === 1 ? l.what : l.many}`;
