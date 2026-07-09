package services

// lab_results.go
//
// Go port of the Python lab_results_compiler.py.
// Instead of an Excel workbook this produces self-contained HTML with one
// <table> per project × material (Soil / Rock / Chemistry).
//
// SUPPORTED FORMATS  (auto-detected by text markers, scanned across ALL pages)
//   WG          – Western Geotechnical single-sample PSD certificate
//   LIQUIDLABS  – Liquid Labs WA / QESTLab multi-page (PSD + Atterberg)
//   GHD         – GHD summary report (Table 8 soil, Table 9 rock)
//   SGS_ROCK    – SGS Point-Load / UCS certificates  (OCR via gosseract)
//   ENVIROLAB   – Envirolab / MPL chemistry (pH, Chloride, Sulfate)
//   COMBINED    – one PDF containing several of the above page types
//
// Entry point:
//   html, err := CompileLabResultsToHTML(pdfPaths []string) (string, error)

import (
	"bytes"
	"fmt"
	"html"
	"image/png"
	"log"
	"math"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"unicode"

	fitz "github.com/gen2brain/go-fitz"
	"github.com/otiai10/gosseract/v2"
)

// ─────────────────────────────────── CONFIG ────────────────────────────────

const (
	gravelMinMM     = 2.36
	finesMaxMM      = 0.075
	clayMaxMM       = 0.002
	ucsFromIs50     = 24.0
	fullDescription = false
)

var as1726Bands = []struct {
	lo, hi float64
	label  string
	code   string
}{
	{0, 0.6, "Extremely low", "EL"},
	{0.6, 2.0, "Very low", "VL"},
	{2.0, 6.0, "Low", "L"},
	{6.0, 20.0, "Medium", "M"},
	{20.0, 60.0, "High", "H"},
	{60.0, 200.0, "Very high", "VH"},
	{200.0, math.MaxFloat64, "Extremely high", "EH"},
}

// ──────────────────────────────── DATA MODEL ───────────────────────────────

// LabRecord is the common schema for one lab test result.
// All numeric pointer fields are nil when absent.
type LabRecord struct {
	Material    string // "soil" | "rock"
	Project     string
	LabID       string // merge key – same physical sample, different tests
	TestID      string
	SampleDepth string

	// PSD
	PSDPassing        map[float64]float64
	HydrometerPassing map[float64]float64

	// Atterberg
	LL, PL, PI *float64
	PIisNP     bool
	LS         *float64

	// Derived PSD fractions (filled by classifyPSD, or pre-split for GHD rows)
	Gravel, Sand, Fines, Clay, Silt *float64
	PreSplit                        bool

	// Physical / compaction
	OrganicContent  *float64
	SMDD, MMDD      *float64
	MoistureContent *float64
	OMC, CBR        *float64

	// Rock
	Is50Axial, Is50Diam *float64
	UCS                 *float64
	CaCO3               *float64
	GeologicalUnit      string
	MaterialTxt         string

	// Chemistry
	PH       *float64
	Chloride *float64
	Sulfate  *float64
}

// ───────────────────────────── ENGINE ──────────────────────────────────────

func interpPassing(passing map[float64]float64, sizeMM float64) *float64 {
	if len(passing) == 0 {
		return nil
	}
	if v, ok := passing[sizeMM]; ok {
		return &v
	}
	for s, v := range passing {
		if math.Abs(s-sizeMM)/sizeMM < 0.01 {
			cp := v
			return &cp
		}
	}
	sizes := make([]float64, 0, len(passing))
	for s := range passing {
		sizes = append(sizes, s)
	}
	sort.Float64s(sizes)

	lo, hi := -1.0, -1.0
	for _, s := range sizes {
		if s < sizeMM {
			lo = s
		}
	}
	for _, s := range sizes {
		if s > sizeMM {
			hi = s
			break
		}
	}
	if lo < 0 {
		v := passing[sizes[0]]
		return &v
	}
	if hi < 0 {
		v := passing[sizes[len(sizes)-1]]
		return &v
	}
	f := (math.Log10(sizeMM) - math.Log10(lo)) / (math.Log10(hi) - math.Log10(lo))
	v := passing[lo] + f*(passing[hi]-passing[lo])
	return &v
}

func classifyPSD(r *LabRecord) {
	if len(r.PSDPassing) == 0 {
		return
	}
	pg := interpPassing(r.PSDPassing, gravelMinMM)
	pf := interpPassing(r.PSDPassing, finesMaxMM)
	if pg != nil {
		g := round1(100 - *pg)
		r.Gravel = &g
	}
	if pf != nil {
		f := round1(*pf)
		r.Fines = &f
	}
	if pg != nil && pf != nil {
		s := round1(*pg - *pf)
		r.Sand = &s
	}
	if len(r.HydrometerPassing) > 0 && r.Fines != nil {
		pc := interpPassing(r.HydrometerPassing, clayMaxMM)
		if pc != nil {
			c := round1(*pc)
			si := round1(*r.Fines - c)
			r.Clay = &c
			r.Silt = &si
		}
	}
}

func derivePI(r *LabRecord) {
	if r.PI == nil && !r.PIisNP && r.LL != nil && r.PL != nil {
		d := *r.LL - *r.PL
		if d > 0 {
			v := round1(d)
			r.PI = &v
		} else {
			r.PIisNP = true
		}
	}
}

func strengthLabel(ucs float64) string {
	for _, b := range as1726Bands {
		if ucs >= b.lo && ucs < b.hi {
			return fmt.Sprintf("%s (%s)", b.label, b.code)
		}
	}
	return ""
}

// ──────────────────────────── AS 1726 SOIL NAME ───────────────────────────

