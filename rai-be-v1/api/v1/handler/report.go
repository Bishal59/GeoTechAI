package handler

import (
	"context"
	"fmt"
	"log"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/Swetraj/golang-base/api/middleware"
	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/services"
	"github.com/gin-gonic/gin"
)

// GetReport returns the generated report for a given project ID.
// It verifies that the user is either the project owner or a system administrator before releasing the report instance.
func (h *RoutesHandler) GetReport(c *gin.Context) {
	projectIDParam := c.Param("id")

	projectID, err := strconv.Atoi(projectIDParam)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	project, err := h.reportService.GetProjectByID(c.Request.Context(), uint(projectID))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "project not found"})
		return
	}

	if !authUser.IsAdmin && project.OwnerID != authUser.ID {
		c.JSON(http.StatusForbidden, gin.H{"error": "you are not authorized to view this report"})
		return
	}

	report, err := h.reportService.GetReportByProjectID(c.Request.Context(), uint(projectID))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "report not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"report": report,
	})
}

// GetAssessmentRequirements returns all associated assessment requirement topics for the provided project ID.
// This supports the report builder interface when it injects project analysis constraints.
func (h *RoutesHandler) GetAssessmentRequirements(c *gin.Context) {
	idParam := c.Param("id")
	projectID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	requirements, err := h.reportService.GetAssessmentRequirementsByProjectID(c.Request.Context(), uint(projectID))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"assessment_requirements": requirements})
}

// CreateProject is the multifaceted entry point for initiating a new reporting project.
// It accepts complex form data, extracts project variables, stores proposal/template files,
// and initiates downstream background tasks (such as AI extraction, and OCR) sequentially.
func (h *RoutesHandler) CreateProject(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	clientName := c.PostForm("client_name")
	projectAddress := c.PostForm("project_address")
	proposedDevelopment := c.PostForm("proposed_development")
	observationNarrative := c.PostForm("observation_narrative")
	deviationReason := c.PostForm("deviation_reason")
	complianceStatus := c.PostForm("compliance_status") != "false"

	// Parse multipart form to get multiple files
	form, err := c.MultipartForm()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "failed to parse form"})
		return
	}

	// Multiple supporting files
	supportingFiles := form.File["supporting_files"]
	if len(supportingFiles) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "at least one supporting_file is required"})
		return
	}

	var templateFile *multipart.FileHeader
	if fh, err := c.FormFile("template_file"); err == nil {
		templateFile = fh
	}

	var proposalFile *multipart.FileHeader
	if fh, err := c.FormFile("proposal_file"); err == nil {
		proposalFile = fh
	}

	var siteImageFile *multipart.FileHeader
	if fh, err := c.FormFile("site_image"); err == nil {
		siteImageFile = fh
	}

	// Validate all files
	filesToValidate := make([]*multipart.FileHeader, 0)
	filesToValidate = append(filesToValidate, supportingFiles...)
	if templateFile != nil {
		filesToValidate = append(filesToValidate, templateFile)
	}
	if proposalFile != nil {
		filesToValidate = append(filesToValidate, proposalFile)
	}
	for _, fh := range filesToValidate {
		ext := strings.ToLower(filepath.Ext(fh.Filename))
		if ext != ".pdf" && ext != ".docx" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "only .pdf and .docx files are allowed"})
			return
		}
	}

	numberOfBoreholes, _ := strconv.Atoi(c.PostForm("number_of_boreholes"))
	targetedFromDepth, _ := strconv.ParseFloat(c.PostForm("targeted_from_depth"), 64)
	targetedToDepth, _ := strconv.ParseFloat(c.PostForm("targeted_to_depth"), 64)
	methodology := c.PostForm("methodology")
	rigUsed := model.RigType(c.PostForm("rig_used"))
	leadAuthor := c.PostForm("lead_author")
	technicalReviewer := c.PostForm("technical_reviewer")
	siteDescription := c.PostForm("site_description")
	proposalTextContext := c.PostForm("proposal_text_context")

	// if rigUsed != "" && !helpers.IsValidRigType(rigUsed) {
	// 	c.JSON(http.StatusBadRequest, gin.H{"error": "invalid rig_used value"})
	// 	return
	// }

	tokenString, exists := c.Get("tokenString")
	if !exists {
		c.JSON(http.StatusBadRequest, "no token")
		return
	}
	sessionID := tokenString.(string)
	longitude, _ := strconv.ParseFloat(c.PostForm("longitude"), 64)
	latitude, _ := strconv.ParseFloat(c.PostForm("latitude"), 64)
	placeID := c.PostForm("place_id")
	streetName := c.PostForm("street_name")

	project, err := h.reportService.CreateProject(c.Request.Context(), services.CreateProjectInput{
		OwnerID:              authUser.ID,
		ClientName:           clientName,
		ProjectAddress:       projectAddress,
		ProposedDevelopment:  proposedDevelopment,
		ObservationNarrative: observationNarrative,
		ComplianceStatus:     complianceStatus,
		DeviationReason:      deviationReason,
		NumberOfBoreholes:    numberOfBoreholes,
		TargetedFromDepth:    targetedFromDepth,
		TargetedToDepth:      targetedToDepth,
		RigUsed:              rigUsed,
		Methodology:          methodology,
		ProposalFile:         proposalFile,
		TemplateFile:         templateFile,
		SupportingFiles:      supportingFiles,
		ProposalTextContext:  proposalTextContext,
		LeadAuthor:           leadAuthor,
		TechnicalReviewer:    technicalReviewer,
		SiteDescription:      siteDescription,
		SiteImage:            siteImageFile,
		Latitude:             latitude,
		Longitude:            longitude,
		PlaceID:              placeID,
		StreetName:           streetName,
	}, sessionID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "project created, file extractions running in background",
		"project": project,
	})
}

