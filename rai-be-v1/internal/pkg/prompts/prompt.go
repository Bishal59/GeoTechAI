package prompts

import "github.com/Swetraj/golang-base/internal/domain/constants"

func RawPrompt(promptType string) string {
	switch promptType {
	case constants.TaskDesignReview:
		return drawingReviewPrompt
	case constants.TaskConceptPlanning:
		return conceptPlanningPrompt
	case constants.TaskGeneralNote:
		return generalNotesPrompt
	default:
		return "Invalid fileType"
	}
}