func as1726SoilName(gravel, sand, fines, clay, silt, PI *float64, PIisNP bool, LL *float64) string {
	if gravel == nil || sand == nil || fines == nil {
		return ""
	}
	g, s, f := *gravel, *sand, *fines

	fineWord := func() string {
		if !PIisNP && PI != nil && LL != nil {
			if *PI > 0.73*(*LL-20) {
				return "clay"
			}
			return "silt"
		}
		if PIisNP {
			return "silt"
		}
		if clay != nil && silt != nil {
			if *clay >= *silt {
				return "clay"
			}
			return "silt"
		}
		if !PIisNP && PI != nil && *PI >= 7 {
			return "clay"
		}
		return "fines"
	}

	fw := fineWord()
	fwAdj := map[string]string{"clay": "clayey", "silt": "silty", "fines": "silty"}[fw]

	isFineSoil := f >= 50
	primary := "SAND"
	if isFineSoil {
		if fw == "clay" {
			primary = "CLAY"
		} else {
			primary = "SILT"
		}
	} else if g >= s {
		primary = "GRAVEL"
	}

	type entry struct {
		pct float64
		adj string
	}
	var qualifying []entry
	var withPhrases []struct {
		pct    float64
		phrase string
	}
	var tracePhrases []struct {
		pct    float64
		phrase string
	}
	var suffixAdjs []entry

	addFraction := func(kind string, pct float64) {
		if pct <= 0 {
			return
		}
		adj, noun := "", ""
		loWith, loSuffix := 0.0, 0.0
		switch kind {
		case "fines":
			adj, noun = fwAdj, fw
			loWith, loSuffix = 5, 12
		case "sand":
			adj, noun = "sandy", "sand"
			loWith, loSuffix = 15, 30
		default:
			adj, noun = "gravelly", "gravel"
			loWith, loSuffix = 15, 30
		}
		if pct > loSuffix {
			suffixAdjs = append(suffixAdjs, entry{pct, adj})
			qualifying = append(qualifying, entry{pct, adj})
		} else if pct >= loWith {
			withPhrases = append(withPhrases, struct {
				pct    float64
				phrase string
			}{pct, "with " + noun})
			qualifying = append(qualifying, entry{pct, adj})
		} else {
			tracePhrases = append(tracePhrases, struct {
				pct    float64
				phrase string
			}{pct, "trace " + noun})
		}
	}

	if isFineSoil {
		addFraction("sand", s)
		addFraction("gravel", g)
	} else {
		addFraction("fines", f)
		if g >= s {
			addFraction("sand", s)
		} else {
			addFraction("gravel", g)
		}
	}

	if !fullDescription {
		if len(qualifying) > 0 {
			sort.Slice(qualifying, func(i, j int) bool { return qualifying[i].pct > qualifying[j].pct })
			return qualifying[0].adj + " " + primary
		}
		return primary
	}

	sort.Slice(suffixAdjs, func(i, j int) bool { return suffixAdjs[i].pct > suffixAdjs[j].pct })
	sort.Slice(withPhrases, func(i, j int) bool { return withPhrases[i].pct > withPhrases[j].pct })
	sort.Slice(tracePhrases, func(i, j int) bool { return tracePhrases[i].pct > tracePhrases[j].pct })

	head := primary
	if len(suffixAdjs) > 0 {
		parts := make([]string, len(suffixAdjs))
		for i, sa := range suffixAdjs {
			parts[i] = sa.adj
		}
		head = strings.Join(parts, " ") + " " + primary
	}
	var tail []string
	for _, w := range withPhrases {
		tail = append(tail, w.phrase)
	}
	for _, t := range tracePhrases {
		tail = append(tail, t.phrase)
	}
	if len(tail) > 0 {
		return head + ", " + strings.Join(tail, ", ")
	}
	return head
}

// ──────────────────────────────── UTILS ────────────────────────────────────

func round1(v float64) float64 { return math.Round(v*10) / 10 }

func parseFloat(s string) *float64 {
	s = strings.TrimSpace(s)
	v, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return nil
	}
	return &v
}

func normProject(p string) string {
	if p == "" {
		return "Unknown Project"
	}
	s := regexp.MustCompile(`(?i)^\s*GHD\s*-\s*`).ReplaceAllString(p, "")
	s = regexp.MustCompile(`(?i)\s*(Order No|Client|Date of Issue|Location)\s*:.*$`).ReplaceAllString(s, "")
	s = strings.TrimRight(strings.TrimSpace(s), ".")
	if s == "" {
		return "Unknown Project"
	}
	return s
}

// ──────────────────────────────── PDF TEXT ─────────────────────────────────

// extractPageTexts uses pdftotext -layout, splitting on form-feed (\f).
func extractPageTexts(pdfPath string) ([]string, error) {
	cmd := exec.Command("pdftotext", "-layout", "-enc", "UTF-8", pdfPath, "-")
	out, err := cmd.Output()
	if err != nil {
		return nil, fmt.Errorf("pdftotext: %w", err)
	}
	pages := strings.Split(string(out), "\f")
	for len(pages) > 0 && strings.TrimSpace(pages[len(pages)-1]) == "" {
		pages = pages[:len(pages)-1]
	}
	return pages, nil
}

// ocrPage renders page i (0-based) with go-fitz then runs gosseract.
func ocrPage(pdfPath string, pageIdx int) (string, error) {
	doc, err := fitz.New(pdfPath)
	if err != nil {
		return "", fmt.Errorf("fitz.New: %w", err)
	}
	defer doc.Close()

	img, err := doc.Image(pageIdx)
	if err != nil {
		return "", fmt.Errorf("fitz.Image page %d: %w", pageIdx, err)
	}

	tmp, err := os.CreateTemp("", "lab_ocr_*.png")
	if err != nil {
		return "", err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName)

	if err := png.Encode(tmp, img); err != nil {
		tmp.Close()
		return "", err
	}
	tmp.Close()

	client := gosseract.NewClient()
	defer client.Close()
	if err := client.SetImage(tmpName); err != nil {
		return "", err
	}
	return client.Text()
}

// ─────────────────────────────── FORMAT DETECT ─────────────────────────────

type labFormat int

const (
	fmtUnknown labFormat = iota
	fmtWG
	fmtLiquidLabs
	fmtGHD
	fmtSGSRock
	fmtEnvirolab
)

