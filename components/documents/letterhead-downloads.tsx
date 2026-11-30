"use client";

import Link from "next/link";
import * as React from "react";
import { DownloadPdf } from "@/components/documents/doc-actions";
import { Select } from "@/components/ui/input";
import { defaultDesign, designsOf } from "@/lib/letterhead";
import { useStore } from "@/lib/store";
import type { Order } from "@/lib/types";
import { fmtDate } from "@/lib/utils";

/**
 * Order → Documents: the menu on the caterer's letterhead, for every event or one at a time. With uploaded designs,
 * a picker chooses which letterhead this booking's menu is printed on; it starts at the account's default.
 */
export function LetterheadDownloads({ order }: { order: Order }) {
  const letterhead = useStore((s) => s.tenant.docs?.letterhead);
  const designs = letterhead ? designsOf(letterhead) : [];
  const fallback = letterhead?.style === "upload" && designs.length ? defaultDesign(letterhead)!.id : "designed";
  const [picked, setPicked] = React.useState<string>();
  const design = picked && (picked === "designed" || designs.some((d) => d.id === picked)) ? picked : fallback;
  const fns = [...order.functions].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return (
    <div className="border-t pt-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <p className="text-xs font-medium text-text-muted">
          Menu on your letterhead
          {!letterhead && <> · <Link href="/settings?tab=documents" className="text-primary hover:underline">add your logo and details</Link></>}
        </p>
        {designs.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-text-muted" data-no-title-case>
            <span>Print on</span>
            <Select aria-label="Letterhead to print the menu on" value={design} onChange={(e) => setPicked(e.target.value)} className="!h-9 w-auto min-w-48 text-sm text-text">
              {designs.map((d) => <option key={d.id} value={d.id}>{d.name}{d.id === fallback ? " (default)" : ""}</option>)}
              <option value="designed">Designed letterhead{fallback === "designed" ? " (default)" : ""}</option>
            </Select>
          </label>
        )}
        {designs.length === 0 && <span className="text-xs text-text-muted">· designed letterhead</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        <DownloadPdf kind="letterhead" id={order.id} lang="en" design={design} variant="primary" label={fns.length > 1 ? `Letterhead menu · all ${fns.length} events` : "Letterhead menu"} />
        {fns.length > 1 && fns.map((f) => <DownloadPdf key={f.id} kind="letterhead" id={order.id} event={f.id} design={design} lang="en" variant="ghost" label={`${f.name}${f.date ? ` · ${fmtDate(f.date, { day: "numeric", month: "short" })}` : ""}`} />)}
      </div>
    </div>
  );
}
