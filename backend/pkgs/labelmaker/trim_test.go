package labelmaker

import (
	"bytes"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestTrimPNG(t *testing.T) {
	img := image.NewRGBA(image.Rect(0, 0, 100, 40))
	draw.Draw(img, img.Bounds(), image.White, image.Point{}, draw.Src)
	draw.Draw(img, image.Rect(10, 5, 30, 25), image.NewUniform(color.Black), image.Point{}, draw.Src)
	draw.Draw(img, image.Rect(50, 12, 70, 18), image.NewUniform(color.Black), image.Point{}, draw.Src)
	var buf bytes.Buffer
	require.NoError(t, png.Encode(&buf, img))

	out, err := TrimPNG(buf.Bytes())
	require.NoError(t, err)
	cfg, err := png.DecodeConfig(bytes.NewReader(out))
	require.NoError(t, err)
	require.Equal(t, 60, cfg.Width)
	require.Equal(t, 20, cfg.Height)
}

func TestQuickLabelTrim(t *testing.T) {
	opts := QuickLabelOptions{Height: 12, Margin: 1.5, QuietZone: 2, ShowName: true, ShowID: true}
	require.NoError(t, opts.Normalize())
	lay, err := LayoutQuickLabel(opts, QuickLabelData{Name: "Antirutschmatten", AssetID: "000-022", URL: "https://hb.example/A/22"})
	require.NoError(t, err)
	w := lay.Width
	lay.Trim()
	require.Less(t, lay.Width, w)
	require.Less(t, lay.Height, 12.0)
	require.InDelta(t, 0, lay.QRX, 1e-9)
	for _, r := range lay.Modules {
		require.GreaterOrEqual(t, r.X, -1e-9)
		require.GreaterOrEqual(t, r.Y, -1e-9)
		require.LessOrEqual(t, r.X+r.W, lay.Width+1e-9)
	}
	_, err = lay.PNG(300)
	require.NoError(t, err)
}