// GetProject fetches project metadata, handling validations for active project instances.
// Intended to hydrate frontend panels specifying current configurations of an established project.
func (h *RoutesHandler) GetProject(c *gin.Context) {
	idParam := c.Param("id")
	projectID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	project, err := h.reportService.GetProjectByID(c.Request.Context(), uint(projectID))
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"project": project})
}

func (h *RoutesHandler) CreateCustomTopic(c *gin.Context) {
	idParam := c.Param("id")
	projectID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	var body struct {
		Title string `json:"title" binding:"required"`
		Order int    `json:"order"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	topic, err := h.reportService.CreateCustomTopic(c.Request.Context(), services.CreateTopicInput{
		ProjectID: uint(projectID),
		Title:     body.Title,
		Order:     body.Order,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"topic": topic})
}

func (h *RoutesHandler) BulkUpdateTopics(c *gin.Context) {
	idParam := c.Param("id")
	projectID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	var body struct {
		Topics []services.UpdateTopicInput `json:"topics" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.reportService.BulkUpdateTopics(c.Request.Context(), uint(projectID), body.Topics); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "topics updated"})
}

func (h *RoutesHandler) ListProjects(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	projects, err := h.reportService.GetProjectsByOwner(c.Request.Context(), authUser.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"projects": projects})
}

func (h *RoutesHandler) ListTopics(c *gin.Context) {
	idParam := c.Param("id")
	projectID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	topics, err := h.reportService.GetTopicsByProjectID(c.Request.Context(), uint(projectID))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"topics": topics})
}

func (h *RoutesHandler) CreateSubTopic(c *gin.Context) {
	var body struct {
		TopicID uint   `json:"topic_id" binding:"required"`
		Title   string `json:"title" binding:"required"`
		Order   int    `json:"order"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	subtopic, err := h.reportService.CreateSubTopic(c.Request.Context(), services.CreateSubTopicInput{
		TopicID: body.TopicID,
		Title:   body.Title,
		Order:   body.Order,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"subtopic": subtopic})
}

func (h *RoutesHandler) DeleteSubTopic(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	idParam := c.Param("id")
	subtopicID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid subtopic id"})
		return
	}

	if err := h.reportService.DeleteSubTopic(c.Request.Context(), uint(subtopicID), authUser.ID); err != nil {
		if err.Error() == "forbidden" {
			c.JSON(http.StatusForbidden, gin.H{"error": "you are not the project owner"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "subtopic deleted"})
}

// GenerateReport issues a generative command to orchestrate the AI assembly of the entire report document.
// This executes asynchronous builder patterns across the previously curated topics, subtopics,
// assessment requirements, context vectors, and other components.
func (h *RoutesHandler) GenerateReport(c *gin.Context) {
	idParam := c.Param("id")
	projectID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	var body struct {
		Title string `json:"title" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	report, err := h.reportService.GenerateReport(c.Request.Context(), uint(projectID), body.Title, uint(authUser.ID))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusAccepted, gin.H{
		"message": "report generation started",
		"report":  report,
	})
}