// detectFormatFromPages scans ALL pages and stops as soon as it finds a match.
// This replaces the old detectFormat(pages[0]) which only checked the first page,
// meaning any file with a cover sheet would always return fmtUnknown.
func detectFormatFromPages(pages []string) labFormat {
	for _, page := range pages {
		low := strings.ToLower(page)
		switch {
		case strings.Contains(low, "western geotechnical") || strings.Contains(low, "wgls.com.au"):
			return fmtWG
		case strings.Contains(low, "liquid labs") || strings.Contains(low, "qestlab"):
			return fmtLiquidLabs
		case strings.Contains(low, "summary of soil laboratory") || strings.Contains(low, "summary of rock laboratory"):
			return fmtGHD
		case strings.Contains(low, "sgs") &&
			(strings.Contains(low, "point load") || strings.Contains(low, "uniaxial compressive")):
			return fmtSGSRock
		case strings.Contains(low, "envirolab") || strings.Contains(low, "mpl laboratories"):
			return fmtEnvirolab
		}
	}
	return fmtUnknown
}

// detectPageFormat classifies a single page (used by isCombined and adaptCombined).
func detectPageFormat(text string) labFormat {
	low := strings.ToLower(text)
	switch {
	case strings.Contains(low, "point load index") || strings.Contains(low, "uniaxial compressive strength"):
		return fmtSGSRock
	case strings.Contains(low, "envirolab") || strings.Contains(low, "mpl laboratories") || strings.Contains(low, "certificate of analysis"):
		return fmtEnvirolab
	case strings.Contains(low, "liquid labs") || strings.Contains(low, "qestlab"):
		return fmtLiquidLabs
	}
	return fmtUnknown
}

// isCombined returns true if a single PDF contains more than one lab format
// across its pages (e.g. Liquid Labs pages + SGS pages in one file).
func isCombined(pages []string) bool {
	seen := map[labFormat]bool{}
	for _, p := range pages {
		if f := detectPageFormat(p); f != fmtUnknown {
			seen[f] = true
		}
		if len(seen) > 1 {
			return true
		}
	}
	return false
}

// isLabReportPDF does a fast pre-check before full parsing.
// It filters out obvious non-lab files (proposals, borehole logs, drawings)
// by filename first, then scans ALL pages for lab keywords.
func isLabReportPDF(path string) bool {
	// 1. Filename check — free, no disk read needed
	base := strings.ToLower(filepath.Base(path))
	nonLabPatterns := []string{
		"proposal", "borehole_log", "bore_log", "bore log",
		"site_plan", "site plan", "drawing", "figure",
		"invoice", "quote", "contract",
	}
	for _, pat := range nonLabPatterns {
		if strings.Contains(base, pat) {
			return false
		}
	}

	// 2. Scan ALL pages for any lab keyword (no page limit)
	cmd := exec.Command("pdftotext", "-enc", "UTF-8", path, "-")
	out, err := cmd.Output()
	if err != nil {
		return false
	}
	low := strings.ToLower(string(out))
	labMarkers := []string{
		"western geotechnical", "wgls.com.au",
		"liquid labs", "qestlab",
		"summary of soil laboratory", "summary of rock laboratory",
		"point load index", "uniaxial compressive strength",
		"envirolab", "mpl laboratories", "certificate of analysis",
		"particle size distribution", "atterberg", "sieve analysis",
	}
	for _, marker := range labMarkers {
		if strings.Contains(low, marker) {
			return true
		}
	}
	return false
}

// ──────────────────────────────── ADAPTERS ─────────────────────────────────

// ---- Western Geotechnical ----
func adaptWG(pages []string, path string) []*LabRecord {
	text := ""
	if len(pages) > 0 {
		text = pages[0]
	}
	rec := &LabRecord{Material: "soil"}

	if m := regexp.MustCompile(`(?i)Project:\s+(.+?)\s+Sample No`).FindStringSubmatch(text); m != nil {
		rec.Project = strings.TrimSpace(m[1])
	}
	if m := regexp.MustCompile(`(?i)(?:Sample No\.?|Report No\.?)\s+(\S+)`).FindStringSubmatch(text); m != nil {
		rec.TestID = m[1]
	} else {
		rec.TestID = filepath.Base(path)
	}

	known := map[float64]bool{
		150: true, 100: true, 75: true, 37.5: true, 19: true, 9.5: true,
		4.75: true, 2.36: true, 1.18: true, 0.600: true, 0.425: true,
		0.300: true, 0.150: true, 0.075: true,
	}
	passing := map[float64]float64{}
	for _, line := range strings.Split(text, "\n") {
		fields := strings.Fields(line)
		for i, f := range fields {
			v := parseFloat(f)
			if v == nil || !known[*v] {
				continue
			}
			for _, g := range fields[i+1:] {
				pv := parseFloat(g)
				if pv != nil && *pv >= 0 && *pv <= 100 {
					passing[*v] = *pv
					break
				}
			}
		}
	}
	rec.PSDPassing = passing
	return []*LabRecord{rec}
}

