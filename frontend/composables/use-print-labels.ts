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
  /** Image source: a data: URL (PNG or SVG). Ignored when `svg` is set. */
  src?: string;
  /** Inline SVG markup rendered by the server (quick labels). */
  svg?: string;
  /** Label width in mm. */
  width: number;
  /** Label height in mm. */
  height: number;
}

export interface PrintLabelsText {
  title: string;
  /** Shown on screen above the labels, never printed. */
  hint: string;
  /** Text of the on-screen print button. */
  print: string;
  loading: string;
  /** Prefix for the paper size shown on screen, e.g. "Paper size". */
  size: string;
  /** Label of the rotate checkbox. */
  rotate: string;
}

const fmt = (v: number) => String(Number(v.toFixed(2)));
const mm = (v: number) => `${Number(v.toFixed(3))}mm`;

export interface PrintLabelsOptions {
  /**
   * Print each label turned by 90 degrees on a portrait page of tape width x
   * length. Tape printers (Brother P-touch) define their paper that way.
   */
  rotate?: boolean;
  /** Open the print dialog as soon as the labels are drawn (default true). */
  autoPrint?: boolean;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// Runs inside the print document: waits until every image is decoded and
// painted, then opens the print dialog. Printing from the document itself
// (instead of calling print() on it from the app) is what Safari needs to not
// print an empty page.
const SELF_PRINT = `<script>
(function () {
  var done = false;
  function go() {
    if (done) return;
    done = true;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        setTimeout(function () { window.focus(); window.print(); }, 250);
      });
    });
  }
  window.addEventListener("load", function () {
    var imgs = Array.prototype.slice.call(document.images);
    Promise.all(imgs.map(function (i) { return i.decode ? i.decode().catch(function () {}) : null; })).then(go, go);
    setTimeout(go, 5000);
  });
})();
</script>`;

/** The print document: one page per label, each page exactly the label's size. */
export function labelPrintHtml(pages: LabelPage[], text: PrintLabelsText, opts: PrintLabelsOptions = {}): string {
  const autoPrint = opts.autoPrint ?? true;
  const sizes = new Map<string, { name: string; w: number; h: number }>();
  const body: string[] = [];
  for (const p of pages) {
    const key = `${mm(p.width)} ${mm(p.height)}`;
    if (!sizes.has(key)) sizes.set(key, { name: `s${sizes.size}`, w: p.width, h: p.height });
    const { name } = sizes.get(key)!;
    const content = p.svg ?? `<img src="${escapeHtml(p.src ?? "")}" alt="">`;
    body.push(`<div class="label ${name}" style="page:${name}"><div class="inner">${content}</div></div>`);
  }
  const all = [...sizes.values()];

  // Straight: the page is the label (e.g. 45 x 12 mm, landscape).
  // Rotated: the page is tape width x length (e.g. 12 x 45 mm, portrait), the
  // way tape printer drivers (Brother P-touch on macOS) define their paper,
  // and the label is turned by 90 degrees onto it.
  const pageCss = (rotated: boolean) =>
    all
      .map(({ name, w, h }) => {
        const [pw, ph] = rotated ? [h, w] : [w, h];
        const lines = [
          `@page ${name} { size: ${mm(pw)} ${mm(ph)}; margin: 0; }`,
          `.${name} { width: ${mm(w)}; height: ${mm(h)}; }`,
          `.${name} .inner { width: ${mm(w)}; height: ${mm(h)}; }`,
        ];
        if (rotated) {
          lines.push(
            `@media print { .${name} { width: ${mm(pw)}; height: ${mm(ph)}; } .${name} .inner { transform-origin: 0 0; transform: translateX(${mm(h)}) rotate(90deg); } }`
          );
        }
        return lines.join("\n");
      })
      .join("\n");
  const first = all[0];
  const defaultPage = (rotated: boolean) =>
    first
      ? `@page { size: ${rotated ? `${mm(first.h)} ${mm(first.w)}` : `${mm(first.w)} ${mm(first.h)}`}; margin: 0; }`
      : "";
  const css = (rotated: boolean) => `${defaultPage(rotated)}\n${pageCss(rotated)}`;
  const rotate = !!opts.rotate;
  const sizeText = (rotated: boolean) =>
    all.map(({ w, h }) => (rotated ? `${fmt(h)} × ${fmt(w)} mm` : `${fmt(w)} × ${fmt(h)} mm`)).join(", ");

  const toggle = `<script>
var PAGE_CSS = ${JSON.stringify({ straight: css(false), rotated: css(true), straightSize: sizeText(false), rotatedSize: sizeText(true) }).replace(/</g, "\\u003c")};
function setRotated(on) {
  document.getElementById("pagecss").textContent = on ? PAGE_CSS.rotated : PAGE_CSS.straight;
  document.getElementById("papersize").textContent = on ? PAGE_CSS.rotatedSize : PAGE_CSS.straightSize;
}
</script>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(text.title)}</title><style>
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; }
.label { position: relative; overflow: hidden; break-after: page; page-break-after: always; break-inside: avoid; }
.label:last-of-type { break-after: auto; page-break-after: auto; }
.inner { position: absolute; left: 0; top: 0; }
.inner img, .inner svg { display: block; width: 100%; height: 100%; }
.screen { display: none; }
@media print {
  html, body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
@media screen {
  body { background: #e5e7eb; font: 14px system-ui, sans-serif; padding: 16px; }
  .screen { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; max-width: 720px; margin-bottom: 16px; color: #374151; }
  .screen button { padding: 6px 14px; font: inherit; cursor: pointer; }
  .screen p { margin: 0; flex-basis: 100%; }
  .label { background: #fff; margin: 0 0 12px; box-shadow: 0 1px 3px rgba(0,0,0,.25); }
}
</style><style id="pagecss">${css(rotate)}</style>${toggle}${autoPrint ? SELF_PRINT : ""}</head><body>
<div class="screen">
<button type="button" onclick="window.print()">${escapeHtml(text.print)}</button>
<label><input type="checkbox" ${rotate ? "checked" : ""} onchange="setRotated(this.checked)"> ${escapeHtml(text.rotate)}</label>
<p><strong>${escapeHtml(text.size)}: <span id="papersize">${escapeHtml(sizeText(rotate))}</span></strong></p>
<p>${escapeHtml(text.hint)}</p>
</div>
${body.join("\n")}
</body></html>`;
}

/**
 * Renders the labels and opens them in a print window, which shows the
 * print dialog by itself once the labels are drawn. The window stays open
 * with a print button, so printing can be repeated.
 * Returns "window", or "frame" when the pop-up was blocked and a hidden frame
 * printed instead.
 */
export async function printLabelPages(
  load: () => Promise<LabelPage[]>,
  text: PrintLabelsText,
  opts: PrintLabelsOptions = {}
): Promise<"window" | "frame"> {
  const win = window.open("", "_blank", "width=720,height=560");
  if (win) {
    try {
      win.document.title = text.title;
      win.document.body.textContent = text.loading;
    } catch {
      // the placeholder text is cosmetic
    }
  }

  let pages: LabelPage[];
  try {
    pages = await load();
  } catch (e) {
    win?.close();
    throw e;
  }
  const url = URL.createObjectURL(new Blob([labelPrintHtml(pages, text, opts)], { type: "text/html" }));
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60_000);

  if (win && !win.closed) {
    win.location.href = url;
    return "window";
  }

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  // Kept at full label size off-screen: some browsers print nothing from a
  // zero-sized or invisible frame.
  iframe.style.cssText = "position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0";
  iframe.src = url;
  document.body.appendChild(iframe);
  setTimeout(() => iframe.remove(), 5 * 60_000);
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
  size: { width: number; height: number }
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
    rotate: t("quick_labels.print_window.rotate"),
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

/**
 * Whether a template prints on tape that runs along the label's width, so the
 * page has to be turned for the driver: Brother P-touch TZe templates, and
 * custom templates that are wide and at most 36 mm (the widest TZe tape) high.
 */
export function isTapeTemplate(tpl: { preset?: string | null; width: number; height: number }): boolean {
  if (tpl.preset?.startsWith("brother_tze_")) return true;
  if (tpl.preset) return false;
  return tpl.width > tpl.height && tpl.height <= 36;
}
