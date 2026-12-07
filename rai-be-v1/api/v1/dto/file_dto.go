package dto

import (
	"encoding/json"
	"log"
	"mime/multipart"
	"slices"

	"github.com/Swetraj/golang-base/internal/domain/model"
)

type FileRequest struct {
	Name     string                `json:"name" form:"name" binding:"required"`
	System   string                `json:"system" form:"system" binding:"required"`
	Asset    string                `json:"asset" form:"asset" binding:"required"`
	FolderID uint                  `json:"projectID" form:"projectID" binding:"required"`
	Path     string                `json:"path" form:"path" binding:"required"`
	File     *multipart.FileHeader `form:"file,omitempty"`
}

type FileResponse struct {
	ID        uint     `json:"id"`
	Name      string   `json:"name"`
	System    string   `json:"system"`
	Asset     string   `json:"asset"`
	Path      string   `json:"path" form:"path"`
	Output    string   `json:"output"`
	Standards []string `json:"standards"`
}

// parseStandards safely unmarshals the JSON-serialized standards column;
// returns an empty slice (never nil) if the value is missing or malformed.
func parseStandards(raw string) []string {
	standards := []string{}
	if raw == "" {
		return standards
	}
	if err := json.Unmarshal([]byte(raw), &standards); err != nil {
		log.Println("failed to parse file standards:", err)
		return []string{}
	}
	return standards
}

type LLMMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type LLMRequest struct {
	Model       string       `json:"model"`
	Messages    []LLMMessage `json:"messages"`
	Temperature float32      `json:"temperature"`
	MaxTokens   uint         `json:"max_tokens"`
}

type LLMResponse struct {
	Output string `json:"output"`
	Error  string `json:"error,omitempty"`
}

type Page struct {
	PageNumber uint     `json:"page_number"`
	Findings   []string `json:"findings"`
	// Add page_size and page_notes fields if needed
}

type Response struct {
	Pages []Page `json:"pages"`
}

func FileResponseDTO(f *model.File) *FileResponse {
	grouped := make(map[uint][]string)
	for _, f := range f.Findings {
		grouped[f.PageNumber] = append(grouped[f.PageNumber], f.Content)
	}

	var pages []Page
	var pageNumbers []uint
	for page := range grouped {
		pageNumbers = append(pageNumbers, page)
	}

	slices.Sort(pageNumbers)

	for _, pageNum := range pageNumbers {
		pages = append(pages, Page{
			PageNumber: pageNum,
			Findings:   grouped[pageNum],
		})
	}

	response := Response{
		Pages: pages,
	}
	jsonBytes, err := json.Marshal(response)
	if err != nil {
		log.Fatal(err)
	}

	// Convert bytes to string
	jsonString := string(jsonBytes)

	return &FileResponse{
		ID:        f.ID,
		Name:      f.Name,
		Path:      f.Path,
		System:    f.System,
		Asset:     f.Asset,
		Output:    jsonString,
		Standards: parseStandards(f.Standards),
	}
}

func MapFileToResponse(files []*model.File) []FileResponse {
	result := make([]FileResponse, len(files))
	for i, f := range files {
		result[i] = FileResponse{
			ID:        f.ID,
			Name:      f.Name,
			System:    f.System,
			Path:      f.Path,
			Asset:     f.Asset,
			Output:    f.Output,
			Standards: parseStandards(f.Standards),
		}
	}
	return result
}