// ---- Liquid Labs WA / QESTLab ----
func adaptLiquidLabs(pages []string, _ string) []*LabRecord {
	sieveRe := regexp.MustCompile(`(?i)\b(\d+(?:\.\d+)?)\s*(mm|µm|um)\b\s+(-?\d+(?:\.\d+)?)`)
	labidRe := regexp.MustCompile(`(LL\d{2}-\d+-S\d+)`)
	projRe := regexp.MustCompile(`(?i)Project:\s+([^\n]+)`)
	sidRe := regexp.MustCompile(`(?i)Sample Identification\s+([^\n]+)`)
	matRe := regexp.MustCompile(`(?i)Material\s+([A-Za-z][A-Za-z ]+?)\s+(?:Sieve Size|Sampling)`)
	coneRe := regexp.MustCompile(`(?i)Cone Liquid Limit \(%\).*?AS [\d.]+\s+([\d.]+)`)
	lsRe := regexp.MustCompile(`(?i)Linear Shrinkage \(%\).*?AS [\d.]+\s+([\d.]+)`)
	plRe := regexp.MustCompile(`(?i)Plastic Limit \(%\).*?AS [\d.]+\s+([\d.]+)`)
	piRe := regexp.MustCompile(`(?i)Plasticity Index \(%\).*?AS [\d.]+\s+([\d.]+)`)
	mcRe := regexp.MustCompile(`(?i)Moisture Content \(%\)\s+([\d.]+)`)

	var out []*LabRecord
	for _, text := range pages {
		low := strings.ToLower(text)
		rec := &LabRecord{Material: "soil"}

		if m := labidRe.FindStringSubmatch(text); m != nil {
			rec.LabID = m[1]
		}
		if m := projRe.FindStringSubmatch(text); m != nil {
			rec.Project = strings.TrimSpace(m[1])
		}
		if m := sidRe.FindStringSubmatch(text); m != nil {
			sid := strings.TrimSpace(m[1])
			rec.TestID = sid
			if strings.Contains(sid, ",") {
				parts := strings.SplitN(sid, ",", 2)
				rec.TestID = strings.TrimSpace(parts[0])
				rec.SampleDepth = strings.TrimSpace(parts[1])
			} else if idx := strings.LastIndex(sid, " - "); idx >= 0 {
				tail := sid[idx+3:]
				if ok, _ := regexp.MatchString(`[\d.]+\s*-\s*[\d.]+`, tail); ok {
					rec.TestID = strings.TrimSpace(sid[:idx])
					rec.SampleDepth = strings.TrimSpace(tail)
				}
			}
		}
		if m := matRe.FindStringSubmatch(text); m != nil {
			rec.MaterialTxt = strings.TrimSpace(m[1])
		}

		switch {
		case strings.Contains(low, "calcium carbonate"):
			rec.Material = "rock"
			func() {
				// First try: find the specific result line
				caco3Re := regexp.MustCompile(`(?i)Calcium Carbonate Content\s*\(%\)\s+([\d.]+)`)
				if m := caco3Re.FindStringSubmatch(text); m != nil {
					rec.CaCO3 = parseFloat(m[1])
					return
				}
				// Second try: look for the line AFTER "Calcium Carbonate Content (%)"
				lines := strings.Split(text, "\n")
				for i, line := range lines {
					if strings.Contains(strings.ToLower(line), "calcium carbonate content (%)") {
						// value is either on same line or the next line
						fields := strings.Fields(line)
						for _, f := range fields {
							v := parseFloat(f)
							if v != nil && *v > 0 && *v <= 100 {
								rec.CaCO3 = v
								return
							}
						}
						// check next line
						if i+1 < len(lines) {
							for _, f := range strings.Fields(lines[i+1]) {
								v := parseFloat(f)
								if v != nil && *v > 0 && *v <= 100 {
									rec.CaCO3 = v
									return
								}
							}
						}
					}
				}
			}()

		case strings.Contains(low, "particle size distribution"):
			passing := map[float64]float64{}
			for _, line := range strings.Split(text, "\n") {
				for _, m := range sieveRe.FindAllStringSubmatch(line, -1) {
					mm, err := strconv.ParseFloat(m[1], 64)
					if err != nil {
						continue
					}
					if strings.EqualFold(m[2], "µm") || strings.EqualFold(m[2], "um") {
						mm *= 0.001
					}
					pv := parseFloat(m[3])
					if pv != nil && *pv >= 0 && *pv <= 100 {
						passing[mm] = *pv
					}
				}
			}
			rec.PSDPassing = passing
		}

		if m := coneRe.FindStringSubmatch(text); m != nil {
			rec.LL = parseFloat(m[1])
		}
		if m := plRe.FindStringSubmatch(text); m != nil {
			rec.PL = parseFloat(m[1])
		}
		if m := piRe.FindStringSubmatch(text); m != nil {
			rec.PI = parseFloat(m[1])
		}
		if m := lsRe.FindStringSubmatch(text); m != nil {
			rec.LS = parseFloat(m[1])
		}
		if m := mcRe.FindStringSubmatch(text); m != nil {
			rec.MoistureContent = parseFloat(m[1])
		}
		out = append(out, rec)
	}
	return out
}

// ---- GHD summary report ----
func adaptGHD(pages []string, _ string) []*LabRecord {
	var out []*LabRecord
	project := ""
	projRe := regexp.MustCompile(`(?i)Project[:\s]+([^\n|]+)`)
	sampleIDRe := regexp.MustCompile(`^(BH|TP|S)\w`)
	cellSplit := regexp.MustCompile(`\s{2,}`)

	for _, page := range pages {
		low := strings.ToLower(page)
		isRock := strings.Contains(low, "rock") && strings.Contains(low, "point load")

		if project == "" {
			if m := projRe.FindStringSubmatch(page); m != nil {
				project = strings.TrimSpace(m[1])
			}
		}
		for _, line := range strings.Split(page, "\n") {
			cells := cellSplit.Split(strings.TrimSpace(line), -1)
			var clean []string
			for _, c := range cells {
				if strings.TrimSpace(c) != "" {
					clean = append(clean, strings.TrimSpace(c))
				}
			}
			if len(clean) < 3 || !sampleIDRe.MatchString(clean[0]) {
				continue
			}
			rec := &LabRecord{Project: project, TestID: clean[0]}
			if len(clean) > 2 {
				rec.SampleDepth = clean[1] + "-" + clean[2]
			}
			g := func(i int) *float64 {
				if i < len(clean) {
					return parseFloat(clean[i])
				}
				return nil
			}
			if isRock {
				rec.Material = "rock"
				if len(clean) > 3 {
					rec.GeologicalUnit = clean[3]
				}
				rec.UCS = g(4)
				rec.Is50Axial = g(6)
				rec.Is50Diam = g(8)
			} else {
				rec.Material = "soil"
				rec.PreSplit = true
				rec.MoistureContent = g(3)
				rec.Gravel = g(4)
				rec.Sand = g(5)
				rec.Fines = g(6)
				rec.LL = g(7)
				rec.PL = g(8)
				rec.PI = g(9)
				rec.LS = g(10)
				rec.OMC = g(11)
				rec.MMDD = g(12)
			}
			out = append(out, rec)
		}
	}
	return out
}

