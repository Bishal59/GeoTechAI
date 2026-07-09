package dto

import (
	"mime/multipart"
)

type UpdateProjectInput struct {
	ClientName           *string `json:"client_name"          form:"client_name"`
	ProjectAddress       *string `json:"project_address"      form:"project_address"`
	ProposedDevelopment  *string `json:"proposed_development" form:"proposed_development"`
	ObservationNarrative *string `json:"observation_narrative" form:"observation_narrative"`
	ComplianceStatus     *bool   `json:"compliance_status"    form:"compliance_status"`
	DeviationReason      *string `json:"deviation_reason"     form:"deviation_reason"`
	// NumberOfBoreholes    *int           `json:"number_of_boreholes" form:"number_of_boreholes"`
	// RigUsed      *model.RigType `json:"rig_used"           form:"rig_used"`
	Methodology         *string `json:"methodology"       form:"methodology"`
	SiteDescription     *string `json:"site_description"  form:"site_description"`
	TemplateFile        *multipart.FileHeader
	SiteImage           *multipart.FileHeader
	SiteInspectionDate  *string `json:"site_inspection_date" form:"site_inspection_date"`
	SiteImageInfo       *string `json:"site_image_info"      form:"site_image_info"`
	ProposalTextContext *string `json:"proposal_text_context" form:"proposal_text_context"`

	// TargetedFromDepth    *float64 `json:"targeted_from_depth" form:"targeted_from_depth"`
	// TargetedToDepth      *float64 `json:"targeted_to_depth"  form:"targeted_to_depth"`
}

type BulkCreateAssessmentRequirementItem struct {
	Title       string `json:"title" binding:"required"`
	Description string `json:"description"`
}

type BulkCreateAssessmentRequirementsInput struct {
	Requirements []BulkCreateAssessmentRequirementItem `json:"requirements" binding:"required,dive"`
}