func (h *RoutesHandler) BulkUpdateSubTopics(c *gin.Context) {
	idParam := c.Param("id")
	topicID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid topic id"})
		return
	}

	var body struct {
		SubTopics []services.UpdateSubTopicInput `json:"subtopics" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := h.reportService.BulkUpdateSubTopics(c.Request.Context(), uint(topicID), body.SubTopics); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "subtopics updated"})
}

func (h *RoutesHandler) BulkReplaceSubTopics(c *gin.Context) {
	idParam := c.Param("id")
	topicID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid topic id"})
		return
	}

	var body struct {
		SubTopics []services.BulkCreateSubTopicInput `json:"subtopics" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	subtopics, err := h.reportService.BulkReplaceSubTopics(c.Request.Context(), uint(topicID), body.SubTopics)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"subtopics": subtopics})
}

func (h *RoutesHandler) DeleteTopic(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	idParam := c.Param("id")
	topicID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid topic id"})
		return
	}

	if err := h.reportService.DeleteTopic(c.Request.Context(), uint(topicID), authUser.ID); err != nil {
		if err.Error() == "forbidden" {
			c.JSON(http.StatusForbidden, gin.H{"error": "you are not the project owner"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "topic deleted and orders updated"})
}

func (h *RoutesHandler) UpdateProject(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	projectID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	var input dto.UpdateProjectInput

	contentType := c.ContentType()
	if strings.Contains(contentType, "multipart/form-data") ||
		strings.Contains(contentType, "application/x-www-form-urlencoded") {
		if err := c.ShouldBind(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		// handle file only for multipart
		templateFile, err := c.FormFile("template_file")
		if err == nil {
			input.TemplateFile = templateFile
		}
		siteImage, err := c.FormFile("site_image")
		if err == nil {
			input.SiteImage = siteImage
		} else {
			fmt.Println("no site image")
		}
	} else {
		// JSON body
		if err := c.ShouldBindJSON(&input); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
	}

	project, err := h.reportService.UpdateProject(c.Request.Context(), authUser.ID, uint(projectID), input)
	if err != nil {
		switch err.Error() {
		case "project not found":
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
		case "forbidden":
			c.JSON(http.StatusForbidden, gin.H{"error": "you do not own this project"})
		case "no fields to update":
			c.JSON(http.StatusBadRequest, gin.H{"error": "no fields provided to update"})
		default:
			c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		}
		return
	}

	c.JSON(http.StatusOK, gin.H{"project": project})
}

func (h *RoutesHandler) CreateAssessmentRequirement(c *gin.Context) {
	idParam := c.Param("id")
	projectID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	var body struct {
		Title       string `json:"title" binding:"required"`
		Description string `json:"description" binding:"required"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	requirement, err := h.reportService.CreateAssessmentRequirement(c.Request.Context(), services.CreateAssessmentRequirementInput{
		ProjectID:   uint(projectID),
		Title:       body.Title,
		Description: body.Description,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"assessment_requirement": requirement})
}

func (h *RoutesHandler) UpdateAssessmentRequirement(c *gin.Context) {
	idParam := c.Param("id")
	requirementID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid requirement id"})
		return
	}

	var body struct {
		Title       *string `json:"title"`
		Description *string `json:"description"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if body.Title == nil && body.Description == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no fields provided to update"})
		return
	}

	requirement, err := h.reportService.UpdateAssessmentRequirement(c.Request.Context(), uint(requirementID), body.Title, body.Description)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"assessment_requirement": requirement})
}

func (h *RoutesHandler) DeleteAssessmentRequirement(c *gin.Context) {
	idParam := c.Param("id")
	requirementID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid requirement id"})
		return
	}

	if err := h.reportService.DeleteAssessmentRequirement(c.Request.Context(), uint(requirementID)); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "assessment requirement deleted"})
}

func (h *RoutesHandler) ServeProjectFile(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	fileName := c.Param("filename")
	filePath := filepath.Join("./uploads", fileName)

	if _, err := os.Stat(filePath); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "file not found on server"})
		return
	}

	project, err := h.reportService.GetProjectByFilePath(c.Request.Context(), filePath)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "no project associated with this file"})
		return
	}

	if project.OwnerID != authUser.ID {
		c.JSON(http.StatusForbidden, gin.H{"error": "forbidden"})
		return
	}

	c.File(filePath)
}

