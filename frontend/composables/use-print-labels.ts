/**
 * Browser printing of single labels (tape and roll printers such as Brother
 * P-touch or QL).
 *
 * The labels are printed from an HTML page with one label per page and a CSS
 * `@page { size: <w>mm <h>mm; margin: 0 }` rule. Chromium-based browsers pass
 * that size to the printer as the paper size; a PDF opened in the browser's
 * viewer is printed on the printer's default paper instead (A4 or Letter),
 * which puts a whole sheet onto the tape.
 *
 * Call it directly from a click handler: the print window is opened before the
 * labels are rendered, because browsers block pop-ups opened after an await.
 * When the window is blocked, the page is printed from a hidden frame.
 */

export interface LabelPage {
  /** Image source: a data: URL (PNG or SVG). */
  src: string;
  /** Label width in mm. */
  width: number;
  /** Label height in mm. */
  height: number;
  /** Print offset in mm, applied to the image (template offsets). */
  offsetX?: number;
  offsetY?: number;
}

export interface PrintLabelsText {
  title: string;
  /** Shown on screen above the labels, never printed. */
  hint: string;
  /** Text of the on-screen print button. */
  print: string;
  loading: string;
  /** Prefix for the label size shown on screen, e.g. "Label size". */
  size: string;
}

const mm = (v: number) => `${Number(v.toFixed(3))}mm`;

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** The print document: one page per label, each page exactly the label's size. */
export function labelPrintHtml(pages: LabelPage[], text: PrintLabelsText): string {
  const sizes = new Map<string, string>();
  const body: string[] = [];
  for (const p of pages) {
    const key = `${mm(p.width)} ${mm(p.height)}`;
    if (!sizes.has(key)) sizes.set(key, `label${sizes.size}`);
    const shift =
      p.offsetX || p.offsetY ? ` style="transform:translate(${mm(p.offsetX ?? 0)},${mm(p.offsetY ?? 0)})"` : "";
    body.push(
      `<div class="label" style="page:${sizes.get(key)};width:${mm(p.width)};height:${mm(p.height)}"><img src="${escapeHtml(p.src)}" alt=""${shift}></div>`
    );
  }
  const first = pages[0];
  const sizeText = [...sizes.keys()].map(k => k.replace(/mm/g, "").replace(" ", " × ") + " mm").join(", ");
  const named = [...sizes.entries()].map(([size, name]) => `@page ${name} { size: ${size}; margin: 0; }`).join("\n");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(text.title)}</title><style>
@page { size: ${first ? `${mm(first.width)} ${mm(first.height)}` : "auto"}; margin: 0; }
${named}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
.label { overflow: hidden; break-after: page; page-break-after: always; break-inside: avoid; }
.label:last-of-type { break-after: auto; page-break-after: auto; }
.label img { display: block; width: 100%; height: 100%; object-fit: fill; }
.screen { display: none; }
@media screen {
  body { background: #e5e7eb; font: 14px system-ui, sans-serif; padding: 16px; }
  .screen { display: flex; gap: 12px; align-items: center; max-width: 640px; margin-bottom: 16px; color: #374151; }
  .screen button { padding: 6px 14px; font: inherit; cursor: pointer; }
  .label { background: #fff; margin: 0 0 12px; box-shadow: 0 1px 3px rgba(0,0,0,.25); zoom: 2; }
}
</style></head><body>
<div class="screen"><button type="button" onclick="window.print()">${escapeHtml(text.print)}</button><span><strong>${escapeHtml(text.size)}: ${escapeHtml(sizeText)}</strong><br>${escapeHtml(text.hint)}</span></div>
${body.join("\n")}
</body></html>`;
}

function waitForImages(doc: Document): Promise<void> {
  return Promise.all(
    Array.from(doc.images).map(img =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>(resolve => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => resolve(), { once: true });
          })
    )
  ).then(() => undefined);
}

function writeDoc(doc: Document, html: string) {
  doc.open();
  doc.write(html);
  doc.close();
}

/**
 * Renders the labels and opens the print dialog for them.
 * Returns "window" when a print window was opened, "frame" when the pop-up was
 * blocked and the hidden frame was used.
 */
export async function printLabelPages(
  load: () => Promise<LabelPage[]>,
  text: PrintLabelsText
): Promise<"window" | "frame"> {
  const win = window.open("", "_blank", "width=720,height=560");
  if (win) {
    writeDoc(
      win.document,
      `<!DOCTYPE html><title>${escapeHtml(text.title)}</title><p style="font:14px system-ui">${escapeHtml(text.loading)}</p>`
    );
  }

  let pages: LabelPage[];
  try {
    pages = await load();
  } catch (e) {
    win?.close();
    throw e;
  }
  const html = labelPrintHtml(pages, text);

  if (win && !win.closed) {
    writeDoc(win.document, html);
    await waitForImages(win.document);
    win.focus();
    win.print();
    return "window";
  }

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
  document.body.appendChild(iframe);
  const frameWin = iframe.contentWindow;
  if (!frameWin) {
    iframe.remove();
    throw new Error("print frame unavailable");
  }
  writeDoc(frameWin.document, html);
  await waitForImages(frameWin.document);
  frameWin.focus();
  frameWin.print();
  setTimeout(() => iframe.remove(), 60_000);
  return "frame";
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * Label pages for a template: renders each distinct entity once as PNG and
 * repeats it for every copy in `expandedIds` (ids repeated per quantity).
 */
export async function templateLabelPages(
  expandedIds: string[],
  renderPng: (id: string) => Promise<Blob>,
  size: { width: number; height: number; offsetX?: number; offsetY?: number }
): Promise<LabelPage[]> {
  const unique = [...new Set(expandedIds)];
  const srcs = new Map<string, string>();
  for (let i = 0; i < unique.length; i += 6) {
    const chunk = unique.slice(i, i + 6);
    const rendered = await Promise.all(chunk.map(async id => blobToDataUrl(await renderPng(id))));
    chunk.forEach((id, j) => srcs.set(id, rendered[j]!));
  }
  return expandedIds.map(id => ({ src: srcs.get(id)!, ...size }));
}

/** Texts of the print window, from the quick_labels.print_window locale keys. */
export function labelPrintText(t: (key: string) => string): PrintLabelsText {
  return {
    title: t("quick_labels.print_window.title"),
    hint: t("quick_labels.print_window.hint"),
    print: t("quick_labels.print_window.print"),
    loading: t("quick_labels.print_window.loading"),
    size: t("quick_labels.print_window.size"),
  };
}

/**
 * Prints a sheet PDF (A4/Letter label sheets) from a new tab. Sheets match the
 * office printer's paper, so the browser's PDF viewer prints them correctly.
 * Call it from a click handler; when the tab is blocked the PDF is downloaded.
 */
export async function printSheetPdf(render: () => Promise<Blob>, filename = "labels.pdf"): Promise<void> {
  const win = window.open("", "_blank");
  let blob: Blob;
  try {
    blob = await render();
  } catch (e) {
    win?.close();
    throw e;
  }
  const url = URL.createObjectURL(blob);
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000);
  if (win && !win.closed) {
    win.location.href = url;
    return;
  }
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
}
