package model

import "gorm.io/gorm"

// Company represents an organization that uses the platform.
// Created during user registration and associated with multiple users.
// Company subscription features (GeotechReport, PdfAnnotator) determine
// which capabilities are available to all users in that company.
//
// Key business rules:
// - Company name must be unique
// - Tax ID is optional but must be unique if provided
// - Feature flags are shared across all company users
// - Multiple users can belong to the same company
type Company struct {
	gorm.Model
	Name     string  `gorm:"size:255;not null;uniqueIndex" json:"name"` // Company legal name
	Email    *string `json:"email"`                                     // Company contact email
	Phone    string  `gorm:"size:20" json:"phone"`                      // Company phone number
	Address  string  `gorm:"type:text" json:"address"`                  // Full company address
	Website  string  `gorm:"size:255" json:"website"`                   // Company website URL
	TaxID    *string `gorm:"size:50;uniqueIndex" json:"tax_id"`         // Tax/VAT ID for invoicing
	Industry string  `json:"industry"`                                  // Industry classification
	IsActive bool    `gorm:"default:true" json:"is_active"`             // Soft delete flag
	// Feature subscription flags - determine what users of this company can access
	GeotechReport bool `gorm:"default:false" json:"geotech_report"` // Can generate geotechnical reports
	PdfAnnotator  bool `gorm:"default:false" json:"pdf_annotator"`  // Can use PDF annotation tools
}