// ---- SGS Rock (OCR path) ----
func adaptSGSRock(path string, pageIdxs []int) []*LabRecord {
	pages, err := extractPageTexts(path)
	if err != nil {
		log.Printf("[SGS] pdftotext failed: %v", err)
		return nil
	}

	labidRe := regexp.MustCompile(`(LL\d{2}-\d+-S\d+)`)
	projRe := regexp.MustCompile(`(?i)Project:\s*GHD\s*-\s*([^\n]+)`)
	dirRe := regexp.MustCompile(`(?i)Test Type and Direction:\s*([ADIB])`)
	is50Re := regexp.MustCompile(`(?i)Is\s*\(50\)\s*[=:]\s*([\d.]+)`)
	ucsRe := regexp.MustCompile(`(?i)Compressive[^\n]*([\d]+\.[\d]+)\s*MPa`)
	mcRe := regexp.MustCompile(`(?i)Moisture Content \(%\):\s*([\d.]+)`)

	var out []*LabRecord
	for _, i := range pageIdxs {
		if i >= len(pages) {
			continue
		}
		text := pages[i]
		low := strings.ToLower(text)
		if !strings.Contains(low, "point load index") && !strings.Contains(low, "uniaxial compressive") {
			continue
		}

		ocrText, err := ocrPage(path, i)
		if err != nil {
			log.Printf("[SGS] OCR page %d: %v – using pdftotext", i, err)
			ocrText = ""
		}
		combined := text + "\n" + ocrText

		rec := &LabRecord{Material: "rock"}
		if m := labidRe.FindStringSubmatch(combined); m != nil {
			rec.LabID = m[1]
		}
		if m := projRe.FindStringSubmatch(combined); m != nil {
			rec.Project = strings.TrimSpace(m[1])
		}

		if strings.Contains(low, "point load index") {
			direction := ""
			if m := dirRe.FindStringSubmatch(combined); m != nil {
				direction = m[1]
			}
			var is50 *float64
			if m := is50Re.FindStringSubmatch(combined); m != nil {
				is50 = parseFloat(m[1])
				if is50 != nil && *is50 >= 10 {
					v := round1(*is50 / 10)
					is50 = &v
				}
			}
			if direction == "D" {
				rec.Is50Diam = is50
			} else {
				rec.Is50Axial = is50
			}
		} else {
			if m := ucsRe.FindStringSubmatch(combined); m != nil {
				rec.UCS = parseFloat(m[1])
			}
			if m := mcRe.FindStringSubmatch(combined); m != nil {
				rec.MoistureContent = parseFloat(m[1])
			}
		}
		out = append(out, rec)
	}
	return out
}

// ---- Envirolab / MPL chemistry ----
func adaptEnvirolab(pages []string, pageIdxs []int) []*LabRecord {
	labmapOrder := []string{}
	labmap := map[string][2]string{}
	project := ""

	projRe := regexp.MustCompile(`\(\d+\s+([A-Za-z][^)]+)\)`)
	sampleRe := regexp.MustCompile(`(LL\d{2}-\d+-S\d+)\s+(BH-\d+)\s*-\s*([\d.]+-[\d.]+)`)

	for _, i := range pageIdxs {
		if i >= len(pages) {
			continue
		}
		t := pages[i]
		if project == "" {
			if m := projRe.FindStringSubmatch(t); m != nil {
				project = strings.TrimRight(strings.TrimSpace(m[1]), ".")
			}
		}
		for _, m := range sampleRe.FindAllStringSubmatch(t, -1) {
			labID := m[1]
			if _, exists := labmap[labID]; !exists {
				labmapOrder = append(labmapOrder, labID)
				labmap[labID] = [2]string{m[2], m[3]}
			}
		}
	}

	chem := map[string]map[string]*float64{}
	for _, i := range pageIdxs {
		if i >= len(pages) {
			continue
		}
		t := pages[i]
		low := strings.ToLower(t)
		if strings.Contains(low, "quality control") || strings.Contains(low, "batch") {
			continue
		}
		parseChemLine := func(pattern, key string) {
			re := regexp.MustCompile(pattern + `\s+([\d<.\s]+)`)
			m := re.FindStringSubmatch(t)
			if m == nil {
				return
			}
			vals := regexp.MustCompile(`<?\d+\.?\d*`).FindAllString(m[1], -1)
			for col, v := range vals {
				if col >= len(labmapOrder) {
					break
				}
				lID := labmapOrder[col]
				if chem[lID] == nil {
					chem[lID] = map[string]*float64{}
				}
				chem[lID][key] = parseFloat(strings.TrimLeft(v, "<"))
			}
		}
		parseChemLine(`pH pH units`, "pH")
		parseChemLine(`Chloride mg/kg \d+`, "Chloride")
		parseChemLine(`Sulfate mg/kg \d+`, "Sulfate")
	}

	var out []*LabRecord
	for _, labID := range labmapOrder {
		info := labmap[labID]
		rec := &LabRecord{
			Material:    "soil",
			Project:     project,
			LabID:       labID,
			TestID:      info[0],
			SampleDepth: info[1],
		}
		if c, ok := chem[labID]; ok {
			rec.PH = c["pH"]
			rec.Chloride = c["Chloride"]
			rec.Sulfate = c["Sulfate"]
		}
		out = append(out, rec)
	}
	return out
}

