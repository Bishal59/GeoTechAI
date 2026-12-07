package helpers

import (
	"fmt"
	"image"
	"image/color"
	"image/png"
	"io"
	"log"
	"os"
	"sync"

	"github.com/gen2brain/go-fitz"
	"github.com/nfnt/resize"
)

// ConvertPdfToImagesFast converts PDF pages to fast compressed grayscale PNG images.
// Max width is 1024px, aspect ratio preserved, and pages are processed in parallel.
func ConvertPdfToImages(pdf io.Reader) ([]string, error) {
	const maxWidth uint = 1024

	pdfData, err := io.ReadAll(pdf)
	if err != nil {
		log.Println("[ConvertPdfToImages] FAILED reading PDF bytes:", err)
		return nil, err
	}
	log.Println("[ConvertPdfToImages] read", len(pdfData), "bytes from PDF reader")
	if len(pdfData) == 0 {
		log.Println("[ConvertPdfToImages] FAILED: 0 bytes read -- reader was already drained/empty")
		return nil, fmt.Errorf("empty PDF data (0 bytes read from reader)")
	}

	doc, err := fitz.NewFromMemory(pdfData)
	if err != nil {
		log.Println("[ConvertPdfToImages] FAILED fitz.NewFromMemory:", err)
		return nil, err
	}
	defer doc.Close()

	numPages := doc.NumPage()
	log.Println("[ConvertPdfToImages] MuPDF opened doc OK, numPages=", numPages)
	results := make([]string, numPages)
	errs := make([]error, numPages)

	var wg sync.WaitGroup
	wg.Add(numPages)

	for i := 0; i < numPages; i++ {
		go func(page int) {
			defer wg.Done()

			img, err := doc.Image(page)
			if err != nil {
				errs[page] = fmt.Errorf("failed to get page %d image: %w", page, err)
				return
			}

			// Resize quickly
			resized := resize.Resize(maxWidth, 0, img, resize.Bilinear)

			// Convert to grayscale (faster than full PNG8)
			gray := image.NewGray(resized.Bounds())
			for y := 0; y < resized.Bounds().Dy(); y++ {
				for x := 0; x < resized.Bounds().Dx(); x++ {
					gray.Set(x, y, color.GrayModel.Convert(resized.At(x, y)))
				}
			}

			tempImg, err := os.CreateTemp("", fmt.Sprintf("page-%d-*.png", page))
			if err != nil {
				errs[page] = fmt.Errorf("failed to create temp file for page %d: %w", page, err)
				return
			}
			defer tempImg.Close()

			if err := png.Encode(tempImg, gray); err != nil {
				errs[page] = fmt.Errorf("failed to encode PNG for page %d: %w", page, err)
				return
			}

			results[page] = tempImg.Name()
		}(i)
	}

	wg.Wait()
	log.Println("[ConvertPdfToImages] all page goroutines finished")

	// Check errors
	for _, e := range errs {
		if e != nil {
			log.Println("[ConvertPdfToImages] FAILED one or more pages:", e)
			return nil, e
		}
	}

	return results, nil
}
