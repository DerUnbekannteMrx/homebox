package v1

import (
	"regexp"
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/require"

	"github.com/sysadminsmedia/homebox/backend/internal/data/repo"
	"github.com/sysadminsmedia/homebox/backend/pkgs/labelmaker"
)

// Browser printing of tape/roll templates asks for pageSize "Label": every
// label gets its own page in the label's exact size.
func TestPDFLayoutForLabelPages(t *testing.T) {
	tpl := repo.LabelTemplateOut{OffsetX: 0.5, OffsetY: -0.25}
	td := &labelmaker.TemplateData{Width: 45, Height: 12, DPI: 300, CanvasData: map[string]interface{}{}}

	opts, layout := pdfLayoutFor(tpl, td, nil, pageSizeLabel, false, 3)
	require.NotNil(t, layout)
	require.Equal(t, labelmaker.SheetLayout{PageWidth: 45, PageHeight: 12, Columns: 1, Rows: 1, MarginLeft: 0.5, MarginTop: -0.25}, *layout)
	require.Zero(t, opts.SkipLabels, "a label-sized page has no positions to skip")

	// Letter/A4 keep the plain grid; a sheet layout is never replaced.
	_, layout = pdfLayoutFor(tpl, td, nil, "Letter", false, 0)
	require.Nil(t, layout)
	sheet := &labelmaker.SheetLayout{PageWidth: 210, PageHeight: 297, Columns: 3, Rows: 8}
	_, layout = pdfLayoutFor(tpl, td, sheet, pageSizeLabel, false, 0)
	require.Same(t, sheet, layout)

	// The PDF really has one 45 x 12 mm page per label (127.56 x 34.02 pt).
	r, err := labelmaker.NewTemplateRenderer()
	require.NoError(t, err)
	opts, layout = pdfLayoutFor(tpl, td, nil, pageSizeLabel, false, 0)
	pdf, err := r.RenderToPDFWithSheetLayout(td, []*labelmaker.EntityData{{ID: uuid.New(), Name: "a"}, {ID: uuid.New(), Name: "b"}}, opts, layout)
	require.NoError(t, err)
	require.Len(t, regexp.MustCompile(`/Type /Page\b`).FindAll(pdf, -1), 2)
	require.Regexp(t, `/MediaBox \[0 0 127\.56 34\.02\]`, string(pdf))
}
