import { ref } from "vue";
import { useLocalStorage } from "@vueuse/core";
import type { QuickLabelOptions } from "~~/lib/api/classes/quick-labels";

/** Entities handed to the quick-label page by bulk actions (kept out of the URL). */
const pendingSelection = ref<string[]>([]);

/** Opens the quick-label generator for the given entities. */
export function openQuickLabels(ids: string[]) {
  pendingSelection.value = [...new Set(ids)];
  return navigateTo("/quick-labels");
}

/** Takes the entities handed over by openQuickLabels (once). */
export function takeQuickLabelSelection(): string[] {
  const ids = pendingSelection.value;
  pendingSelection.value = [];
  return ids;
}

export type QuickLabelSettings = Required<
  Pick<
    QuickLabelOptions,
    | "preset"
    | "height"
    | "width"
    | "qrSize"
    | "errorCorrection"
    | "quietZone"
    | "showName"
    | "showAssetId"
    | "fontSize"
    | "maxLength"
    | "compact"
    | "baseUrl"
    | "copies"
    | "dpi"
    | "trim"
  >
> & { margin: number | null };

export const defaultQuickLabelSettings = (): QuickLabelSettings => ({
  preset: "ptouch_tze_12",
  height: 0,
  width: 0,
  margin: null,
  qrSize: 0,
  errorCorrection: "M",
  quietZone: 1,
  showName: true,
  showAssetId: true,
  fontSize: 0,
  maxLength: 0,
  compact: true,
  baseUrl: "",
  copies: 1,
  dpi: 360,
  trim: true,
});

/** The generator's settings, remembered per browser. */
export function useQuickLabelSettings() {
  return useLocalStorage<QuickLabelSettings>("homebox/quick-labels/settings", defaultQuickLabelSettings(), {
    mergeDefaults: true,
  });
}
