import { useI18n } from "vue-i18n";
import type { LabelTemplateCreate, LabelTemplateOut, LabelTemplateUpdate } from "~~/lib/api/types/data-contracts";
import { Permission, usePermissions } from "~/composables/use-permissions";

export function useLabelTemplates() {
  const api = useUserApi();

  const { data, pending, refresh, error } = useAsyncData("label-templates", async () => {
    const { data, error } = await api.labelTemplates.getAll();
    if (error) {
      throw new Error("Failed to load label templates");
    }
    return data;
  });

  return {
    templates: data,
    pending,
    refresh,
    error,
  };
}

export function useLabelTemplate(id: MaybeRefOrGetter<string>) {
  const api = useUserApi();

  const { data, pending, refresh, error } = useAsyncData(
    () => `label-template-${toValue(id)}`,
    async () => {
      const templateId = toValue(id);
      if (!templateId) return null;

      const { data, error } = await api.labelTemplates.get(templateId);
      if (error) {
        throw new Error("Failed to load label template");
      }
      return data;
    },
    { watch: [() => toValue(id)] }
  );

  return {
    template: data,
    pending,
    refresh,
    error,
  };
}

export function useLabelPresets() {
  const api = useUserApi();

  const { data, pending, error } = useAsyncData("label-presets", async () => {
    const { data, error } = await api.labelTemplates.getPresets();
    if (error) {
      throw new Error("Failed to load label presets");
    }
    return data;
  });

  return {
    presets: data,
    pending,
    error,
  };
}

export function useBarcodeFormats() {
  const api = useUserApi();

  const { data, pending, error } = useAsyncData("barcode-formats", async () => {
    const { data, error } = await api.labelTemplates.getBarcodeFormats();
    if (error) {
      throw new Error("Failed to load barcode formats");
    }
    return data;
  });

  return {
    formats: data,
    pending,
    error,
  };
}

export function useLabelTemplateActions() {
  const api = useUserApi();

  async function create(body: LabelTemplateCreate): Promise<LabelTemplateOut | null> {
    const { data, error } = await api.labelTemplates.create(body);
    if (error) {
      throw new Error("Failed to create label template");
    }
    return data;
  }

  async function update(id: string, body: LabelTemplateUpdate): Promise<LabelTemplateOut | null> {
    const { data, error } = await api.labelTemplates.update(id, body);
    if (error) {
      throw new Error("Failed to update label template");
    }
    return data;
  }

  async function remove(id: string): Promise<void> {
    const { error } = await api.labelTemplates.delete(id);
    if (error) {
      throw new Error("Failed to delete label template");
    }
  }

  async function duplicate(id: string): Promise<LabelTemplateOut | null> {
    const { data, error } = await api.labelTemplates.duplicate(id);
    if (error) {
      throw new Error("Failed to duplicate label template");
    }
    return data;
  }

  async function render(
    id: string,
    itemIds: string[],
    format: string = "png",
    pageSize: string = "Letter",
    showCutGuides: boolean = false,
    canvasData?: string
  ): Promise<Blob> {
    return api.labelTemplates.render(id, {
      itemIds,
      format,
      pageSize,
      showCutGuides,
      skipLabels: 0,
      canvasData: canvasData || "",
      trim: false,
    });
  }

  async function renderLocations(
    id: string,
    locationIds: string[],
    format: string = "png",
    pageSize: string = "Letter",
    showCutGuides: boolean = false
  ): Promise<Blob> {
    return api.labelTemplates.renderLocations(id, {
      locationIds,
      format,
      pageSize,
      showCutGuides,
      skipLabels: 0,
      trim: false,
    });
  }

  function getPreviewUrl(id: string): string {
    return api.labelTemplates.getPreviewUrl(id);
  }

  return {
    create,
    update,
    remove,
    duplicate,
    render,
    renderLocations,
    getPreviewUrl,
  };
}

export type PresetKind = "sheet" | "continuous" | "die-cut";

export interface PresetInfo {
  key: string;
  brand: string;
  name: string;
  kind: PresetKind;
  /** labels per sheet, for sheet presets */
  perSheet?: number;
  width: number;
  height: number;
}

/**
 * Looks up label presets by key so the UI can show "Brother DK-22205" instead of
 * the raw preset key stored on a template.
 */
export function useLabelPresetLookup() {
  const { presets, pending } = useLabelPresets();

  const byKey = computed(() => {
    const map = new Map<string, PresetInfo>();
    for (const p of presets.value ?? []) {
      const kind: PresetKind = p.sheetLayout ? "sheet" : p.continuous ? "continuous" : "die-cut";
      map.set(p.key, {
        key: p.key,
        brand: p.brand || "",
        name: p.name,
        kind,
        perSheet: p.sheetLayout ? p.sheetLayout.columns * p.sheetLayout.rows : undefined,
        width: p.width,
        height: p.height,
      });
    }
    return map;
  });

  function find(key?: string | null): PresetInfo | null {
    if (!key) return null;
    return byKey.value.get(key) ?? null;
  }

  /** "Brother DK-22205" or the raw key while presets are still loading */
  function title(key?: string | null): string {
    const p = find(key);
    if (!p) return key ?? "";
    return [p.brand, p.name].filter(Boolean).join(" ");
  }

  return { presets, pending, find, title };
}

/**
 * Adds the ready-made standard templates (P-touch tapes, DK rolls, A4 sheet)
 * to the current collection. Templates whose name already exists are skipped,
 * so running it twice does not create duplicates.
 */
export function useDefaultLabelTemplates() {
  const api = useUserApi();
  const { t } = useI18n();
  const adding = ref(false);

  async function addDefaults(existingNames: string[] = []): Promise<{ added: number; failed: number }> {
    adding.value = true;
    try {
      const [fabric, { buildDefaultTemplates }] = await Promise.all([
        import("fabric"),
        import("~~/lib/label-templates/defaults"),
      ]);
      const taken = new Set(existingNames);
      const bodies = buildDefaultTemplates(fabric, key => ({
        name: t(`pages.label_templates.defaults.${key}.name`),
        description: t(`pages.label_templates.defaults.${key}.description`),
      })).filter(b => !taken.has(b.name));
      let added = 0;
      let failed = 0;
      for (const body of bodies) {
        const { error } = await api.labelTemplates.create(body);
        if (error) failed++;
        else added++;
      }
      return { added, failed };
    } finally {
      adding.value = false;
    }
  }

  return { adding, addDefaults };
}

let seeding: Promise<void> | null = null;

/**
 * Creates the standard templates automatically the first time a collection
 * without any template is opened, for users who may create templates. It runs
 * once per collection and browser, so templates deleted on purpose stay gone;
 * the "Add standard templates" button brings them back.
 */
export function useAutoDefaultLabelTemplates(
  templates: Ref<{ name: string }[] | null | undefined>,
  pending: Ref<boolean>
) {
  const { addDefaults } = useDefaultLabelTemplates();
  const { can } = usePermissions();
  const prefs = useViewPreferences();

  const canCreate = computed(() => can(Permission.LabelsCreate));

  watch(
    [templates, pending, canCreate],
    ([list, busy, allowed]) => {
      if (busy || !allowed || !list || list.length > 0 || seeding || !import.meta.client) return;
      const key = `hbox.labelDefaultsSeeded.${prefs.value?.collectionId ?? "default"}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
      seeding = addDefaults([])
        .then(() => refreshNuxtData("label-templates"))
        .catch(() => localStorage.removeItem(key))
        .finally(() => {
          seeding = null;
        });
    },
    { immediate: true }
  );
}
