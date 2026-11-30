"use client";

import { Check, FileUp, ImagePlus, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";
import { DownloadPdf } from "@/components/documents/doc-actions";
import { LetterheadMenu } from "@/components/documents/letterhead-menu";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { ToggleRow } from "@/components/ui/primitives";
import { mediaUrl } from "@/lib/db";
import { LH_ACCENT, LH_PRIMARY, defaultDesign, defaultLetterhead, designsOf, letterheadFor, sampleBooking } from "@/lib/letterhead";
import { useStore } from "@/lib/store";
import type { Letterhead, LetterheadDesign } from "@/lib/types";
import { cn, uid } from "@/lib/utils";

/**
 * Settings → Documents → Letterhead for menus. Either the designed letterhead filled from the logo, colours and
 * contact details here, or the caterer's own designs uploaded as PDFs or pictures, with the menu printed inside their
 * blank space. Several designs can be kept; one is the default, and Order → Documents → Letterhead menu can pick
 * another for a booking. A blank design gets the company's logo and details printed on it.
 */
export function LetterheadForm() {
  const tenant = useStore((s) => s.tenant);
  const tenantId = useStore((s) => s.tenantId);
  const update = useStore((s) => s.updateTenant);
  const uploadMedia = useStore((s) => s.uploadMedia);
  const docs = tenant.docs!;
  const lh: Letterhead = { ...defaultLetterhead(tenant), ...docs.letterhead };
  const set = (patch: Partial<Letterhead>) => update({ docs: { ...docs, letterhead: { ...lh, ...patch } } });
  const designs = designsOf(lh);
  // Saving the list also drops the single design an older letterhead kept in its own fields (it is in the list now).
  const setDesigns = (next: LetterheadDesign[], patch: Partial<Letterhead> = {}) => set({ designs: next, filePath: undefined, fileType: undefined, fileName: undefined, ...patch });
  const [busy, setBusy] = React.useState("");
  const [pdfPages, setPdfPages] = React.useState<Record<string, number>>({});
  const [editing, setEditing] = React.useState<string>();
  const designInput = React.useRef<HTMLInputElement>(null);
  const replacing = React.useRef<string | undefined>(undefined);
  const booking = React.useMemo(() => sampleBooking(tenant.name), [tenant.name]);
  const current = designs.find((d) => d.id === editing) ?? defaultDesign(lh);
  const defaultId = defaultDesign(lh)?.id;

  const onPicture = async (file: File | undefined, key: "logoPath" | "markPath") => {
    if (!file) return;
    if (!/^image\/(svg\+xml|png|jpe?g|webp)$/.test(file.type)) return toast.error("Use an SVG, PNG or JPG file");
    setBusy(key);
    try {
      set({ [key]: await uploadMedia(file, file.name) });
    } catch (e) {
      toast.error("The picture was not uploaded", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy("");
    }
  };

  /** Uploads a design: a new one in the list, or a new file for the one being replaced. */
  const onDesign = async (file?: File) => {
    const replaceId = replacing.current;
    replacing.current = undefined;
    if (!file) return;
    const name = file.name.toLowerCase();
    if (/\.(docx?|odt|rtf)$/.test(name)) {
      return toast.error("Save the Word file as a PDF first", { description: "Word: File → Save As → PDF (Canva: Download → PDF). Then upload that PDF here; it keeps your design exactly.", duration: 12000 });
    }
    const pdf = file.type === "application/pdf" || name.endsWith(".pdf");
    if (!pdf && !/^image\/(png|jpeg)$/.test(file.type)) return toast.error("Upload a PDF, PNG or JPG file");
    setBusy(replaceId ?? "design");
    try {
      let pages: number | undefined;
      if (pdf) {
        // Read it here first, so a broken or locked PDF is caught now rather than at the first download.
        const { PDFDocument } = await import("pdf-lib");
        try {
          pages = (await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })).getPageCount();
        } catch {
          throw new Error("This PDF could not be read. Save it again as a PDF and upload that.");
        }
      }
      const filePath = await uploadMedia(file, file.name);
      const fileFields = { filePath, fileType: pdf ? ("pdf" as const) : ("image" as const), fileName: file.name };
      if (replaceId) {
        setDesigns(designs.map((d) => (d.id === replaceId ? { ...d, ...fileFields } : d)), { style: "upload" });
        if (pages) setPdfPages((p) => ({ ...p, [replaceId]: pages }));
        toast.success("Letterhead replaced");
      } else {
        // A new design starts blank-paper ready: the company details print on it until that is switched off.
        const added: LetterheadDesign = { id: uid(), name: file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || `Letterhead ${designs.length + 1}`, ...fileFields, top: current?.top ?? 45, bottom: current?.bottom ?? 30, side: current?.side ?? 18, details: true };
        setDesigns([...designs, added], { style: "upload", designId: lh.designId ?? defaultId ?? added.id });
        if (pages) setPdfPages((p) => ({ ...p, [added.id]: pages }));
        setEditing(added.id);
        toast.success(designs.length ? "Another letterhead added" : "Letterhead uploaded", { description: pages && pages > 1 ? "Page 1 is used for the first page, page 2 for the pages after it." : "Set the blank space below, then download a sample." });
      }
    } catch (e) {
      toast.error("The letterhead was not uploaded", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy("");
    }
  };
  const pickFile = (replaceId?: string) => {
    replacing.current = replaceId;
    designInput.current?.click();
  };
  const patchDesign = (id: string, patch: Partial<LetterheadDesign>) => setDesigns(designs.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const removeDesign = (id: string) => {
    const next = designs.filter((d) => d.id !== id);
    setDesigns(next, { designId: lh.designId === id ? next[0]?.id : lh.designId, style: next.length ? lh.style : "designed" });
    if (editing === id) setEditing(undefined);
    toast.success("Letterhead removed", { description: next.length ? undefined : "Menus use the designed letterhead now." });
  };

  const upload = lh.style === "upload";
  const previewLh = letterheadFor(lh, upload ? current?.id : "designed");
  const previewDesign = previewLh.style === "upload" ? current : undefined;
  return (
    <div className="space-y-4" id="letterhead">
      <div>
        <p className="text-sm font-medium">Letterhead for menus</p>
        <p className="text-xs text-text-muted">Each booking&apos;s menu, printed on your letterhead: Order → Documents → Letterhead menu. Page 1 shows only the client and the catering services; the menu starts on page 2.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ["designed", "Designed letterhead", "A cover page with your logo and the booking, then the menu pages with your header, footer and colours."],
          ["upload", "Your own design", "Upload one or more letterheads as PDFs or pictures. The menu is printed inside their blank space."],
        ] as const).map(([id, title, help]) => (
          <button key={id} type="button" aria-pressed={lh.style === id} onClick={() => set({ style: id })} className={cn("relative rounded-xl border-2 p-3 text-left transition-colors", lh.style === id ? "border-primary bg-primary/5" : "hover:border-border")}>
            <p className="text-sm font-medium">{title}</p>
            <p className="text-xs text-text-muted" data-no-title-case>{help}</p>
            {lh.style === id && <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-primary text-primary-fg"><Check className="size-4" strokeWidth={2.5} /></span>}
          </button>
        ))}
      </div>

      <input ref={designInput} type="file" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,application/pdf,image/png,image/jpeg" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onDesign(e.target.files?.[0]); e.target.value = ""; }} />
      {upload ? (
        <div className="space-y-3 rounded-xl border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium">Your letterheads</p>
              <p className="text-xs text-text-muted">Keep as many as you use. The default prints unless you pick another for a booking in Order → Documents.</p>
            </div>
            <Button variant={designs.length ? "secondary" : "primary"} loading={busy === "design"} onClick={() => pickFile()}>{designs.length ? <Plus strokeWidth={1.75} /> : <FileUp strokeWidth={1.75} />}{designs.length ? "Upload another letterhead" : "Upload your letterhead"}</Button>
          </div>
          {designs.length === 0 ? (
            <p className="rounded-lg border border-dashed p-4 text-center text-xs text-text-muted">A4 PDF, PNG or JPG. From Word or Canva, save or download it as a PDF. Until one is uploaded, menus use the designed letterhead.</p>
          ) : (
            <ul className="divide-y rounded-xl border">
              {designs.map((d) => {
                const on = current?.id === d.id;
                return (
                  <li key={d.id} className={cn("space-y-1 px-3 py-2", on && "bg-primary/5")}>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => setEditing(d.id)} aria-pressed={on} aria-label={`Edit ${d.name}`} className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", on ? "border-primary bg-primary text-primary-fg" : "border-border")}>{on && <Check className="size-3" strokeWidth={3} />}</button>
                      <Input aria-label="Letterhead name" value={d.name} onChange={(e) => patchDesign(d.id, { name: e.target.value })} onFocus={() => setEditing(d.id)} className="!h-9 min-w-0 flex-1" data-no-title-case />
                      {d.id === defaultId ? (
                        <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-primary-soft px-2.5 text-xs font-medium text-primary"><Star className="size-3.5" strokeWidth={2} />Default</span>
                      ) : (
                        <Button variant="ghost" className="!h-8 shrink-0" onClick={() => { set({ designId: d.id }); toast.success(`${d.name} is the default letterhead`); }}><Star strokeWidth={1.75} />Make default</Button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pl-7">
                      <a href={mediaUrl(d.filePath)} target="_blank" rel="noreferrer" className="max-w-56 truncate text-xs text-primary hover:underline" data-no-title-case title={d.fileName}>{d.fileName}</a>
                      <span className="text-xs text-text-muted">{d.fileType === "image" ? "picture" : pdfPages[d.id] ? `PDF, ${pdfPages[d.id]} ${pdfPages[d.id] === 1 ? "page" : "pages"}` : "PDF"}</span>
                      <span className="flex-1" />
                      <Button variant="ghost" className="!h-8" loading={busy === d.id} onClick={() => pickFile(d.id)}><FileUp strokeWidth={1.75} />Replace</Button>
                      <Button variant="ghost" size="icon" aria-label={`Remove ${d.name}`} onClick={() => removeDesign(d.id)}><Trash2 strokeWidth={1.75} /></Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {current && (
            <div className="space-y-3 rounded-xl bg-surface-muted/50 p-3">
              <p className="text-sm font-medium" data-no-title-case>Settings for {current.name}</p>
              <p className="text-xs text-text-muted">A PDF with two pages: the first is used for page 1 (the booking details), the second for the menu pages.</p>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Space at the top" hint="In mm, for your header"><Input type="number" min={0} max={150} value={current.top} onChange={(e) => patchDesign(current.id, { top: clampMm(e.target.value, 150) })} /></Field>
                <Field label="Space at the bottom" hint="In mm, for your footer"><Input type="number" min={0} max={150} value={current.bottom} onChange={(e) => patchDesign(current.id, { bottom: clampMm(e.target.value, 150) })} /></Field>
                <Field label="Space at the sides" hint="In mm"><Input type="number" min={0} max={60} value={current.side} onChange={(e) => patchDesign(current.id, { side: clampMm(e.target.value, 60) })} /></Field>
              </div>
              <div className="rounded-lg border bg-surface p-3">
                <ToggleRow checked={!!current.details} onCheckedChange={(details) => patchDesign(current.id, { details })} label="Blank letterhead: print my company details on it" help="Your logo, name, tagline, phone numbers and email at the top of the blank space, and your address at the foot. Turn off if the design already has them." />
              </div>
              {current.details && <DetailsFields lh={lh} set={set} busy={busy} onPicture={onPicture} watermark={false} />}
              <Colours lh={lh} set={set} />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border p-4">
          <DetailsFields lh={lh} set={set} busy={busy} onPicture={onPicture} watermark />
          <Colours lh={lh} set={set} />
        </div>
      )}

      <div className="rounded-xl border bg-surface-muted/60 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium text-text-muted" data-no-title-case>Preview with a sample menu{previewDesign ? ` on ${previewDesign.name}` : ""}{previewDesign?.fileType === "pdf" ? ": the dashed line is the space the menu keeps to" : ""}</p>
          <div className="flex flex-wrap gap-2">
            <DownloadPdf kind="letterhead" id={tenantId} mode="sample" design={previewDesign?.id ?? "designed"} lang="en" variant="ghost" label="Sample menu PDF" />
            <DownloadPdf kind="letterhead" id={tenantId} mode="blank" design={previewDesign?.id ?? "designed"} lang="en" variant="ghost" label="Blank letterhead PDF" />
          </div>
        </div>
        <Preview>
          <LetterheadMenu booking={booking} lh={previewLh} brand={tenant.name} signature={mediaUrl(docs.signaturePath)} backdrop={previewDesign?.fileType === "image" ? mediaUrl(previewDesign.filePath) : undefined} guides={previewDesign?.fileType === "pdf"} />
        </Preview>
      </div>
    </div>
  );
}

const clampMm = (v: string, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));

/** The company details a letterhead prints: logo (and the watermark mark for the designed one), tagline, email, phones, address. */
function DetailsFields({ lh, set, busy, onPicture, watermark }: { lh: Letterhead; set: (p: Partial<Letterhead>) => void; busy: string; onPicture: (f: File | undefined, key: "logoPath" | "markPath") => void; watermark: boolean }) {
  const logoInput = React.useRef<HTMLInputElement>(null);
  const markInput = React.useRef<HTMLInputElement>(null);
  const refs = { logoPath: logoInput, markPath: markInput };
  const pictures = ([["logoPath", "Logo", "SVG or PNG, the full logo"], ["markPath", "Watermark (optional)", "The symbol alone, printed very faintly"]] as const).filter(([key]) => watermark || key === "logoPath");
  return (
    <>
      <div className="flex flex-wrap gap-4">
        {pictures.map(([key, title, help]) => (
          <div key={key} className="flex items-center gap-3">
            {lh[key] ? <img src={mediaUrl(lh[key])} alt={title} className="h-16 w-20 rounded-lg border bg-white object-contain p-1" /> : <span className="grid h-16 w-20 place-items-center rounded-lg border border-dashed text-[11px] text-text-muted">None</span>}
            <div>
              <p className="text-sm font-medium">{title}</p>
              <p className="text-xs text-text-muted">{help}</p>
              <input ref={refs[key]} type="file" accept="image/svg+xml,image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { void onPicture(e.target.files?.[0], key); e.target.value = ""; }} />
              <div className="mt-1 flex gap-1">
                <Button loading={busy === key} onClick={() => refs[key].current?.click()}><ImagePlus strokeWidth={1.75} />{lh[key] ? "Replace" : "Upload"}</Button>
                {lh[key] && <Button variant="ghost" aria-label={`Remove the ${title.toLowerCase()}`} onClick={() => set({ [key]: undefined })}><Trash2 strokeWidth={1.75} /></Button>}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tagline"><Input value={lh.tagline} onChange={(e) => set({ tagline: e.target.value })} placeholder="the delicious journey" data-no-title-case /></Field>
        <Field label="Email"><Input type="email" value={lh.email} onChange={(e) => set({ email: e.target.value })} data-no-title-case /></Field>
        <Field label="Phone numbers" hint="One per line"><Textarea rows={3} value={lh.phones} onChange={(e) => set({ phones: e.target.value })} data-no-title-case /></Field>
        <Field label="Address" hint="Two lines, for the footer"><Textarea rows={3} value={lh.address} onChange={(e) => set({ address: e.target.value })} data-no-title-case /></Field>
      </div>
    </>
  );
}

function Colours({ lh, set }: { lh: Letterhead; set: (p: Partial<Letterhead>) => void }) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      {([["primary", "Main colour", "Headings, strips and footer"], ["accent", "Accent colour", "Gold lines and labels"]] as const).map(([key, title, help]) => (
        <label key={key} className="flex items-center gap-2">
          <input type="color" value={lh[key]} onChange={(e) => set({ [key]: e.target.value.toUpperCase() })} className="size-10 cursor-pointer rounded-lg border bg-surface p-1" aria-label={title} />
          <span><span className="block text-sm font-medium">{title}</span><span className="block text-xs text-text-muted">{help}</span></span>
        </label>
      ))}
      {(lh.primary !== LH_PRIMARY || lh.accent !== LH_ACCENT) && <Button variant="ghost" onClick={() => set({ primary: LH_PRIMARY, accent: LH_ACCENT })}><RotateCcw strokeWidth={1.75} />Maroon and gold</Button>}
    </div>
  );
}

/** The A4 pages shrunk to fit, side by side, scrolling sideways when there are more. */
function Preview({ children }: { children: React.ReactNode }) {
  const scale = 0.34;
  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex w-max gap-3 [&_.lh-doc]:flex [&_.lh-doc]:gap-3 [&_.lh-page]:shrink-0 [&_.lh-page]:shadow-md" style={{ zoom: scale }}>
        {children}
      </div>
    </div>
  );
}
