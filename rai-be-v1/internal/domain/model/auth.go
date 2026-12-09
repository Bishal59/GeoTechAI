// Package model defines GORM models that represent database entities.
// Each model maps to a database table and includes validation tags and JSON marshaling hints.
package model

import (
	"time"

	"gorm.io/gorm"
)

// User represents a system user account with authentication and authorization details.
// Users are associated with a Company and can own multiple Projects for document review.
//
// Key fields:
// - Email: Unique identifier for login (case-insensitive)
// - PasswordHash: bcrypt hash of password (never stored plain text)
// - Credits: Remaining credits for premium operations (starts at 100)
// - IsActive: Account activation status (set after email verification)
// - Role & IsAdmin: Authorization flags for access control
// - Feature flags: GeotechReport, PdfAnnotator (determined by company subscription)
// - WritingStyleProfile: JSON serialized custom writing preferences for report generation
type User struct {
	gorm.Model
	Email               string     `gorm:"unique;not null"`
	FullName            string     `gorm:"size:255" json:"full_name"`
	PasswordHash        string     `json:"-"` // Never expose in API responses
	PhoneNumber         string     `gorm:"size:20" json:"phone_number"`
	Provider            string     `gorm:"not null;default:'email'" json:"provider"` // 'email', 'google', 'github', etc.
	IsVerified          bool       `gorm:"not null;default:false" json:"is_verified"`
	IsActive            bool       `gorm:"default:false"` // Set to true after email verification
	CompanyID           uint       `json:"company_id"`
	Company             Company    `gorm:"foreignKey:CompanyID" json:"company"`   // User's organization
	TermsAcceptedAt     *time.Time `gorm:"default:null" json:"terms_accepted_at"` // Audit trail for compliance
	Credits             int        `gorm:"default:100" json:"credits"`            // Premium operation budget
	Role                string     `gorm:"default:'user'" json:"role"`            // 'user', 'admin'
	IsAdmin             bool       `gorm:"default:false" json:"is_admin"`         // Admin privilege flag
	GeotechReport       bool       `gorm:"default:false" json:"geotech_report"`   // Feature flag
	PdfAnnotator        bool       `gorm:"default:false" json:"pdf_annotator"`    // Feature flag
	WritingStyleProfile string     `gorm:"type:text" json:"-"`                    // JSON serialized writing preferences
	Projects            []Project  `gorm:"foreignKey:OwnerID"`                    // User's document projects
}

// VerificationToken represents one-time tokens for email verification and password reset.
// Tokens are single-use and expire after a set period (30 min for email, 24 hr for password reset).
//
// Token lifecycle:
// 1. Generated when user registers or requests password reset
// 2. Emailed to user as a link
// 3. User clicks link, token is validated and marked as used
// 4. Prevents token reuse attacks via Used flag
type VerificationToken struct {
	ID        uint   `gorm:"primarykey"`
	UserID    uint   `gorm:"not null"`    // User this token belongs to
	Token     string `gorm:"uniqueIndex"` // Random token sent in email
	Type      string `gorm:"index"`       // 'email_verification', 'password_reset'
	ExpiresAt time.Time
	Used      bool // Prevents token reuse attacks
}