func (h *RoutesHandler) GetReportSettings(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	settings, err := h.reportService.GetReportSettings(c.Request.Context(), authUser.ID)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{"exists": false})
		return
	}

	c.JSON(http.StatusOK, gin.H{"settings": settings, "exists": true})
}

func (h *RoutesHandler) BulkCreateAssessmentRequirements(c *gin.Context) {
	projectIDParam := c.Param("id")
	projectID, err := strconv.Atoi(projectIDParam)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	var input dto.BulkCreateAssessmentRequirementsInput
	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	serviceInputs := make([]services.BulkCreateAssessmentRequirementInput, len(input.Requirements))
	for i, r := range input.Requirements {
		serviceInputs[i] = services.BulkCreateAssessmentRequirementInput{
			Title:       r.Title,
			Description: r.Description,
		}
	}

	requirements, err := h.reportService.BulkCreateAssessmentRequirements(c.Request.Context(), uint(projectID), serviceInputs)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"requirements": requirements})
}

const (
	logoUploadDir = "uploads/logos" // directory relative to working dir
	maxLogoSize   = 5 << 20         // 5 MB
)

var allowedLogoTypes = map[string]bool{
	"image/jpeg": true,
	"image/png":  true,
	"image/webp": true,
	"image/gif":  true,
}

func (h *RoutesHandler) UpsertReportSettings(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	var input services.UpsertReportSettingsInput

	contentType := c.ContentType()

	if strings.Contains(contentType, "multipart/form-data") {
		// ── multipart: text fields + optional logo file ───────────────────────
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxLogoSize+1<<20)
		if err := c.Request.ParseMultipartForm(maxLogoSize); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "request too large or invalid multipart"})
			return
		}

		input = services.UpsertReportSettingsInput{
			ABNNumber:   c.PostForm("abn_number"),
			ACNNumber:   c.PostForm("acn_number"),
			Email:       c.PostForm("email"),
			Phone:       c.PostForm("phone"),
			Fax:         c.PostForm("fax"),
			Address:     c.PostForm("address"),
			CompanyName: c.PostForm("company_name"),
			Website:     c.PostForm("website"),
		}

		// Handle optional logo
		file, header, err := c.Request.FormFile("logo")
		if err == nil {
			defer file.Close()

			contentType := header.Header.Get("Content-Type")
			if !allowedLogoTypes[contentType] {
				c.JSON(http.StatusBadRequest, gin.H{"error": "logo must be jpeg, png, webp, or gif"})
				return
			}

			ext := filepath.Ext(header.Filename)
			timestamp := time.Now().Format("20060102_150405")
			uniqueName := fmt.Sprintf("%s_%s%s", timestamp,
				sanitizeFilename(header.Filename[:len(header.Filename)-len(ext)]), ext)

			if err := os.MkdirAll(logoUploadDir, 0755); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "could not create upload directory"})
				return
			}

			destPath := filepath.Join(logoUploadDir, uniqueName)
			if err := saveUploadedFile(file, destPath); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "could not save logo"})
				return
			}
			input.LogoPath = destPath
		}

	} else {
		// ── plain JSON: original behaviour, no logo ───────────────────────────
		var body struct {
			ABNNumber   string `json:"abn_number"`
			ACNNumber   string `json:"acn_number"`
			Email       string `json:"email"`
			Phone       string `json:"phone"`
			Fax         string `json:"fax"`
			Address     string `json:"address"`
			CompanyName string `json:"company_name"`
			Website     string `json:"website"`
		}
		if err := c.ShouldBindJSON(&body); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		input = services.UpsertReportSettingsInput{
			ABNNumber:   body.ABNNumber,
			ACNNumber:   body.ACNNumber,
			Email:       body.Email,
			Phone:       body.Phone,
			Fax:         body.Fax,
			Address:     body.Address,
			CompanyName: body.CompanyName,
			Website:     body.Website,
		}
	}

	settings, err := h.reportService.UpsertReportSettings(c.Request.Context(), authUser.ID, input)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"settings": settings})
}