// ---- Combined PDF: route each page to the right adapter ----
func adaptCombined(path string, pages []string) []*LabRecord {
	var sgsPgs, envPgs []int
	var llPages []string
	for i, p := range pages {
		switch detectPageFormat(p) {
		case fmtSGSRock:
			sgsPgs = append(sgsPgs, i)
		case fmtEnvirolab:
			envPgs = append(envPgs, i)
		case fmtLiquidLabs:
			llPages = append(llPages, p)
		}
	}
	var records []*LabRecord
	if len(llPages) > 0 {
		records = append(records, adaptLiquidLabs(llPages, path)...)
	}
	if len(sgsPgs) > 0 {
		records = append(records, adaptSGSRock(path, sgsPgs)...)
	}
	if len(envPgs) > 0 {
		records = append(records, adaptEnvirolab(pages, envPgs)...)
	}
	return records
}

// ──────────────────────────────── MERGE ────────────────────────────────────

func mergeByLabID(records []*LabRecord) []*LabRecord {
	merged := map[string]*LabRecord{}
	order := []string{}
	var passthrough []*LabRecord

	nilCoalesce := func(a, b *float64) *float64 {
		if a != nil {
			return a
		}
		return b
	}

	for _, r := range records {
		if r.LabID == "" {
			passthrough = append(passthrough, r)
			continue
		}
		if _, exists := merged[r.LabID]; !exists {
			cp := *r
			merged[r.LabID] = &cp
			order = append(order, r.LabID)
			continue
		}
		m := merged[r.LabID]
		if r.PSDPassing != nil {
			if m.PSDPassing == nil {
				m.PSDPassing = map[float64]float64{}
			}
			for k, v := range r.PSDPassing {
				m.PSDPassing[k] = v
			}
		}
		m.LL = nilCoalesce(m.LL, r.LL)
		m.PL = nilCoalesce(m.PL, r.PL)
		m.PI = nilCoalesce(m.PI, r.PI)
		m.LS = nilCoalesce(m.LS, r.LS)
		m.MoistureContent = nilCoalesce(m.MoistureContent, r.MoistureContent)
		m.Is50Axial = nilCoalesce(m.Is50Axial, r.Is50Axial)
		m.Is50Diam = nilCoalesce(m.Is50Diam, r.Is50Diam)
		m.UCS = nilCoalesce(m.UCS, r.UCS)
		m.CaCO3 = nilCoalesce(m.CaCO3, r.CaCO3)
		m.PH = nilCoalesce(m.PH, r.PH)
		m.Chloride = nilCoalesce(m.Chloride, r.Chloride)
		m.Sulfate = nilCoalesce(m.Sulfate, r.Sulfate)
		if !m.PIisNP {
			m.PIisNP = r.PIisNP
		}
		if r.Material == "rock" {
			m.Material = "rock"
		}
		if m.Project == "" {
			m.Project = r.Project
		}
	}
	out := make([]*LabRecord, 0, len(order)+len(passthrough))
	for _, id := range order {
		out = append(out, merged[id])
	}
	return append(out, passthrough...)
}

// ──────────────────────────── HTML RENDERING ───────────────────────────────

const labHTMLStyle = `<style>
body{font-family:Arial,sans-serif;font-size:13px;margin:20px;color:#222}
h1{font-size:18px;margin-bottom:4px}
p{margin-top:32px;margin-bottom:6px;font-size:14px;font-style:italic}
table{border-collapse:collapse;width:100%;margin-bottom:36px;font-size:12px}
th,td{border:1px solid #999;padding:5px 8px;text-align:center;white-space:nowrap}
th{background:#1a1a1a;color:#fff;font-weight:bold;vertical-align:middle}
th.grp{background:#3a3a3a}
th.sub{background:#1a1a1a;font-weight:normal}
td.l{text-align:left}
tr:nth-child(even) td{background:#f5f5f5}
</style>`

func fmtF(v *float64) string {
	if v == nil {
		return ""
	}
	s := strconv.FormatFloat(*v, 'f', 2, 64)
	s = strings.TrimRight(s, "0")
	s = strings.TrimRight(s, ".")
	return html.EscapeString(s)
}

func esc(s string) string { return html.EscapeString(s) }

// ─── Soil table ─────────────────────────────────────────────────────────────

type soilColDef struct {
	key    string
	header string
	group  string
	left   bool
}

var soilCols = []soilColDef{
	{"test_id", "Test ID", "", true},
	{"sample_depth", "Sample depth (m)", "", true},
	{"soil_class", "Soil classification (AS 1726)", "", true},
	{"geo_unit", "Geological unit", "", true},
	{"clay", "% Clay", "Particle size distribution", false},
	{"silt", "% Silt", "Particle size distribution", false},
	{"sand", "% Sand", "Particle size distribution", false},
	{"gravel", "% Gravel", "Particle size distribution", false},
	{"fines", "% Fines", "Particle size distribution", false},
	{"LL", "LL", "Atterberg's Limit", false},
	{"PL", "PL", "Atterberg's Limit", false},
	{"PI", "PI", "Atterberg's Limit", false},
	{"LS", "LS", "Atterberg's Limit", false},
	{"org", "Organic Content %", "", false},
	{"smdd", "SMDD (t/m³)", "", false},
	{"mmdd", "MMDD (t/m³)", "", false},
	{"mc", "Moisture content (%)", "", false},
	{"omc", "OMC (%)", "", false},
	{"cbr", "CBR (%)", "", false},
}

func soilCell(r *LabRecord, key string) string {
	switch key {
	case "test_id":
		return esc(r.TestID)
	case "sample_depth":
		return esc(r.SampleDepth)
	case "soil_class":
		return esc(as1726SoilName(r.Gravel, r.Sand, r.Fines, r.Clay, r.Silt, r.PI, r.PIisNP, r.LL))
	case "geo_unit":
		return esc(r.GeologicalUnit)
	case "clay":
		return fmtF(r.Clay)
	case "silt":
		return fmtF(r.Silt)
	case "sand":
		return fmtF(r.Sand)
	case "gravel":
		return fmtF(r.Gravel)
	case "fines":
		return fmtF(r.Fines)
	case "LL":
		return fmtF(r.LL)
	case "PL":
		return fmtF(r.PL)
	case "PI":
		if r.PI != nil {
			return fmtF(r.PI)
		}
		if r.PIisNP {
			return "NP"
		}
		return ""
	case "LS":
		return fmtF(r.LS)
	case "org":
		return fmtF(r.OrganicContent)
	case "smdd":
		return fmtF(r.SMDD)
	case "mmdd":
		return fmtF(r.MMDD)
	case "mc":
		return fmtF(r.MoistureContent)
	case "omc":
		return fmtF(r.OMC)
	case "cbr":
		return fmtF(r.CBR)
	}
	return ""
}

