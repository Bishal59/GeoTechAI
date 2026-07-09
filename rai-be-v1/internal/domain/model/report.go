package model

import (
	"time"

	"gorm.io/gorm"
)

type RigType string

const (
	RigTypeCPT3MultiRig RigType = "CPT-3 Multi-Rig"
	RigTypeSonicRig     RigType = "Sonic Rig"
	RigTypeRotaryRig    RigType = "Rotary Rig"
)

type SupportingFile struct {
	gorm.Model
	ProjectID uint     `gorm:"index;not null"`
	Project   *Project `gorm:"foreignKey:ProjectID"`
	FilePath  string   `gorm:"type:text;not null"`
	FileName  string   `gorm:"type:text"`
}

// Project represents a centralized hub for all site assessment variables.
// It bundles extracted document data, geolocation coordinates, custom user settings (like rig and depths),
// and structurally retains relations to the generated report topics and subtopics.
type Project struct {
	gorm.Model
	OwnerID                uint                    `gorm:"index"`
	User                   *User                   `gorm:"foreignKey:OwnerID"`
	ClientName             string                  `gorm:"not null"`
	ProjectAddress         string                  `gorm:"type:text"`
	StreetName             string                  `gorm:"type:text"`
	Latitude               float64                 `gorm:"default:0"`
	Longitude              float64                 `gorm:"default:0"`
	PlaceID                string                  `gorm:"type:text"`
	ProposedDevelopment    string                  `gorm:"type:text"`
	ObservationNarrative   string                  `gorm:"type:text"`
	ComplianceStatus       bool                    `gorm:"default:true"`
	DeviationReason        string                  `gorm:"type:text"`
	ProposalFilePath       string                  `gorm:"type:text"`
	ProposalFileSummary    string                  `gorm:"type:text"`
	TemplateFilePath       string                  `gorm:"type:text"`
	SupportingFileSummary  string                  `gorm:"type:text"`
	SupportingFilePath     string                  `gorm:"type:text"`            // keep for backward compat
	SupportingFiles        []SupportingFile        `gorm:"foreignKey:ProjectID"` // new
	NumberOfBoreholes      int                     `gorm:"default:0"`
	TargetedFromDepth      float64                 `gorm:"default:0"`
	TargetedToDepth        float64                 `gorm:"default:0"`
	RigUsed                RigType                 `gorm:"type:text"`
	Methodology            string                  `gorm:"type:text"`
	Topics                 []ReportTopic           `gorm:"foreignKey:ProjectID"`
	Report                 *Report                 `gorm:"foreignKey:ProjectID"`
	LeadAuthor             string                  `gorm:"type:text"`
	TechnicalReviewer      string                  `gorm:"type:text"`
	SiteDescription        string                  `gorm:"type:text"`
	SiteImagePath          string                  `gorm:"type:text"`
	SiteInspectionDate     *time.Time              `gorm:"type:timestamp"`
	SiteImageInfo          string                  `gorm:"type:text"`
	ProposalTextContext    string                  `gorm:"type:text" json:"proposal_text_context"`
	AssessmentRequirements []AssessmentRequirement `gorm:"foreignKey:ProjectID"`
}
// AssessmentRequirement denotes a specific compliance rule, evaluation milestone, or safety obligation
// that the AI builder forces into consideration when rendering related topics for a given project.
type AssessmentRequirement struct {
	gorm.Model
	ProjectID   uint     `gorm:"index;not null"`
	Project     *Project `gorm:"foreignKey:ProjectID"`
	Title       string   `gorm:"not null"`
	Description string   `gorm:"type:text"`
}

// ReportTopic holds an overarching categorical section for the finalized output document.
// Elements can be generated explicitly by AI heuristics or added manually by the user.
type ReportTopic struct {
	gorm.Model
	ProjectID  uint       `gorm:"index;not null"`
	Title      string     `gorm:"not null"`
	Order      int        `gorm:"default:0"`
	IsSelected bool       `gorm:"default:true"`
	IsCustom   bool       `gorm:"default:false"`
	SubTopics  []SubTopic `gorm:"foreignKey:TopicID"`
}

// SubTopic encapsulates lower-level sections falling under a specific ReportTopic.
// These are individually serialized to form specific section details in the HTML output.
type SubTopic struct {
	gorm.Model
	TopicID uint   `gorm:"index;not null"`
	Title   string `gorm:"not null"`
	Order   int    `gorm:"default:0"`
}

type ReportStatus string

const (
	ReportStatusPending    ReportStatus = "pending"
	ReportStatusProcessing ReportStatus = "processing"
	ReportStatusCompleted  ReportStatus = "completed"
	ReportStatusFailed     ReportStatus = "failed"
)

// Report acts as an umbrella grouping for the ultimately derived HTML content.
// It relies on background AI streams for generation and indicates its status dynamically.
type Report struct {
	gorm.Model
	ProjectID uint            `gorm:"uniqueIndex;not null"`
	Project   *Project        `gorm:"foreignKey:ProjectID"`
	Title     string          `gorm:"not null"`
	Status    ReportStatus    `gorm:"type:text;default:'pending'"`
	Sections  []ReportSection `gorm:"foreignKey:ReportID"`
}

// ReportSection embodies the top-level finalized output text corresponding to a Topic node.
type ReportSection struct {
	gorm.Model
	ReportID    uint               `gorm:"index;not null"`
	Title       string             `gorm:"not null"`
	Order       int                `gorm:"default:0"`
	ContentHTML string             `gorm:"type:text"`
	SubSections []ReportSubSection `gorm:"foreignKey:SectionID"`
}

// ReportSubSection contains granular finalized text nodes mapping to SubTopic requests.
type ReportSubSection struct {
	gorm.Model
	SectionID   uint   `gorm:"index;not null"`
	Title       string `gorm:"not null"`
	Order       int    `gorm:"default:0"`
	ContentHTML string `gorm:"type:text"`
}

// ReportSettings provides standardized defaults to populate formal cover pages, email contacts,
// company watermarks, and other structural branding constraints when serving PDFs.
type ReportSettings struct {
	gorm.Model
	UserID      uint   `gorm:"uniqueIndex;not null"`
	User        *User  `gorm:"foreignKey:UserID"`
	ABNNumber   string `gorm:"type:varchar(20)"`
	ACNNumber   string `gorm:"type:varchar(20)"`
	Email       string `gorm:"type:varchar(255)"`
	Phone       string `gorm:"type:varchar(30)"`
	Fax         string `gorm:"type:varchar(30)"`
	Address     string `gorm:"type:varchar(500)"`
	CompanyName string `gorm:"type:varchar(255)"`
	Website     string `gorm:"type:varchar(255)"`
	LogoPath    string `gorm:"type:varchar(500)"`
}
