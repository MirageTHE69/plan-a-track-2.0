"use client";

import { CalendarDays } from "lucide-react";
import { Chip } from "@/components/ui/primitives";
import type { Order } from "@/lib/types";
import { fmtDate, num } from "@/lib/utils";

/** Bookings the kitchen and the venue team work on: everything not cancelled. Tentative ones are shown with a tag. */
export const onDuty = (o: Order) => o.status !== "cancelled";

/** The next days (from `from`, that day left out) that have at least one function, with how many and the guests. */
export function nextEventDays(orders: Order[], from: string, count = 6) {
  const days = new Map<string, { functions: number; guests: number; tentative: boolean }>();
  for (const o of orders) {
    if (!onDuty(o)) continue;
    for (const f of o.functions) {
      if (f.date <= from) continue;
      const d = days.get(f.date) ?? { functions: 0, guests: 0, tentative: true };
      d.functions += 1;
      d.guests += f.pax;
      d.tentative &&= o.status === "tentative";
      days.set(f.date, d);
    }
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(0, count).map(([date, d]) => ({ date, ...d }));
}

/** Shown when the picked day is empty, so the team is one tap from the next day with work. */
export function NextEventDays({ orders, from, onPick }: { orders: Order[]; from: string; onPick: (date: string) => void }) {
  const days = nextEventDays(orders, from);
  if (!days.length) return null;
  return (
    <div className="mt-4">
      <p className="flex items-center gap-1.5 text-sm font-medium text-text-muted"><CalendarDays className="size-4" strokeWidth={1.75} />Next days with functions</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {days.map((d) => (
          <Chip key={d.date} onClick={() => onPick(d.date)}>
            <span className="tnum">{fmtDate(d.date, { weekday: "short", day: "numeric", month: "short" })}</span>
            <span className="tnum text-xs">· {num(d.functions)} {d.functions === 1 ? "function" : "functions"}, {num(d.guests)} guests{d.tentative ? " · tentative" : ""}</span>
          </Chip>
        ))}
      </div>
    </div>
  );
}