func writeSoilTable(buf *bytes.Buffer, rows []*LabRecord, title string) {
	hasData := map[string]bool{}
	for _, r := range rows {
		if !r.PreSplit {
			classifyPSD(r)
		}
		derivePI(r)
		for _, c := range soilCols {
			if soilCell(r, c.key) != "" {
				hasData[c.key] = true
			}
		}
	}

	var active []soilColDef
	for _, c := range soilCols {
		if hasData[c.key] {
			active = append(active, c)
		}
	}

	fmt.Fprintf(buf, "<p>%s</p>\n<table>\n<thead>\n", esc(title))

	buf.WriteString("<tr>")
	i := 0
	for i < len(active) {
		c := active[i]
		if c.group == "" {
			fmt.Fprintf(buf, `<th rowspan="2">%s</th>`, esc(c.header))
			i++
		} else {
			j := i
			for j < len(active) && active[j].group == c.group {
				j++
			}
			fmt.Fprintf(buf, `<th colspan="%d" class="grp">%s</th>`, j-i, esc(c.group))
			i = j
		}
	}
	buf.WriteString("</tr>\n")

	buf.WriteString("<tr>")
	for _, c := range active {
		if c.group != "" {
			fmt.Fprintf(buf, `<th class="sub">%s</th>`, esc(c.header))
		}
	}
	buf.WriteString("</tr>\n</thead>\n<tbody>\n")

	for _, r := range rows {
		buf.WriteString("<tr>")
		for _, c := range active {
			cls := ""
			if c.left {
				cls = ` class="l"`
			}
			fmt.Fprintf(buf, "<td%s>%s</td>", cls, soilCell(r, c.key))
		}
		buf.WriteString("</tr>\n")
	}
	buf.WriteString("</tbody></table>\n")
}

// ─── Rock table ─────────────────────────────────────────────────────────────

type rockColDef struct {
	key    string
	header string
	group  string
	left   bool
}

var rockCols = []rockColDef{
	{"test_id", "Test ID", "", true},
	{"sample_depth", "Sample depth (m)", "", true},
	{"geo_unit", "Rock unit", "", true},
	{"is50_axial", "Axial", "Point Load Index Is50 (MPa)", false},
	{"is50_diam", "Diametral", "Point Load Index Is50 (MPa)", false},
	{"ucs", "UCS (MPa)", "", false},
	{"str_ucs", "Strength from UCS (AS 1726)", "", true},
	{"str_is50", "Strength from Is50 (AS 1726)", "", true},
	{"caco3", "CaCO₃ (%)", "", false},
}

func rockCellOf(r *LabRecord, key string) string {
	switch key {
	case "test_id":
		return esc(r.TestID)
	case "sample_depth":
		return esc(r.SampleDepth)
	case "geo_unit":
		if r.GeologicalUnit != "" {
			return esc(r.GeologicalUnit)
		}
		return esc(r.MaterialTxt)
	case "is50_axial":
		return fmtF(r.Is50Axial)
	case "is50_diam":
		return fmtF(r.Is50Diam)
	case "ucs":
		return fmtF(r.UCS)
	case "str_ucs":
		if r.UCS != nil {
			return esc(strengthLabel(*r.UCS))
		}
		return ""
	case "str_is50":
		var maxIs50 *float64
		if r.Is50Axial != nil {
			maxIs50 = r.Is50Axial
		}
		if r.Is50Diam != nil && (maxIs50 == nil || *r.Is50Diam > *maxIs50) {
			maxIs50 = r.Is50Diam
		}
		if maxIs50 != nil {
			lbl := strengthLabel(ucsFromIs50 * (*maxIs50))
			if lbl != "" {
				return esc(lbl + " \u2013 est. from Is50")
			}
		}
		return ""
	case "caco3":
		return fmtF(r.CaCO3)
	}
	return ""
}

func writeRockTable(buf *bytes.Buffer, rows []*LabRecord, title string) {
	hasData := map[string]bool{}
	for _, r := range rows {
		for _, c := range rockCols {
			if rockCellOf(r, c.key) != "" {
				hasData[c.key] = true
			}
		}
	}
	var active []rockColDef
	for _, c := range rockCols {
		if hasData[c.key] {
			active = append(active, c)
		}
	}

	fmt.Fprintf(buf, "<p>%s</p>\n<table>\n<thead>\n", esc(title))
	buf.WriteString("<tr>")
	i := 0
	for i < len(active) {
		c := active[i]
		if c.group == "" {
			fmt.Fprintf(buf, `<th rowspan="2">%s</th>`, esc(c.header))
			i++
		} else {
			j := i
			for j < len(active) && active[j].group == c.group {
				j++
			}
			fmt.Fprintf(buf, `<th colspan="%d" class="grp">%s</th>`, j-i, esc(c.group))
			i = j
		}
	}
	buf.WriteString("</tr>\n<tr>")
	for _, c := range active {
		if c.group != "" {
			fmt.Fprintf(buf, `<th class="sub">%s</th>`, esc(c.header))
		}
	}
	buf.WriteString("</tr>\n</thead>\n<tbody>\n")
	for _, r := range rows {
		buf.WriteString("<tr>")
		for _, c := range active {
			cls := ""
			if c.left {
				cls = ` class="l"`
			}
			fmt.Fprintf(buf, "<td%s>%s</td>", cls, rockCellOf(r, c.key))
		}
		buf.WriteString("</tr>\n")
	}
	buf.WriteString("</tbody></table>\n")
}

// ─── Chemistry table ─────────────────────────────────────────────────────────

