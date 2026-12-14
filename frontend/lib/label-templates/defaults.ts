import type { LabelTemplateCreate } from "~~/lib/api/types/data-contracts";

/**
 * Ready-made label templates ("standard templates") a collection can add with
 * one click. They are built with Fabric, exactly like the editor builds its
 * elements, so every template opens and edits like a hand-made one.
 *
 * All geometry below is in millimetres; the canvas stores 96 dpi pixels.
 */

const MM_TO_PX = 96 / 25.4;
/** The editor positions every object by its top-left corner (Fabric's default is the centre). */
const ORIGIN = { originX: "left", originY: "top" } as const;
const px = (mm: number) => Math.round(mm * MM_TO_PX * 100) / 100;
/** Font size in points to canvas pixels (1 pt = 1/72 in). */
const pt = (points: number) => Math.round(((points * 96) / 72) * 100) / 100;

type Fabric = typeof import("fabric");

interface TextSpec {
  kind: "text";
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Largest font size in points; autofit shrinks long values to fit. */
  size: number;
  bold?: boolean;
  /** Wrap onto further lines inside the frame instead of shrinking only. */
  wrap?: boolean;
}

interface QrSpec {
  kind: "qr";
  /** Barcode content source as offered by the editor (item_url, location_url, …). */
  source: string;
  x: number;
  y: number;
  size: number;
}

type ElementSpec = TextSpec | QrSpec;

export interface DefaultTemplateSpec {
  key: string;
  preset: string;
  width: number;
  height: number;
  dpi: number;
  outputFormat: "png" | "pdf";
  elements: ElementSpec[];
}

const name = (x: number, y: number, w: number, h: number, size: number, wrap = false): TextSpec => ({
  kind: "text",
  text: "{{name}}",
  x,
  y,
  w,
  h,
  size,
  bold: true,
  wrap,
});
const line = (text: string, x: number, y: number, w: number, h: number, size: number, wrap = false): TextSpec => ({
  kind: "text",
  text,
  x,
  y,
  w,
  h,
  size,
  wrap,
});
const qr = (source: string, x: number, y: number, size: number): QrSpec => ({ kind: "qr", source, x, y, size });

/**
 * The catalogue. P-touch tapes print at 360 dpi (180 dpi models scale down
 * cleanly) and keep clear of the tape edges, which the printers cannot reach
 * (printable height: about 9 mm on 12 mm, 14 mm on 18 mm, 18 mm on 24 mm tape).
 * DK rolls print at 300 dpi; the A4 sheet goes out as a PDF.
 */
export const defaultTemplateSpecs: DefaultTemplateSpec[] = [
  {
    key: "tze12_item",
    preset: "brother_tze_12",
    width: 45,
    height: 12,
    dpi: 360,
    outputFormat: "png",
    elements: [qr("item_url", 1.5, 1.5, 9), name(12, 1.5, 32, 5, 11), line("{{asset_id}}", 12, 6.5, 32, 4, 8)],
  },
  {
    key: "tze18_item",
    preset: "brother_tze_18",
    width: 55,
    height: 18,
    dpi: 360,
    outputFormat: "png",
    elements: [
      qr("item_url", 2, 2, 14),
      name(17.5, 2, 36, 6.5, 13),
      line("{{asset_id}}", 17.5, 8.5, 36, 4, 9),
      line("{{location_path}}", 17.5, 12.5, 36, 3.5, 7),
    ],
  },
  {
    key: "tze24_item",
    preset: "brother_tze_24",
    width: 65,
    height: 24,
    dpi: 360,
    outputFormat: "png",
    elements: [
      qr("item_url", 3, 3, 18),
      name(23, 3, 40, 9, 13, true),
      line("{{asset_id}}", 23, 12.5, 40, 4.5, 10),
      line("{{location_path}}", 23, 17, 40, 4, 8),
    ],
  },
  {
    key: "tze24_location",
    preset: "brother_tze_24",
    width: 65,
    height: 24,
    dpi: 360,
    outputFormat: "png",
    elements: [
      qr("location_url", 3, 3, 18),
      name(23, 3, 40, 10, 15, true),
      line("{{location_path}}", 23, 14, 40, 7, 8, true),
    ],
  },
  {
    key: "dk62_item",
    preset: "brother_dk2205",
    width: 62,
    height: 30.48,
    dpi: 300,
    outputFormat: "png",
    elements: [
      qr("item_url", 2, 2.24, 26),
      name(30, 2, 30, 12, 14, true),
      line("{{asset_id}}", 30, 15, 30, 5, 10),
      line("{{location_path}}", 30, 21, 30, 7.5, 8, true),
    ],
  },
  {
    key: "a4_3474_item",
    preset: "avery_zweckform_3474",
    width: 70,
    height: 37,
    dpi: 300,
    outputFormat: "pdf",
    elements: [
      qr("item_url", 3, 3.5, 30),
      name(36, 4, 31, 14, 14, true),
      line("{{asset_id}}", 36, 19, 31, 5, 10),
      line("{{location_path}}", 36, 25, 31, 8, 8, true),
    ],
  },
];

