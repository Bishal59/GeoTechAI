package model

import (
	"gorm.io/gorm"
)

// File represents a document uploaded for AI analysis or geotechnical review.
// Files are organized within Folders (Projects) and can be analyzed using various AI services.
//
// Workflow:
// 1. User uploads file via /api/file endpoint
// 2. File stored on disk, path and metadata saved to database
// 3. File processed through OCR/gRPC for text extraction
// 4. Analysis results stored in Output field
// 5. Findings extracted and saved as Findings records
//
// Fields:
// - Type: MIME type of file (application/pdf, image/png, etc.)
// - Path: File system path to uploaded file
// - Output: JSON serialized AI analysis results
// - System: AI service used (openai, claude, local_gpt, etc.)
// - Asset: Extracted text or processed content
// - Findings: Extracted page-by-page findings from AI analysis
type File struct {
	*gorm.Model
	FolderID uint       // Parent folder/project this file belongs to
	Name     string     // Original file name
	Type     string     `gorm:"not null"` // MIME type
	Path     string     // File system path to stored file
	Output   string     // JSON serialized AI analysis/review results
	System   string     // AI system used for analysis
	Asset    string     // Extracted text content or processed asset
	Standards string    `gorm:"default:'[]'"` // JSON-serialized list of applicable AS/NZS standards (core + asset-specific) resolved for Domain/System/Asset at upload time
	Findings []Findings // Page-by-page findings extracted from analysis
	IsPublic bool       `gorm:"default:false"`       // Access control flag
	Folder   Folder     `gorm:"foreignKey:FolderID"` // Parent project folder
}

// Findings represents extracted insights from file analysis.
// AI analysis is broken down by page number for easy reference and remediation tracking.
//
// Example findings:
// - Structural issues identified on specific pages
// - Geological concerns at certain depths
// - Design recommendations by location in document
type Findings struct {
	*gorm.Model
	FileID     uint   `json:"fileID"`                     // Which file this finding is from
	PageNumber uint   `json:"page"`                       // Page number in source document
	File       *File  `gorm:"foreignKey:FileID" json:"-"` // Reference to parent file
	Content    string `json:"content"`                    // Description of finding
}