func writeChemTable(buf *bytes.Buffer, rows []*LabRecord, title string) {
	hasData := [5]bool{}
	type chemRow [5]string
	var rendered []chemRow
	for _, r := range rows {
		cr := chemRow{esc(r.TestID), esc(r.SampleDepth), fmtF(r.PH), fmtF(r.Chloride), fmtF(r.Sulfate)}
		for i, v := range cr {
			if v != "" {
				hasData[i] = true
			}
		}
		rendered = append(rendered, cr)
	}
	headers := [5]string{"Test ID", "Sample depth (m)", "pH", "Chloride (mg/kg)", "Sulfate (mg/kg)"}
	leftIdx := map[int]bool{0: true, 1: true}

	fmt.Fprintf(buf, "<p>%s</p>\n<table>\n<thead>\n<tr>", esc(title))
	for i, h := range headers {
		if hasData[i] {
			fmt.Fprintf(buf, "<th>%s</th>", esc(h))
		}
	}
	buf.WriteString("</tr>\n</thead>\n<tbody>\n")
	for _, cr := range rendered {
		buf.WriteString("<tr>")
		for i, v := range cr {
			if !hasData[i] {
				continue
			}
			cls := ""
			if leftIdx[i] {
				cls = ` class="l"`
			}
			fmt.Fprintf(buf, "<td%s>%s</td>", cls, v)
		}
		buf.WriteString("</tr>\n")
	}
	buf.WriteString("</tbody></table>\n")
}

// ─────────────────────────────── PUBLIC API ────────────────────────────────

// CompileLabResultsToHTML reads the given PDF paths, auto-detects each file's
// lab format (scanning ALL pages, not just page 1), extracts and classifies
// all lab data, then returns a self-contained HTML document with one table
// per project × material type (Soil / Rock / Chemistry).
// Columns with no data are automatically omitted.
func CompileLabResultsToHTML(pdfPaths []string) (string, error) {
	var allRecords []*LabRecord

	for _, path := range pdfPaths {
		// Pre-filter: skip files that are clearly not lab certificates
		if !isLabReportPDF(path) {
			log.Printf("[LAB] skipping non-lab file: %s", filepath.Base(path))
			continue
		}

		pages, err := extractPageTexts(path)
		if err != nil {
			log.Printf("[LAB] skip %s: %v", filepath.Base(path), err)
			continue
		}
		if len(pages) == 0 {
			continue
		}

		var recs []*LabRecord
		if isCombined(pages) {
			// One PDF, multiple lab formats mixed across pages
			recs = adaptCombined(path, pages)
		} else {
			// Single format — scan ALL pages to detect it
			switch detectFormatFromPages(pages) {
			case fmtWG:
				recs = adaptWG(pages, path)
			case fmtLiquidLabs:
				recs = adaptLiquidLabs(pages, path)
			case fmtGHD:
				recs = adaptGHD(pages, path)
			case fmtSGSRock:
				idx := make([]int, len(pages))
				for i := range pages {
					idx[i] = i
				}
				recs = adaptSGSRock(path, idx)
			case fmtEnvirolab:
				idx := make([]int, len(pages))
				for i := range pages {
					idx[i] = i
				}
				recs = adaptEnvirolab(pages, idx)
			default:
				// isLabReportPDF passed but no known company/format found.
				// Likely a generic lab report — log and skip gracefully.
				log.Printf("[LAB] unknown format: %s", filepath.Base(path))
				continue
			}
		}
		allRecords = append(allRecords, recs...)
	}

	allRecords = mergeByLabID(allRecords)

	// Drop records that carry no useful data
	var filtered []*LabRecord
	for _, r := range allRecords {
		if r.TestID == "" {
			continue
		}
		hasAny := len(r.PSDPassing) > 0 || r.LL != nil || r.PL != nil ||
			r.UCS != nil || r.Is50Axial != nil || r.Is50Diam != nil ||
			r.CaCO3 != nil || r.PH != nil || r.Chloride != nil || r.Sulfate != nil ||
			r.SMDD != nil || r.MMDD != nil || r.OMC != nil || r.CBR != nil ||
			r.Gravel != nil || r.Sand != nil || r.Fines != nil || r.MoistureContent != nil
		if hasAny {
			filtered = append(filtered, r)
		}
	}
	allRecords = filtered

	// Group by normalised project name, preserving insertion order
	projOrder := []string{}
	byProject := map[string][]*LabRecord{}
	for _, r := range allRecords {
		p := normProject(r.Project)
		if _, ok := byProject[p]; !ok {
			projOrder = append(projOrder, p)
		}
		byProject[p] = append(byProject[p], r)
	}

	safeName := func(s string) string {
		return strings.Map(func(r rune) rune {
			if unicode.IsPrint(r) {
				return r
			}
			return -1
		}, s)
	}

	var buf bytes.Buffer
	buf.WriteString(`<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<title>Lab Results Summary</title>`)
	buf.WriteString(labHTMLStyle)
	buf.WriteString("</head><body>\n\n")

	for _, proj := range projOrder {
		recs := byProject[proj]

		var soil, rock, chem []*LabRecord
		for _, r := range recs {
			hasChem := r.PH != nil || r.Chloride != nil || r.Sulfate != nil
			switch {
			case hasChem:
				chem = append(chem, r)
			case r.Material == "rock":
				rock = append(rock, r)
			default:
				soil = append(soil, r)
			}
		}

		pn := safeName(proj)
		if len(soil) > 0 {
			writeSoilTable(&buf, soil,
				"Table – Summary of laboratory test results – geotechnical ["+pn+"]")
		}
		if len(rock) > 0 {
			writeRockTable(&buf, rock,
				"Table – Summary of laboratory test results – rock ["+pn+"]")
		}
		if len(chem) > 0 {
			writeChemTable(&buf, chem,
				"Table – Summary of laboratory test results – chemistry / durability ["+pn+"]")
		}
	}

	buf.WriteString("</body></html>")
	return buf.String(), nil
}
