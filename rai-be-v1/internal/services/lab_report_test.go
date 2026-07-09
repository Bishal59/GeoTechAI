package services

import (
	"testing"
)

func TestAdaptLiquidLabs_ParsesPSDWithSpaceSeparatedUnits(t *testing.T) {
	pages := []string{`
Liquid Labs
Project: Example Project
Sample Identification BH-01, 1.50 - 2.00
Material Clayey Sand
Particle Size Distribution
150 mm 100
75 mm 98
37.5 mm 94
4.75 mm 70
2.36 mm 60
0.075 mm 18
Cone Liquid Limit (%) AS 1289 45
Plastic Limit (%) AS 1289 22
Plasticity Index (%) AS 1289 23
Linear Shrinkage (%) AS 1289 5
Moisture Content (%) 12
`}

	recs := adaptLiquidLabs(pages, "")
	if len(recs) != 1 {
		t.Fatalf("expected 1 record, got %d", len(recs))
	}

	rec := recs[0]
	if got := rec.TestID; got != "BH-01" {
		t.Fatalf("expected TestID BH-01, got %q", got)
	}
	if got := rec.SampleDepth; got != "1.50 - 2.00" {
		t.Fatalf("expected SampleDepth 1.50 - 2.00, got %q", got)
	}

	if got := rec.PSDPassing[150]; got != 100 {
		t.Fatalf("expected 150mm passing 100, got %v", got)
	}
	if got := rec.PSDPassing[75]; got != 98 {
		t.Fatalf("expected 75mm passing 98, got %v", got)
	}
	if got := rec.PSDPassing[0.075]; got != 18 {
		t.Fatalf("expected 0.075mm passing 18, got %v", got)
	}
}