function buildText(fabric: Fabric, el: TextSpec) {
  const width = px(el.w);
  const fontSize = pt(el.size);
  // Same shape as the editor's addText(): a text frame with fixed size whose
  // font shrinks (autofit) until the value fits.
  return new fabric.Textbox(el.text, {
    ...ORIGIN,
    left: px(el.x),
    top: px(el.y),
    width,
    fontSize,
    fontFamily: "Arial",
    fontWeight: el.bold ? "bold" : "normal",
    fill: "#000000",
    textAlign: "left",
    splitByGrapheme: false,
    data: {
      autofit: true,
      wrap: !!el.wrap,
      maxFontSize: fontSize,
      fixedWidth: width,
      fixedHeight: px(el.h),
    },
  } as ConstructorParameters<Fabric["Textbox"]>[1]);
}

function buildQr(fabric: Fabric, el: QrSpec) {
  // Same shape as the editor's addBarcode(): a placeholder rectangle and
  // caption grouped, with the barcode settings in data. The 1 px stroke is
  // part of the group's size, so the rectangle is 1 px smaller.
  const size = px(el.size);
  const rect = new fabric.Rect({
    ...ORIGIN,
    left: 0,
    top: 0,
    width: size - 1,
    height: size - 1,
    fill: "#f0f0f0",
    stroke: "#cccccc",
    strokeWidth: 1,
  });
  const caption = new fabric.IText("[QR]", {
    ...ORIGIN,
    left: 5,
    top: size / 2 - 8,
    fontSize: 12,
    fontFamily: "Arial",
    fill: "#666666",
    selectable: false,
    evented: false,
  });
  return new fabric.Group([rect, caption], {
    ...ORIGIN,
    left: px(el.x),
    top: px(el.y),
    data: { type: "barcode", format: "qr", contentSource: el.source },
  } as ConstructorParameters<Fabric["Group"]>[1]);
}

/** The Fabric canvas JSON of one template, as the editor saves it. */
export function buildCanvasData(fabric: Fabric, spec: DefaultTemplateSpec): Record<string, unknown> {
  const el = document.createElement("canvas");
  const canvas = new fabric.StaticCanvas(el, { width: px(spec.width), height: px(spec.height) });
  try {
    for (const e of spec.elements) canvas.add(e.kind === "text" ? buildText(fabric, e) : buildQr(fabric, e));
    return canvas.toObject(["data"]) as Record<string, unknown>;
  } finally {
    void canvas.dispose();
  }
}

/** Create requests for every default template; names and descriptions come from the caller (translated). */
export function buildDefaultTemplates(
  fabric: Fabric,
  text: (key: string) => { name: string; description: string }
): LabelTemplateCreate[] {
  return defaultTemplateSpecs.map(spec => ({
    ...text(spec.key),
    width: spec.width,
    height: spec.height,
    preset: spec.preset,
    dpi: spec.dpi,
    outputFormat: spec.outputFormat,
    // Shared, so every member of the collection can print with them.
    isShared: true,
    canvasData: buildCanvasData(fabric, spec),
    sheetLayout: null,
    offsetX: 0,
    offsetY: 0,
  }));
}
