package v1

import (
	"archive/zip"
	"bytes"
	"fmt"
	"net/http"
	"strings"

	"github.com/google/uuid"
	"github.com/sysadminsmedia/homebox/backend/pkgs/labelmaker"
)

var umlauts = strings.NewReplacer("ä", "ae", "ö", "oe", "ü", "ue", "Ä", "Ae", "Ö", "Oe", "Ü", "Ue", "ß", "ss")

// labelFileBase names a label file after its entity: "Antirutschmatten_000-022".
// German umlauts are spelled out, other characters outside A-Z, 0-9, ".", "_"
// and "-" become "-", so the name is safe in every file system and header.
func labelFileBase(name, assetID string, id uuid.UUID) string {
	clean := strings.Trim(unsafeFilename.ReplaceAllString(umlauts.Replace(strings.TrimSpace(name)), "-"), "-.")
	if len(clean) > 60 {
		clean = strings.TrimRight(clean[:60], "-.")
	}
	parts := make([]string, 0, 2)
	if clean != "" {
		parts = append(parts, clean)
	}
	if assetID != "" {
		parts = append(parts, assetID)
	}
	if len(parts) == 0 {
		parts = append(parts, id.String()[:8])
	}
	return strings.Join(parts, "_")
}

func entityFileBase(e *labelmaker.EntityData) string {
	return labelFileBase(e.Name, e.AssetID, e.ID)
}

// uniqueNames makes file names unique by appending _2, _3 … to repeats.
type uniqueNames map[string]int

func (u uniqueNames) next(base, ext string) string {
	u[base]++
	if n := u[base]; n > 1 {
		return fmt.Sprintf("%s_%d.%s", base, n, ext)
	}
	return base + "." + ext
}

// renderLabelsZIP renders one PNG per entity (each entity once) into a ZIP,
// named after the entities, optionally cropped to their content.
func renderLabelsZIP(w http.ResponseWriter, renderer *labelmaker.TemplateRenderer, templateData *labelmaker.TemplateData, entities []*labelmaker.EntityData, trim bool, filename string) error {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	names := uniqueNames{}
	seen := map[uuid.UUID]bool{}
	for _, e := range entities {
		if seen[e.ID] {
			continue
		}
		seen[e.ID] = true
		data, err := renderer.RenderTemplate(labelmaker.RenderContext{Entity: e, Template: templateData})
		if err != nil {
			return err
		}
		if trim {
			if data, err = labelmaker.TrimPNG(data); err != nil {
				return err
			}
		}
		f, err := zw.Create(names.next(entityFileBase(e), "png"))
		if err != nil {
			return err
		}
		if _, err := f.Write(data); err != nil {
			return err
		}
	}
	if err := zw.Close(); err != nil {
		return err
	}
	return writeFile(w, "application/zip", filename, buf.Bytes())
}

// renderLabelPNG renders a single label PNG named after its entity.
func renderLabelPNG(w http.ResponseWriter, renderer *labelmaker.TemplateRenderer, templateData *labelmaker.TemplateData, entity *labelmaker.EntityData, trim bool) error {
	data, err := renderer.RenderTemplate(labelmaker.RenderContext{Entity: entity, Template: templateData})
	if err != nil {
		return err
	}
	if trim {
		if data, err = labelmaker.TrimPNG(data); err != nil {
			return err
		}
	}
	return writeFile(w, mimePNG, entityFileBase(entity)+".png", data)
}

// pdfFilename names a PDF after its only entity, or counts the labels.
func pdfFilename(prefix string, entities []*labelmaker.EntityData) string {
	if len(entities) == 1 {
		return entityFileBase(entities[0]) + ".pdf"
	}
	return fmt.Sprintf("%s-%d.pdf", prefix, len(entities))
}
