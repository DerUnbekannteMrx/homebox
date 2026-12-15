package v1

import (
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/assert"
)

func TestLabelFileBase(t *testing.T) {
	id := uuid.MustParse("12345678-0000-0000-0000-000000000000")
	assert.Equal(t, "Antirutschmatten_000-022", labelFileBase("Antirutschmatten", "000-022", id))
	assert.Equal(t, "Schraubendreher-Groesse-2_000-101", labelFileBase(" Schraubendreher Größe 2 ", "000-101", id))
	assert.Equal(t, "Kueche-Regal-oben", labelFileBase("Küche / Regal oben", "", id))
	assert.Equal(t, "000-007", labelFileBase("???", "000-007", id))
	assert.Equal(t, "12345678", labelFileBase("", "", id))

	u := uniqueNames{}
	assert.Equal(t, "a.png", u.next("a", "png"))
	assert.Equal(t, "a_2.png", u.next("a", "png"))
}
