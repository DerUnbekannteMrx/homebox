package labelmaker

import (
	"bytes"
	"image"
	"image/draw"
	"image/png"
)

// TrimPNG crops a rendered label to its content: rows and columns at the
// edges that are white or transparent are removed. A blank image is returned
// unchanged.
func TrimPNG(data []byte) ([]byte, error) {
	src, err := png.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, err
	}
	b := src.Bounds()
	blank := func(x, y int) bool {
		r, g, bl, a := src.At(x, y).RGBA()
		if a < 0x1000 {
			return true
		}
		const lim = 0xF400 // ~ 245 of 255
		return r >= lim && g >= lim && bl >= lim
	}
	minX, minY, maxX, maxY := b.Max.X, b.Max.Y, b.Min.X-1, b.Min.Y-1
	for y := b.Min.Y; y < b.Max.Y; y++ {
		for x := b.Min.X; x < b.Max.X; x++ {
			if blank(x, y) {
				continue
			}
			minX, maxX = min(minX, x), max(maxX, x)
			minY, maxY = min(minY, y), max(maxY, y)
		}
	}
	if maxX < minX || maxY < minY {
		return data, nil
	}
	crop := image.Rect(0, 0, maxX-minX+1, maxY-minY+1)
	dst := image.NewRGBA(crop)
	draw.Draw(dst, crop, image.White, image.Point{}, draw.Src)
	draw.Draw(dst, crop, src, image.Point{X: minX, Y: minY}, draw.Over)
	var buf bytes.Buffer
	if err := png.Encode(&buf, dst); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}
