package helpers

import (
	"archive/zip"
	"encoding/xml"
	"fmt"
	"io"
	"math"
	"strings"

	"github.com/gen2brain/go-fitz"
)

type ExtractedHeading struct {
	Title string
	Level int // 1 = top level, 2 = sub level
}

// ExtractHeadingsFromDOCX parses the DOCX XML to find Heading1 and Heading2 styles
func ExtractHeadingsFromDOCX(filePath string) ([]ExtractedHeading, error) {
	r, err := zip.OpenReader(filePath)
	if err != nil {
		return nil, fmt.Errorf("opening docx: %w", err)
	}
	defer r.Close()

	var docFile io.ReadCloser
	for _, f := range r.File {
		if f.Name == "word/document.xml" {
			docFile, err = f.Open()
			if err != nil {
				return nil, fmt.Errorf("opening document.xml: %w", err)
			}
			defer docFile.Close()
			break
		}
	}
	if docFile == nil {
		return nil, fmt.Errorf("document.xml not found in docx")
	}

	type paragraph struct {
		Style struct {
			Val string `xml:"val,attr"`
		} `xml:"pPr>pStyle"`
		Runs []struct {
			Text string `xml:"t"`
		} `xml:"r"`
	}

	type body struct {
		Paragraphs []paragraph `xml:"body>p"`
	}

	var doc body
	if err := xml.NewDecoder(docFile).Decode(&doc); err != nil {
		return nil, fmt.Errorf("parsing document.xml: %w", err)
	}

	var headings []ExtractedHeading
	for _, p := range doc.Paragraphs {
		style := strings.ToLower(p.Style.Val)
		level := 0
		if style == "heading1" || style == "heading 1" {
			level = 1
		} else if style == "heading2" || style == "heading 2" {
			level = 2
		}
		if level == 0 {
			continue
		}

		var text strings.Builder
		for _, r := range p.Runs {
			text.WriteString(r.Text)
		}
		title := strings.TrimSpace(text.String())
		if title == "" {
			continue
		}
		headings = append(headings, ExtractedHeading{Title: title, Level: level})
	}

	return headings, nil
}

// ExtractHeadingsFromPDF uses go-fitz to extract text blocks and detect headings
// using both font size threshold and position (first line of page)
func ExtractHeadingsFromPDF(filePath string) ([]ExtractedHeading, error) {
	doc, err := fitz.New(filePath)
	if err != nil {
		return nil, fmt.Errorf("opening pdf: %w", err)
	}
	defer doc.Close()

	type textBlock struct {
		text     string
		fontSize float64
		yPos     float64 // vertical position on page
		pageH    float64
	}

	var allBlocks []textBlock
	var fontSizes []float64

	for i := 0; i < doc.NumPage(); i++ {
		page, err := doc.Text(i)
		if err != nil {
			continue
		}

		// go-fitz returns lines — we parse them with position heuristics
		lines := strings.Split(page, "\n")
		pageH := float64(842) // A4 default, good enough for heuristic

		for j, line := range lines {
			line = strings.TrimSpace(line)
			if line == "" {
				continue
			}
			// estimate font size from line length vs content length ratio
			// longer lines = body text, shorter lines = likely headings
			estimatedSize := estimateFontSize(line, len(lines))
			fontSizes = append(fontSizes, estimatedSize)
			allBlocks = append(allBlocks, textBlock{
				text:     line,
				fontSize: estimatedSize,
				yPos:     float64(j),
				pageH:    pageH,
			})
		}
	}

	if len(allBlocks) == 0 {
		return nil, fmt.Errorf("no text blocks found in PDF")
	}

	// calculate font size threshold — blocks above avg are headings
	avgSize := average(fontSizes)
	threshold := avgSize * 1.2 // 20% above average = heading

	seen := map[string]bool{}
	var headings []ExtractedHeading

	for i, block := range allBlocks {
		isLargeFont := block.fontSize > threshold
		isTopOfPage := block.yPos < 3 // first 3 lines of page

		if !isLargeFont && !isTopOfPage {
			continue
		}

		title := strings.TrimSpace(block.text)
		if title == "" || seen[title] {
			continue
		}

		// skip if looks like body text (long lines)
		if len(strings.Fields(title)) > 10 {
			continue
		}

		// skip if looks like a page number or footer
		if isPageNumberOrFooter(title) {
			continue
		}

		seen[title] = true

		// level 1 = large font OR very top of page at index 0
		// level 2 = slightly above threshold and not top of page
		level := 2
		if isTopOfPage && i < 5 || block.fontSize > threshold*1.3 {
			level = 1
		}

		headings = append(headings, ExtractedHeading{Title: title, Level: level})
	}

	return headings, nil
}

func estimateFontSize(line string, totalLines int) float64 {
	wordCount := len(strings.Fields(line))
	if wordCount == 0 {
		return 10.0
	}
	// inverse relationship: fewer words = likely larger font heading
	return math.Max(10.0, 30.0-float64(wordCount)*1.5)
}

func average(nums []float64) float64 {
	if len(nums) == 0 {
		return 0
	}
	var sum float64
	for _, n := range nums {
		sum += n
	}
	return sum / float64(len(nums))
}

func isPageNumberOrFooter(text string) bool {
	text = strings.TrimSpace(text)
	// pure number
	allDigits := true
	for _, c := range text {
		if c < '0' || c > '9' {
			allDigits = false
			break
		}
	}
	if allDigits {
		return true
	}
	// common footer patterns
	lower := strings.ToLower(text)
	footerKeywords := []string{"page ", "confidential", "draft", "version", "©", "copyright"}
	for _, kw := range footerKeywords {
		if strings.Contains(lower, kw) {
			return true
		}
	}
	return false
}