// ServeReportLogo serves the stored logo file for authenticated users.
func (h *RoutesHandler) ServeReportLogo(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)

	settings, err := h.reportService.GetReportSettings(c.Request.Context(), authUser.ID)
	if err != nil || settings.LogoPath == "" {
		c.JSON(http.StatusNotFound, gin.H{})
		return
	}

	// Security: make sure the resolved path stays inside the upload directory
	absUpload, _ := filepath.Abs(logoUploadDir)
	absLogo, err := filepath.Abs(settings.LogoPath)
	if err != nil || !isSubPath(absUpload, absLogo) {
		c.JSON(http.StatusForbidden, gin.H{"error": "invalid logo path"})
		return
	}

	c.File(absLogo)
}

// ── helpers ──────────────────────────────────────────────────────────────────

func saveUploadedFile(src interface{ Read([]byte) (int, error) }, dst string) error {
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer out.Close()
	buf := make([]byte, 32*1024)
	for {
		n, err := src.Read(buf)
		if n > 0 {
			if _, werr := out.Write(buf[:n]); werr != nil {
				return werr
			}
		}
		if err != nil {
			break
		}
	}
	return nil
}

// sanitizeFilename strips characters that are unsafe in file names.
func sanitizeFilename(name string) string {
	safe := make([]byte, 0, len(name))
	for _, c := range []byte(name) {
		if (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
			(c >= '0' && c <= '9') || c == '-' || c == '_' {
			safe = append(safe, c)
		} else {
			safe = append(safe, '_')
		}
	}
	if len(safe) == 0 {
		return "logo"
	}
	return string(safe)
}

func isSubPath(parent, child string) bool {
	rel, err := filepath.Rel(parent, child)
	if err != nil {
		return false
	}
	return !filepath.IsAbs(rel) && len(rel) >= 1 && rel[0] != '.'
}

func (h *RoutesHandler) CreateTopicWithSubTopics(c *gin.Context) {
	idParam := c.Param("id")
	projectID, err := strconv.ParseUint(idParam, 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid project id"})
		return
	}

	var body struct {
		Title     string                             `json:"title" binding:"required"`
		Order     int                                `json:"order"`
		SubTopics []services.BulkCreateSubTopicInput `json:"sub_topics"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	topic, err := h.reportService.CreateTopicWithSubTopics(c.Request.Context(), uint(projectID), services.CreateTopicWithSubTopicsInput{
		ProjectID: uint(projectID),
		Title:     body.Title,
		Order:     body.Order,
		SubTopics: body.SubTopics,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"topic": topic})
}

func (handler *RoutesHandler) GenerateWritingStyle(c *gin.Context) {

	userValue, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{
			"error": "unauthorized",
		})
		return
	}

	authUser := userValue.(middleware.AuthUser)

	form, err := c.MultipartForm()
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "invalid multipart form",
		})
		return
	}

	files := form.File["files"]
	if len(files) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "no files uploaded",
		})
		return
	}

	uploadDir := filepath.Join(".", "uploads", "writing_style")
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not create upload directory"})
		return
	}

	var savedPaths []string
	for _, fileHeader := range files {
		savedPath, err := saveUploadedFileHeader(fileHeader, uploadDir)
		if err != nil {
			log.Printf("failed to save uploaded file %s: %v", fileHeader.Filename, err)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save uploaded files"})
			return
		}
		savedPaths = append(savedPaths, savedPath)
	}

	if len(savedPaths) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "no files were saved"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Minute)
	defer cancel()

	err = handler.reportService.GenerateWritingStyleProfileFromFiles(ctx, authUser.ID, savedPaths)
	if err != nil {
		log.Println(err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "writing style profile generated successfully"})
}

func saveUploadedFileHeader(fh *multipart.FileHeader, uploadDir string) (string, error) {
	ext := strings.ToLower(filepath.Ext(fh.Filename))
	baseName := strings.TrimSuffix(fh.Filename, filepath.Ext(fh.Filename))
	sanitized := sanitizeFilename(baseName)
	timestamp := time.Now().Format("20060102_150405")
	finalName := fmt.Sprintf("%s_%s%s", sanitized, timestamp, ext)
	filePath := filepath.Join(uploadDir, finalName)

	src, err := fh.Open()
	if err != nil {
		return "", err
	}
	defer src.Close()

	if err := saveUploadedFile(src, filePath); err != nil {
		return "", err
	}

	return filePath, nil
}
