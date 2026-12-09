package services

import (
	"bytes"
	"context"
	// "encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"mime/multipart"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"time"
	"unicode"

	"github.com/Swetraj/golang-base/api/v1/dto"
	grpcclient "github.com/Swetraj/golang-base/cmd/grpc_client"
	"github.com/Swetraj/golang-base/config"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/helpers"
	"github.com/Swetraj/golang-base/internal/pkg/prompts"
	"github.com/Swetraj/golang-base/internal/repository"
	"github.com/Swetraj/golang-base/internal/ws"
	"gorm.io/gorm"

	"code.sajari.com/docconv/v2"
	// openai "github.com/openai/openai-go/v2"
	// "github.com/openai/openai-go/v2/responses"
	"github.com/otiai10/gosseract/v2"
)

// ReportService defines the core business logic for handling projects, reports, topics, and assessment requirements.
// It orchestrates operations between standard CRUD repositories and external AI processing routines.
type ReportService interface {
	CreateProject(ctx context.Context, input CreateProjectInput, sessionID string) (*model.Project, error)
	GetProjectByID(ctx context.Context, projectID uint) (*model.Project, error)
	CreateCustomTopic(ctx context.Context, input CreateTopicInput) (*model.ReportTopic, error)
	BulkUpdateTopics(ctx context.Context, projectID uint, inputs []UpdateTopicInput) error
	GetProjectsByOwner(ctx context.Context, ownerID uint) ([]model.Project, error)
	GetAllProjects(ctx context.Context, filterUserID *uint) ([]model.Project, error)
	GetTopicsByProjectID(ctx context.Context, projectID uint) ([]model.ReportTopic, error)
	CreateSubTopic(ctx context.Context, input CreateSubTopicInput) (*model.SubTopic, error)
	DeleteSubTopic(ctx context.Context, subtopicID uint, ownerID uint) error
	GenerateReport(ctx context.Context, projectID uint, title string, UserID uint) (*model.Report, error)
	BulkUpdateSubTopics(ctx context.Context, topicID uint, inputs []UpdateSubTopicInput) error
	BulkReplaceSubTopics(ctx context.Context, topicID uint, inputs []BulkCreateSubTopicInput) ([]model.SubTopic, error)
	DeleteTopic(ctx context.Context, topicID uint, ownerID uint) error
	GetReportByProjectID(ctx context.Context, projectID uint) (*model.Report, error)
	UpdateProject(ctx context.Context, ownerID uint, projectID uint, input dto.UpdateProjectInput) (*model.Project, error)
	GetAssessmentRequirementsByProjectID(ctx context.Context, projectID uint) ([]model.AssessmentRequirement, error)
	CreateAssessmentRequirement(ctx context.Context, input CreateAssessmentRequirementInput) (*model.AssessmentRequirement, error)
	UpdateAssessmentRequirement(ctx context.Context, requirementID uint, title *string, description *string) (*model.AssessmentRequirement, error)
	DeleteAssessmentRequirement(ctx context.Context, requirementID uint) error
	GetProjectByFilePath(ctx context.Context, path string) (*model.Project, error)
	UpsertReportSettings(ctx context.Context, userID uint, input UpsertReportSettingsInput) (*model.ReportSettings, error)
	GetReportSettings(ctx context.Context, userID uint) (*model.ReportSettings, error)
	BulkCreateAssessmentRequirements(ctx context.Context, projectID uint, inputs []BulkCreateAssessmentRequirementInput) ([]model.AssessmentRequirement, error)
	CreateTopicWithSubTopics(ctx context.Context, projectID uint, input CreateTopicWithSubTopicsInput) (*model.ReportTopic, error)
	GenerateWritingStyleProfileFromFiles(ctx context.Context, userID uint, filePaths []string) error
}

type CreateSubTopicInput struct {
	TopicID uint
	Title   string
	Order   int
}

type CreateTopicInput struct {
	ProjectID uint
	Title     string
	Order     int
}

type CreateTopicWithSubTopicsInput struct {
	ProjectID uint
	Title     string
	Order     int
	SubTopics []BulkCreateSubTopicInput // reuses your existing type
}

type UpdateTopicInput struct {
	ID         uint
	Title      string
	Order      int
	IsSelected bool
}

type BulkCreateSubTopicInput struct {
	Title string `json:"title"`
	Order int    `json:"order"`
}

type CreateProjectInput struct {
	OwnerID              uint
	ClientName           string
	ProjectAddress       string
	StreetName           string
	Latitude             float64
	Longitude            float64
	PlaceID              string
	ProposedDevelopment  string
	ObservationNarrative string
	ComplianceStatus     bool
	DeviationReason      string
	ProposalTextContext  string
	ProposalFile         *multipart.FileHeader
	TemplateFile         *multipart.FileHeader
	SupportingFiles      []*multipart.FileHeader
	SiteImage            *multipart.FileHeader
	NumberOfBoreholes    int
	TargetedFromDepth    float64
	TargetedToDepth      float64
	RigUsed              model.RigType
	Methodology          string
	LeadAuthor           string
	TechnicalReviewer    string
	SiteDescription      string
}

type reportService struct {
	repo     repository.ReportRepository
	userRepo repository.UserRepository
	grpc     *grpcclient.Client
	ws       *ws.Manager
}

// NewReportService aggregates the necessary dependencies (repo, userRepo, grpc, ws)
// to formulate a concrete reportService instance that satisfies the ReportService interface.
func NewReportService(
	repo repository.ReportRepository,
	userRepo repository.UserRepository,
	g *grpcclient.Client,
	ws *ws.Manager,
) ReportService {
	return &reportService{repo, userRepo, g, ws}
}

type CreateAssessmentRequirementInput struct {
	ProjectID   uint
	Title       string
	Description string
}

func (s *reportService) GetAllProjects(ctx context.Context, filterUserID *uint) ([]model.Project, error) {
	return s.repo.GetAllProjects(ctx, filterUserID)
}

type UpsertReportSettingsInput struct {
	ABNNumber   string
	ACNNumber   string
	Email       string
	Phone       string
	Fax         string
	Address     string
	CompanyName string
	Website     string
	LogoPath    string // empty = do not change existing logo
}

type BulkCreateAssessmentRequirementInput struct {
	Title       string
	Description string
}

func (s *reportService) CreateTopicWithSubTopics(ctx context.Context, projectID uint, input CreateTopicWithSubTopicsInput) (*model.ReportTopic, error) {
	_, err := s.repo.GetProjectByID(ctx, projectID)
	if err != nil {
		return nil, fmt.Errorf("project not found: %w", err)
	}

	topic := &model.ReportTopic{
		ProjectID:  projectID,
		Title:      input.Title,
		Order:      input.Order,
		IsSelected: true,
		IsCustom:   true,
	}

	if err := s.repo.CreateTopic(ctx, topic); err != nil {
		return nil, fmt.Errorf("creating topic: %w", err)
	}

	if len(input.SubTopics) > 0 {
		subs := make([]model.SubTopic, len(input.SubTopics))
		for i, sub := range input.SubTopics {
			subs[i] = model.SubTopic{
				TopicID: topic.ID,
				Title:   sub.Title,
				Order:   sub.Order,
			}
		}
		if err := s.repo.BulkCreateSubTopics(ctx, subs); err != nil {
			return nil, fmt.Errorf("creating subtopics: %w", err)
		}
		topic.SubTopics = subs
	}

	return topic, nil
}

func (s *reportService) BulkCreateAssessmentRequirements(ctx context.Context, projectID uint, inputs []BulkCreateAssessmentRequirementInput) ([]model.AssessmentRequirement, error) {
	requirements := make([]model.AssessmentRequirement, len(inputs))
	for i, input := range inputs {
		requirements[i] = model.AssessmentRequirement{
			ProjectID:   projectID,
			Title:       input.Title,
			Description: input.Description,
		}
	}
	if err := s.repo.ReplaceAssessmentRequirements(ctx, projectID, requirements); err != nil {
		return nil, fmt.Errorf("replacing assessment requirements: %w", err)
	}

	existingTopics, err := s.repo.GetTopicsByProjectID(ctx, projectID)
	if err != nil {
		log.Printf("[UPDATE] failed to check existing topics project=%d: %v", projectID, err)
		existingTopics = []model.ReportTopic{}
	}

	existingRequirements, err := s.repo.GetAssessmentRequirementsByProjectID(ctx, projectID)
	if err != nil {
		log.Printf("[UPDATE] failed to check existing requirements project=%d: %v", projectID, err)
		existingRequirements = []model.AssessmentRequirement{}
	}

	project, err := s.repo.GetProjectByID(ctx, projectID)
	if err != nil {
		return nil, fmt.Errorf("failed to get project: %w", err)
	}

	if len(existingTopics) == 0 {
		//! Extracting text from the new template
		tocContext := ""
		if project.TemplateFilePath != "" {
			text, err := extractText(project.TemplateFilePath)
			if err != nil {
				return nil, fmt.Errorf("extracting text from template: %w", err)
			}

			tocContext = extractTOCContext(text, 300)
		}

		func() {
			fmt.Printf("[UPDATE] generating topics for project=%d\n", projectID)

			reqContext := ""
			for _, req := range existingRequirements {
				reqContext += fmt.Sprintf(`
					Assessment Requirement: %s
					Description: %s`,
					req.Title, req.Description)
			}

			text := fmt.Sprintf(`
				Project Address: %s
				Proposed Development: %s
				Observation Narrative: %s
				Compliance Status: %v
				Deviation Reason: %s
				Methodology: %s
				Old Report TOC Context: %s
				Site Description: %s
				Additional Context: %s
			`,
				project.ProjectAddress,
				project.ProposedDevelopment,
				project.ObservationNarrative,
				project.ComplianceStatus,
				project.DeviationReason,
				project.Methodology,
				tocContext,
				project.SiteDescription,
				reqContext,
			)

			topics, err := extractTopicsFromAI(text, project.TemplateFilePath != "")
			if err != nil {
				log.Printf("[UPDATE] topic extraction failed project=%d: %v", projectID, err)
				return
			}

			// Save topics
			var topicRecords []model.ReportTopic
			for _, t := range topics {
				topicRecords = append(topicRecords, model.ReportTopic{
					ProjectID:  projectID,
					Title:      t.Title,
					Order:      t.Order,
					IsSelected: true,
					IsCustom:   false,
				})
			}

			if err := s.repo.BulkCreateTopics(ctx, topicRecords); err != nil {
				log.Printf("[UPDATE] save topics failed project=%d: %v", projectID, err)
				return
			}

			savedTopics, err := s.repo.GetTopicsByProjectID(ctx, projectID)
			if err != nil {
				log.Printf("[UPDATE] fetch saved topics failed project=%d: %v", projectID, err)
				return
			}

			topicMap := map[string]uint{}
			for _, t := range savedTopics {
				topicMap[t.Title] = t.ID
			}

			// Only build and save subtopics if any topic actually has them
			var subRecords []model.SubTopic
			for _, t := range topics {
				if len(t.SubTopics) == 0 { // <-- skip topics with no subtopics
					continue
				}
				parentID, ok := topicMap[t.Title]
				if !ok {
					continue
				}
				for _, sub := range t.SubTopics {
					subRecords = append(subRecords, model.SubTopic{
						TopicID: parentID,
						Title:   sub.Title,
						Order:   sub.Order,
					})
				}
			}

			if len(subRecords) > 0 {
				if err := s.repo.BulkCreateSubTopics(ctx, subRecords); err != nil {
					log.Printf("[UPDATE] save subtopics failed project=%d: %v", projectID, err)
					return
				}
				fmt.Printf("[UPDATE] saved %d subtopics for project=%d\n", len(subRecords), projectID)
			} else {
				fmt.Printf("[UPDATE] no subtopics to save for project=%d\n", projectID)
			}
		}()
	}

	return requirements, nil
}

func (s *reportService) UpsertReportSettings(ctx context.Context, userID uint, input UpsertReportSettingsInput) (*model.ReportSettings, error) {
	settings := &model.ReportSettings{
		UserID:      userID,
		ABNNumber:   input.ABNNumber,
		ACNNumber:   input.ACNNumber,
		Email:       input.Email,
		Phone:       input.Phone,
		Fax:         input.Fax,
		Address:     input.Address,
		CompanyName: input.CompanyName,
		Website:     input.Website,
		LogoPath:    input.LogoPath,
	}
	if err := s.repo.UpsertReportSettings(ctx, settings); err != nil {
		return nil, fmt.Errorf("upserting report settings: %w", err)
	}
	return settings, nil
}

func (s *reportService) GetReportSettings(ctx context.Context, userID uint) (*model.ReportSettings, error) {
	settings, err := s.repo.GetReportSettingsByUserID(ctx, userID)
	if err != nil {
		return nil, fmt.Errorf("getting report settings: %w", err)
	}
	return settings, nil
}

// Implementations
func (s *reportService) CreateAssessmentRequirement(ctx context.Context, input CreateAssessmentRequirementInput) (*model.AssessmentRequirement, error) {
	_, err := s.repo.GetProjectByID(ctx, input.ProjectID)
	if err != nil {
		return nil, fmt.Errorf("project not found: %w", err)
	}

	requirement := &model.AssessmentRequirement{
		ProjectID:   input.ProjectID,
		Title:       input.Title,
		Description: input.Description,
	}

	if err := s.repo.CreateAssessmentRequirement(ctx, requirement); err != nil {
		return nil, fmt.Errorf("creating assessment requirement: %w", err)
	}

	return requirement, nil
}

func (s *reportService) UpdateAssessmentRequirement(ctx context.Context, requirementID uint, title *string, description *string) (*model.AssessmentRequirement, error) {
	assessment, err := s.repo.GetAssessmentRequirementByID(ctx, requirementID)
	if err != nil {
		return nil, fmt.Errorf("assessment requirement not found: %w", err)
	}

	existingRequirements, err := s.repo.GetAssessmentRequirementsByProjectID(ctx, assessment.ProjectID)
	if err != nil {
		log.Printf("[UPDATE] failed to check existing requirements project=%d: %v", assessment.ProjectID, err)
		existingRequirements = []model.AssessmentRequirement{}
	}

	requirementsText := ""
	if len(existingRequirements) > 0 {
		requirementsText = "Assessment Requirements:\n"
		for i, req := range existingRequirements {
			requirementsText += fmt.Sprintf("  %d. %s: %s\n", i+1, req.Title, req.Description)
		}
	} else {
		requirementsText = "Assessment Requirements: None\n"
	}

	// !XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX

	updates := map[string]interface{}{}
	if title != nil {
		updates["title"] = *title
	}
	if description != nil {
		updates["description"] = *description
	}

	if err := s.repo.UpdateAssessmentRequirementFields(ctx, requirementID, updates); err != nil {
		return nil, fmt.Errorf("updating assessment requirement: %w", err)
	}

	return s.repo.GetAssessmentRequirementByID(ctx, requirementID)
}

func (s *reportService) DeleteAssessmentRequirement(ctx context.Context, requirementID uint) error {
	_, err := s.repo.GetAssessmentRequirementByID(ctx, requirementID)
	if err != nil {
		return fmt.Errorf("assessment requirement not found: %w", err)
	}

	return s.repo.DeleteAssessmentRequirement(ctx, requirementID)
}

func (s *reportService) GetAssessmentRequirementsByProjectID(ctx context.Context, projectID uint) ([]model.AssessmentRequirement, error) {
	return s.repo.GetAssessmentRequirementsByProjectID(ctx, projectID)
}

func (s *reportService) GetReportByProjectID(ctx context.Context, projectID uint) (*model.Report, error) {
	report, err := s.repo.GetReportByProjectID(ctx, projectID)
	if err != nil {
		return nil, err
	}
	return report, nil
}

type UpdateSubTopicInput struct {
	ID    uint
	Title string
	Order int
}

// impl
func (s *reportService) BulkUpdateSubTopics(ctx context.Context, topicID uint, inputs []UpdateSubTopicInput) error {
	var subs []model.SubTopic
	for _, i := range inputs {
		subs = append(subs, model.SubTopic{
			Model:   gorm.Model{ID: i.ID},
			TopicID: topicID,
			Title:   i.Title,
			Order:   i.Order,
		})
	}
	return s.repo.BulkUpdateSubTopics(ctx, subs)
}

func (s *reportService) BulkReplaceSubTopics(ctx context.Context, topicID uint, inputs []BulkCreateSubTopicInput) ([]model.SubTopic, error) {
	_, err := s.repo.GetTopicByID(ctx, topicID)
	if err != nil {
		return nil, fmt.Errorf("topic not found: %w", err)
	}

	subs := make([]model.SubTopic, len(inputs))
	for i, input := range inputs {
		subs[i] = model.SubTopic{
			TopicID: topicID,
			Title:   input.Title,
			Order:   input.Order,
		}
	}

	if err := s.repo.ReplaceSubTopics(ctx, topicID, subs); err != nil {
		return nil, fmt.Errorf("replacing subtopics: %w", err)
	}

	return subs, nil
}

// topicItem is used to deserialize the AI response for template topics
type subTopicItem struct {
	Title string `json:"title"`
	Order int    `json:"order"`
}

type topicItem struct {
	Title     string         `json:"title"`
	Order     int            `json:"order"`
	SubTopics []subTopicItem `json:"sub_topics"`
}

func (s *reportService) DeleteTopic(ctx context.Context, topicID uint, ownerID uint) error {
	topic, err := s.repo.GetTopicByID(ctx, topicID)
	if err != nil {
		return fmt.Errorf("topic not found: %w", err)
	}

	project, err := s.repo.GetProjectByID(ctx, topic.ProjectID)
	if err != nil {
		return fmt.Errorf("project not found: %w", err)
	}

	if project.OwnerID != ownerID {
		return fmt.Errorf("forbidden")
	}

	deletedOrder := topic.Order

	if err := s.repo.DeleteTopic(ctx, topicID); err != nil {
		return fmt.Errorf("deleting topic: %w", err)
	}

	// reorder all topics that had a higher order than the deleted one
	affectedTopics, err := s.repo.GetTopicsByProjectIDAfterOrder(ctx, topic.ProjectID, deletedOrder)
	if err != nil {
		log.Printf("[DELETE TOPIC] reorder fetch error: %v", err)
		return nil
	}

	for _, t := range affectedTopics {
		t.Order = t.Order - 1
		if err := s.repo.BulkUpdateTopics(ctx, []model.ReportTopic{t}); err != nil {
			log.Printf("[DELETE TOPIC] reorder update error topicID=%d: %v", t.ID, err)
		}
	}

	return nil
}

func (s *reportService) GetTopicsByProjectID(ctx context.Context, projectID uint) ([]model.ReportTopic, error) {
	return s.repo.GetTopicsByProjectID(ctx, projectID)
}

func (s *reportService) CreateSubTopic(ctx context.Context, input CreateSubTopicInput) (*model.SubTopic, error) {
	// verify topic exists
	_, err := s.repo.GetTopicByID(ctx, input.TopicID)
	if err != nil {
		return nil, fmt.Errorf("topic not found: %w", err)
	}

	subtopic := &model.SubTopic{
		TopicID: input.TopicID,
		Title:   input.Title,
		Order:   input.Order,
	}

	if err := s.repo.CreateSubTopic(ctx, subtopic); err != nil {
		return nil, fmt.Errorf("creating subtopic: %w", err)
	}

	return subtopic, nil
}

type assessmentRequirementItem struct {
	Title       string `json:"title"`
	Description string `json:"description"`
}

func stripCodeFence(raw string, lang string) string {
	raw = strings.TrimSpace(raw)
	if lang != "" {
		raw = strings.TrimPrefix(raw, "```"+lang)
	}
	raw = strings.TrimPrefix(raw, "```")
	raw = strings.TrimSuffix(raw, "```")
	return strings.TrimSpace(raw)
}

/*
// OpenAI helper functions commented out — report generation now uses Claude:
func reportChatModelCandidates() []openai.ChatModel {
	if override := strings.TrimSpace(os.Getenv("OPENAI_CHAT_MODEL")); override != "" {
		return []openai.ChatModel{
			openai.ChatModel(override),
			openai.ChatModelGPT4_1_2025_04_14,
			openai.ChatModelGPT4o,
		}
	}

	return []openai.ChatModel{
		openai.ChatModelGPT4_1_2025_04_14,
		openai.ChatModelGPT4o,
	}
}

func isModelNotFoundError(err error) bool {
	if err == nil {
		return false
	}

	msg := strings.ToLower(err.Error())
	return strings.Contains(msg, "model_not_found") ||
		strings.Contains(msg, "deprecated") ||
		(strings.Contains(msg, "model `") && strings.Contains(msg, "has been deprecated"))
}

func chatCompletionWithFallback(ctx context.Context, label string, messages []openai.ChatCompletionMessageParamUnion) (*openai.ChatCompletion, error) {
	client := config.NewChatGPTClient()

	var lastErr error
	for i, model := range reportChatModelCandidates() {
		resp, err := client.Chat.Completions.New(ctx, openai.ChatCompletionNewParams{
			Model:    model,
			Messages: messages,
		})
		if err == nil {
			if i > 0 {
				log.Printf("[%s] fell back to OpenAI model=%s", label, model)
			}
			return resp, nil
		}

		lastErr = err
		if !isModelNotFoundError(err) {
			return nil, err
		}

		log.Printf("[%s] OpenAI model unavailable model=%s: %v", label, model, err)
	}

	return nil, lastErr
}
*/

func extractAssessmentRequirementsFromAI(proposedDevelopment string) ([]assessmentRequirementItem, error) {
	prompt := prompts.ExtractAssessmentRequirementsPrompt(proposedDevelopment)
	// fmt.Println("This is the full prompt sent to AI to extract the accessment requirements", prompt)
	// OpenAI implementation commented out — using Claude instead:
	// resp, err := chatCompletionWithFallback(context.Background(), "assessment", []openai.ChatCompletionMessageParamUnion{
	// 	openai.UserMessage(prompt),
	// })
	// if err != nil {
	// 	return nil, fmt.Errorf("openai call failed: %w", err)
	// }
	// raw := strings.TrimSpace(resp.Choices[0].Message.Content)

	raw, err := config.ClaudeTextCompletion(prompt)
	if err != nil {
		return nil, fmt.Errorf("claude assessment call failed: %w", err)
	}

	raw = stripCodeFence(raw, "json")

	var items []assessmentRequirementItem
	if err := json.Unmarshal([]byte(raw), &items); err != nil {
		return nil, fmt.Errorf("failed to parse assessment requirements JSON: %w, raw: %s", err, raw)
	}

	fmt.Printf("[ASSESSMENT] parsed %d requirements\n", len(items))
	return items, nil
}

func (s *reportService) DeleteSubTopic(ctx context.Context, subtopicID uint, ownerID uint) error {
	subtopic, err := s.repo.GetSubTopicByID(ctx, subtopicID)
	if err != nil {
		return fmt.Errorf("subtopic not found: %w", err)
	}

	// get topic → get project → check owner
	topic, err := s.repo.GetTopicByID(ctx, subtopic.TopicID)
	if err != nil {
		return fmt.Errorf("topic not found: %w", err)
	}

	project, err := s.repo.GetProjectByID(ctx, topic.ProjectID)
	if err != nil {
		return fmt.Errorf("project not found: %w", err)
	}

	if project.OwnerID != ownerID {
		return fmt.Errorf("forbidden")
	}

	deletedOrder := subtopic.Order
	topicID := subtopic.TopicID

	if err := s.repo.DeleteSubTopic(ctx, subtopicID); err != nil {
		return fmt.Errorf("deleting subtopic: %w", err)
	}

	// reorder all subtopics under the same topic that had a higher order
	affectedSubs, err := s.repo.GetSubTopicsByTopicIDAfterOrder(ctx, topicID, deletedOrder)
	if err != nil {
		log.Printf("[DELETE SUBTOPIC] reorder fetch error: %v", err)
		return nil
	}

	for _, sub := range affectedSubs {
		sub.Order = sub.Order - 1
		if err := s.repo.BulkUpdateSubTopics(ctx, []model.SubTopic{sub}); err != nil {
			log.Printf("[DELETE SUBTOPIC] reorder update error subID=%d: %v", sub.ID, err)
		}
	}

	return nil
}

func cleanExtractedText(text string) string {
	// Remove broken tag remnants like "p>", "/p>", "p/>", "w:t>", etc.
	brokenTags := regexp.MustCompile(`/?[a-zA-Z][a-zA-Z0-9:]*/?>`)
	text = brokenTags.ReplaceAllString(text, "")

	// Remove any fully-formed tags that slipped through like <p> </p>
	fullTags := regexp.MustCompile(`</?[a-zA-Z][a-zA-Z0-9:]*[^>]*>`)
	text = fullTags.ReplaceAllString(text, "")

	// Clean up blank lines
	multiBlank := regexp.MustCompile(`\n{3,}`)
	text = multiBlank.ReplaceAllString(text, "\n\n")

	lines := strings.Split(text, "\n")
	for i, line := range lines {
		lines[i] = strings.TrimSpace(line)
	}
	return strings.TrimSpace(strings.Join(lines, "\n"))
}

type ProjectFieldSuggestions struct {
	Summary              string  `json:"summary"`
	ProposedDevelopment  string  `json:"proposed_development"`
	ObservationNarrative string  `json:"observation_narrative"`
	ComplianceStatus     *bool   `json:"compliance_status"`
	DeviationReason      string  `json:"deviation_reason"`
	NumberOfBoreholes    int     `json:"number_of_boreholes"`
	TargetedFromDepth    float64 `json:"targeted_from_depth"`
	TargetedToDepth      float64 `json:"targeted_to_depth"`
	RigUsed              string  `json:"rig_used"`
	Methodology          string  `json:"methodology"`
}

// extractFieldsAndSummary does a single AI call for small docs (<20 pages).
// Returns both the compressed summary and all prefill fields in one shot.
func extractFieldsAndSummary(text string) (*ProjectFieldSuggestions, error) {
	prompt := prompts.ExtractFieldsAndSummaryPrompt(text)

	fmt.Printf("[PROPOSAL] combined extract+summary call (%d chars)\n", len(text))

	// OpenAI implementation commented out — using Claude instead:
	// resp, err := chatCompletionWithFallback(context.Background(), "proposal-combined", []openai.ChatCompletionMessageParamUnion{
	// 	openai.UserMessage(prompt),
	// })
	// if err != nil {
	// 	return nil, fmt.Errorf("openai call failed: %w", err)
	// }
	// raw := strings.TrimSpace(resp.Choices[0].Message.Content)

	raw, err := config.ClaudeTextCompletion(prompt)
	if err != nil {
		return nil, fmt.Errorf("claude proposal-combined call failed: %w", err)
	}
	fmt.Printf("[PROPOSAL] combined response (%d chars)\n", len(raw))

	raw = stripCodeFence(raw, "json")

	var result ProjectFieldSuggestions
	if err := json.Unmarshal([]byte(raw), &result); err != nil {
		return nil, fmt.Errorf("failed to parse combined JSON: %w, raw: %s", err, raw)
	}

	fmt.Printf("[PROPOSAL] combined parsed:  summary_len=%d\n", len(result.Summary))

	return &result, nil
}

func extractProjectFieldsFromProposal(text string) (*ProjectFieldSuggestions, error) {
	prompt := prompts.ExtractProjectFieldsPrompt(text)

	fmt.Printf("[PROPOSAL FIELDS] sending text to Claude (%d chars)\n", len(text))

	// OpenAI implementation commented out — using Claude instead:
	// resp, err := chatCompletionWithFallback(context.Background(), "proposal-fields", []openai.ChatCompletionMessageParamUnion{
	// 	openai.UserMessage(prompt),
	// })
	// if err != nil {
	// 	return nil, fmt.Errorf("openai call failed: %w", err)
	// }
	// raw := strings.TrimSpace(resp.Choices[0].Message.Content)

	raw, err := config.ClaudeTextCompletion(prompt)
	if err != nil {
		return nil, fmt.Errorf("claude proposal-fields call failed: %w", err)
	}
	fmt.Printf("[PROPOSAL FIELDS] received response (%d chars)\n", len(raw))
	fmt.Printf("[PROPOSAL FIELDS] raw response: %s\n", raw)
	raw = stripCodeFence(raw, "json")

	var result ProjectFieldSuggestions
	if err := json.Unmarshal([]byte(raw), &result); err != nil {
		return nil, fmt.Errorf("failed to parse fields JSON: %w, raw: %s", err, raw)
	}

	return &result, nil
}

// CreateProject receives multipart form elements, stores underlying files locally,
// logs coordinate points, and dispatches context-extraction AI tasks asynchronously.
func (s *reportService) CreateProject(ctx context.Context, input CreateProjectInput, sessionID string) (*model.Project, error) {
	// fmt.Println("=== WS DEBUG ===")
	// fmt.Println("Looking for sessionID:", sessionID)
	// fmt.Println("All active WS connections:", s.ws.ListAll())
	// fmt.Println("================")

	var err error

	var proposalPath string
	if input.ProposalFile != nil {
		proposalPath, err = saveFile(input.ProposalFile)
		if err != nil {
			return nil, fmt.Errorf("saving proposal file: %w", err)
		}
	}

	var templatePath string
	if input.TemplateFile != nil {
		templatePath, err = saveFile(input.TemplateFile)
		if err != nil {
			return nil, fmt.Errorf("saving template file: %w", err)
		}
	}

	var siteImagePath string
	if input.SiteImage != nil {
		siteImagePath, err = saveFile(input.SiteImage)
		if err != nil {
			return nil, fmt.Errorf("saving site image: %w", err)
		}
	}

	// Save all supporting files
	type savedSupportingFile struct {
		path     string
		fileName string
	}
	var savedSupportingFiles []savedSupportingFile
	for _, fh := range input.SupportingFiles {
		path, err := saveFile(fh)
		if err != nil {
			return nil, fmt.Errorf("saving supporting file %s: %w", fh.Filename, err)
		}
		savedSupportingFiles = append(savedSupportingFiles, savedSupportingFile{
			path:     path,
			fileName: fh.Filename,
		})
	}

	project := &model.Project{
		OwnerID:              input.OwnerID,
		ClientName:           input.ClientName,
		ProjectAddress:       input.ProjectAddress,
		ProposedDevelopment:  input.ProposedDevelopment,
		ObservationNarrative: input.ObservationNarrative,
		ProposalTextContext:  input.ProposalTextContext,
		ComplianceStatus:     input.ComplianceStatus,
		DeviationReason:      input.DeviationReason,
		NumberOfBoreholes:    input.NumberOfBoreholes,
		TargetedFromDepth:    input.TargetedFromDepth,
		TargetedToDepth:      input.TargetedToDepth,
		RigUsed:              input.RigUsed,
		Methodology:          input.Methodology,
		ProposalFilePath:     proposalPath,
		TemplateFilePath:     templatePath,
		LeadAuthor:           input.LeadAuthor,
		TechnicalReviewer:    input.TechnicalReviewer,
		SiteDescription:      input.SiteDescription,
		SiteImagePath:        siteImagePath,
		Latitude:             input.Latitude,
		Longitude:            input.Longitude,
		PlaceID:              input.PlaceID,
		StreetName:           input.StreetName,
	}
	if err := s.repo.CreateProject(ctx, project); err != nil {
		return nil, fmt.Errorf("creating project: %w", err)
	}

	// Save supporting file records to DB
	if len(savedSupportingFiles) > 0 {
		var supportingFileRecords []model.SupportingFile
		for _, sf := range savedSupportingFiles {
			supportingFileRecords = append(supportingFileRecords, model.SupportingFile{
				ProjectID: project.ID,
				FilePath:  sf.path,
				FileName:  sf.fileName,
			})
		}
		if err := s.repo.BulkCreateSupportingFiles(ctx, supportingFileRecords); err != nil {
			log.Printf("[SUPPORTING] failed to save file records project=%d: %v", project.ID, err)
		}
	}

	if proposalPath != "" || project.ProposalTextContext != "" {
		func(path string, projectID uint, existing model.Project) {
			fmt.Printf("[PROPOSAL] starting extraction for project=%d\n", projectID)
			text := ""
			if path == "" {
				text = ""
			} else {
				text, err = extractText(path)
				if err != nil {
					log.Printf("[PROPOSAL] extract error project=%d: %v", projectID, err)
					return
				}
			}
			text = cleanExtractedText(text)

			fmt.Println("This is the extracted text", text)
			fmt.Printf("[PROPOSAL] extracted %d chars for project=%d\n", len(text), projectID)

			var finalSummary string
			var suggestions *ProjectFieldSuggestions
			useSmallPath := false

			if path != "" {
				ext := strings.ToLower(filepath.Ext(path))
				if ext == ".pdf" {
					pageCount, err := getPDFPageCount(path)
					if err != nil {
						log.Printf("[PROPOSAL] page count failed, falling back to chunked: %v", err)
					} else {
						fmt.Printf("[PROPOSAL] PDF has %d pages for project=%d\n", pageCount, projectID)
						useSmallPath = pageCount < 40
					}
				}
			}

			if useSmallPath {
				fmt.Printf("[PROPOSAL] small PDF path: combined call for project=%d\n", projectID)
				suggestions, err = extractFieldsAndSummary(text)
				if err != nil {
					log.Printf("[PROPOSAL] combined extract error project=%d: %v", projectID, err)
					return
				}
				finalSummary = suggestions.Summary

			} else {
				fmt.Printf("[PROPOSAL] large/docx path: chunked summarize for project=%d\n", projectID)

				words := strings.Fields(text)
				totalWords := len(words)
				chunks := chunkText(text, chunkWordLimit)
				totalChunks := len(chunks)

				fmt.Printf("[PROPOSAL] total words=%d chunks=%d\n", totalWords, totalChunks)

				var chunkSummaries []string
				for i, chunk := range chunks {
					fmt.Printf("[PROPOSAL] processing chunk %d/%d\n", i+1, totalChunks)
					summary, err := summarizeChunk(chunk, i, totalChunks, totalWords)
					if err != nil {
						log.Printf("[PROPOSAL] chunk %d failed project=%d: %v", i+1, projectID, err)
						return
					}
					fmt.Printf("[PROPOSAL] chunk %d/%d done, summary length=%d chars\n", i+1, totalChunks, len(summary))
					chunkSummaries = append(chunkSummaries, summary)
				}

				if totalChunks == 1 {
					fmt.Printf("[PROPOSAL] single chunk, skipping merge\n")
					finalSummary = chunkSummaries[0]
				} else {
					fmt.Printf("[PROPOSAL] merging %d chunk summaries\n", totalChunks)
					finalSummary, err = mergeSummaries(chunkSummaries)
					if err != nil {
						log.Printf("[PROPOSAL] merge failed project=%d: %v", projectID, err)
						return
					}
					fmt.Printf("[PROPOSAL] final summary length=%d chars\n", len(finalSummary))
				}

				fmt.Println("This is the proposal text context", existing.ProposalTextContext)
				finalSummary += existing.ProposalTextContext
				fmt.Println("This is the final summary after appending the proposal text context", finalSummary)
				suggestions, err = extractProjectFieldsFromProposal(finalSummary)
				if err != nil {
					log.Printf("[PROPOSAL] field extraction error project=%d: %v", projectID, err)
					return
				}
			}

			// save summary
			if err := s.repo.UpdateProposalSummary(ctx, projectID, finalSummary); err != nil {
				log.Printf("[PROPOSAL] db update error project=%d: %v", projectID, err)
				return
			}
			fmt.Printf("[PROPOSAL] summary saved for project=%d\n", projectID)

			// prefill only empty fields
			updates := map[string]interface{}{}
			if existing.ProposedDevelopment == "" && suggestions.ProposedDevelopment != "" {
				updates["proposed_development"] = suggestions.ProposedDevelopment
			}
			if existing.ObservationNarrative == "" && suggestions.ObservationNarrative != "" {
				updates["observation_narrative"] = suggestions.ObservationNarrative
			}
			if existing.DeviationReason == "" && suggestions.DeviationReason != "" {
				updates["deviation_reason"] = suggestions.DeviationReason
			}
			if existing.NumberOfBoreholes == 0 && suggestions.NumberOfBoreholes > 0 {
				updates["number_of_boreholes"] = suggestions.NumberOfBoreholes
			}
			if existing.TargetedFromDepth == 0 && suggestions.TargetedFromDepth > 0 {
				updates["targeted_from_depth"] = suggestions.TargetedFromDepth
			}
			if existing.TargetedToDepth == 0 && suggestions.TargetedToDepth > 0 {
				updates["targeted_to_depth"] = suggestions.TargetedToDepth
			}
			if existing.RigUsed == "" && suggestions.RigUsed != "" {
				switch model.RigType(suggestions.RigUsed) {
				case model.RigTypeCPT3MultiRig, model.RigTypeSonicRig, model.RigTypeRotaryRig:
					updates["rig_used"] = suggestions.RigUsed
				default:
					log.Printf("[PROPOSAL] unknown rig type %q for project=%d, skipping", suggestions.RigUsed, projectID)
				}
			}
			if existing.Methodology == "" && suggestions.Methodology != "" {
				updates["methodology"] = suggestions.Methodology
			}

			if len(updates) == 0 {
				fmt.Printf("[PROPOSAL] no empty fields to prefill for project=%d\n", projectID)
				return
			}

			if err := s.repo.UpdateProjectFields(ctx, projectID, updates); err != nil {
				log.Printf("[PROPOSAL] field prefill db error project=%d: %v", projectID, err)
				return
			}
			fmt.Printf("[PROPOSAL] prefilled %d fields for project=%d\n", len(updates), projectID)
		}(proposalPath, project.ID, *project)
	}

	return project, nil
}

// extractTopicsFromAI sends template text to GPT-4o and returns structured topics
func extractTopicsFromAI(text string, templateExists bool) ([]topicItem, error) {
	prompt := ""
	if templateExists {
		prompt = prompts.ExtractTopicsPrompt(text)
	} else {
		prompt = prompts.ExtractTopicsPromptForNoTemplateCase(text)
	}

	// OpenAI implementation commented out — using Claude instead:
	// resp, err := chatCompletionWithFallback(context.Background(), "topics", []openai.ChatCompletionMessageParamUnion{
	// 	openai.UserMessage(prompt),
	// })
	// if err != nil {
	// 	return nil, fmt.Errorf("openai call failed: %w", err)
	// }
	// raw := strings.TrimSpace(resp.Choices[0].Message.Content)

	raw, err := config.ClaudeTextCompletion(prompt)
	if err != nil {
		return nil, fmt.Errorf("claude topics call failed: %w", err)
	}
	raw = stripCodeFence(raw, "json")

	var topics []topicItem
	if err := json.Unmarshal([]byte(raw), &topics); err != nil {
		return nil, fmt.Errorf("failed to parse topics JSON: %w, raw: %s", err, raw)
	}

	return topics, nil
}

func saveFile(fh *multipart.FileHeader) (string, error) {
	const uploadDir = "./uploads"
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		return "", fmt.Errorf("creating upload dir: %w", err)
	}

	ext := strings.ToLower(filepath.Ext(fh.Filename))
	baseName := strings.TrimSuffix(fh.Filename, filepath.Ext(fh.Filename))
	sanitized := strings.ToLower(strings.ReplaceAll(baseName, " ", "_"))
	timestamp := time.Now().Format("20060102_150405")
	finalName := fmt.Sprintf("%s_%s%s", sanitized, timestamp, ext)
	destPath := filepath.Join(uploadDir, finalName)

	src, err := fh.Open()
	if err != nil {
		return "", err
	}
	defer src.Close()

	dst, err := os.Create(destPath)
	if err != nil {
		return "", err
	}
	defer dst.Close()

	if _, err := io.Copy(dst, src); err != nil {
		return "", err
	}

	return destPath, nil
}

func extractText(filePath string) (string, error) {
	ext := strings.ToLower(filepath.Ext(filePath))
	switch ext {
	case ".pdf":
		return extractPDFSmart(filePath)
	case ".docx":
		return extractDOCX(filePath)
	default:
		return "", fmt.Errorf("unsupported file type: %s", ext)
	}
}

func extractPDFSmart(filePath string) (string, error) {
	scanned, err := isScannedPDF(filePath)
	if err != nil {
		log.Printf("[PDF] scan detection failed, falling back to OCR: %v", err)
		return extractPDFWithOCR(filePath)
	}

	if scanned {
		fmt.Printf("[PDF] scanned/image-based PDF detected → OCR path\n")
		return extractPDFWithOCR(filePath)
	}

	fmt.Printf("[PDF] digital PDF detected → pdftotext path\n")
	return extractPDFTextLayer(filePath)
}

func isScannedPDF(filePath string) (bool, error) {
	cmd := exec.Command("pdftotext", "-f", "1", "-l", "3", filePath, "-")
	out, err := cmd.Output()
	if err != nil {
		return false, fmt.Errorf("pdftotext sample failed: %w", err)
	}
	totalChars := len(strings.TrimSpace(string(out)))
	fmt.Printf("[PDF] sampled first 3 pages, found %d chars\n", totalChars)
	return totalChars < 100, nil
}

func extractPDFTextLayer(filePath string) (string, error) {
	cmd := exec.Command("pdftotext", "-layout", filePath, "-")
	out, err := cmd.Output()
	if err != nil {
		return "", fmt.Errorf("pdftotext extraction failed: %w", err)
	}

	result := strings.TrimSpace(string(out))
	if result == "" {
		log.Printf("[PDF TEXT] pdftotext returned empty, falling back to OCR")
		return extractPDFWithOCR(filePath)
	}

	fmt.Printf("[PDF TEXT] extracted %d chars from digital PDF\n", len(result))
	return result, nil
}

func getPDFPageCount(filePath string) (int, error) {
	cmd := exec.Command("pdfinfo", filePath)
	out, err := cmd.Output()
	if err != nil {
		return 0, fmt.Errorf("pdfinfo failed: %w", err)
	}

	for _, line := range strings.Split(string(out), "\n") {
		if strings.HasPrefix(line, "Pages:") {
			var count int
			fmt.Sscanf(strings.TrimSpace(strings.TrimPrefix(line, "Pages:")), "%d", &count)
			return count, nil
		}
	}

	return 0, fmt.Errorf("could not find page count in pdfinfo output")
}

func extractPDFWithOCR(filePath string) (string, error) {
	f, err := os.Open(filePath)
	if err != nil {
		return "", fmt.Errorf("opening pdf: %w", err)
	}
	defer f.Close()

	imagePaths, err := helpers.ConvertPdfToImages(f)
	if err != nil {
		return "", fmt.Errorf("converting pdf to images: %w", err)
	}
	defer func() {
		for _, p := range imagePaths {
			os.Remove(p)
		}
	}()

	client := gosseract.NewClient()
	defer client.Close()

	var sb strings.Builder
	for i, imgPath := range imagePaths {
		if err := client.SetImage(imgPath); err != nil {
			log.Printf("[OCR] skipping page %d: %v", i+1, err)
			continue
		}
		text, err := client.Text()
		if err != nil {
			log.Printf("[OCR] error on page %d: %v", i+1, err)
			continue
		}
		sb.WriteString(fmt.Sprintf("--- Page %d ---\n%s\n", i+1, text))
	}

	return sb.String(), nil
}

func extractDOCX(filePath string) (string, error) {
	res, err := docconv.ConvertPath(filePath)
	if err != nil {
		return "", err
	}
	return res.Body, nil
}

func (s *reportService) GetProjectByID(ctx context.Context, projectID uint) (*model.Project, error) {
	project, err := s.repo.GetProjectByID(ctx, projectID)
	if err != nil {
		return nil, fmt.Errorf("project not found: %w", err)
	}
	return project, nil
}

func (s *reportService) CreateCustomTopic(ctx context.Context, input CreateTopicInput) (*model.ReportTopic, error) {
	project, err := s.repo.GetProjectByID(ctx, input.ProjectID)
	if err != nil {
		return nil, fmt.Errorf("project not found: %w", err)
	}

	order := input.Order
	if order == 0 {
		order = len(project.Topics) + 1
	}

	topic := &model.ReportTopic{
		ProjectID:  input.ProjectID,
		Title:      input.Title,
		Order:      order,
		IsSelected: true,
		IsCustom:   true,
	}

	if err := s.repo.CreateTopic(ctx, topic); err != nil {
		return nil, fmt.Errorf("creating topic: %w", err)
	}

	return topic, nil
}

func (s *reportService) BulkUpdateTopics(ctx context.Context, projectID uint, inputs []UpdateTopicInput) error {
	var topics []model.ReportTopic
	for _, i := range inputs {
		topics = append(topics, model.ReportTopic{
			Model:      gorm.Model{ID: i.ID},
			ProjectID:  projectID,
			Title:      i.Title,
			Order:      i.Order,
			IsSelected: i.IsSelected,
		})
	}
	return s.repo.BulkUpdateTopics(ctx, topics)
}

func (s *reportService) GetProjectsByOwner(ctx context.Context, ownerID uint) ([]model.Project, error) {
	return s.repo.GetProjectsByOwner(ctx, ownerID)
}

const (
	chunkWordLimit = 40000
)

func chunkText(text string, wordLimit int) []string {
	words := strings.Fields(text)
	var chunks []string
	for i := 0; i < len(words); i += wordLimit {
		end := i + wordLimit
		if end > len(words) {
			end = len(words)
		}
		chunks = append(chunks, strings.Join(words[i:end], " "))
	}
	return chunks
}

func summarizeChunk(chunk string, chunkIndex, totalChunks, totalWords int) (string, error) {
	prompt := prompts.SummarizeChunkPrompt(chunk, chunkIndex, totalChunks, totalWords)

	// OpenAI implementation commented out — using Claude instead:
	// resp, err := chatCompletionWithFallback(context.Background(), "chunk-summary", []openai.ChatCompletionMessageParamUnion{
	// 	openai.UserMessage(prompt),
	// })
	// if err != nil {
	// 	return "", fmt.Errorf("openai chunk call failed: %w", err)
	// }
	// return strings.TrimSpace(resp.Choices[0].Message.Content), nil

	raw, err := config.ClaudeTextCompletion(prompt)
	if err != nil {
		return "", fmt.Errorf("claude chunk call failed: %w", err)
	}
	return strings.TrimSpace(raw), nil
}

func mergeSummaries(summaries []string) (string, error) {
	combined := strings.Join(summaries, "\n---\n")

	prompt := prompts.MergeSummariesPrompt(combined)

	// OpenAI implementation commented out — using Claude instead:
	// resp, err := chatCompletionWithFallback(context.Background(), "summary-merge", []openai.ChatCompletionMessageParamUnion{
	// 	openai.UserMessage(prompt),
	// })
	// if err != nil {
	// 	return "", fmt.Errorf("openai merge call failed: %w", err)
	// }
	// return strings.TrimSpace(resp.Choices[0].Message.Content), nil

	raw, err := config.ClaudeTextCompletion(prompt)
	if err != nil {
		return "", fmt.Errorf("claude merge call failed: %w", err)
	}
	return strings.TrimSpace(raw), nil
}

type subSectionResult struct {
	Title       string `json:"title"`
	Order       int    `json:"order"`
	ContentHTML string `json:"content_html"`
}

type sectionResult struct {
	Title       string             `json:"title"`
	Order       int                `json:"order"`
	ContentHTML string             `json:"content_html"`
	SubSections []subSectionResult `json:"sub_sections"`
}

type sectionPromptSubTopic struct {
	Title string `json:"title"`
	Order int    `json:"order"`
}

type sectionPromptTopic struct {
	Title     string                  `json:"title"`
	Order     int                     `json:"order"`
	SubTopics []sectionPromptSubTopic `json:"sub_topics"`
}

func (s *reportService) GenerateReport(ctx context.Context, projectID uint, title string, UserID uint) (*model.Report, error) {
	project, err := s.repo.GetProjectByID(ctx, projectID)
	if err != nil {
		return nil, fmt.Errorf("project not found: %w", err)
	}

	existing, err := s.repo.GetReportByProjectID(ctx, projectID)
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, fmt.Errorf("checking existing report: %w", err)
	}
	if existing != nil && existing.Status != model.ReportStatusFailed {
		return nil, fmt.Errorf("report already exists for this project")
	}

	topics, err := s.repo.GetSelectedTopicsWithSubTopics(ctx, projectID)
	if err != nil {
		return nil, fmt.Errorf("fetching topics: %w", err)
	}
	if len(topics) == 0 {
		return nil, fmt.Errorf("no selected topics found for this project")
	}

	// Reuse a failed report after a provider failure. Complete sections already
	// saved during a previous attempt are retained and skipped on retry.
	report := existing
	if report == nil {
		report = &model.Report{ProjectID: projectID, Title: title, Status: model.ReportStatusPending}
		if err := s.repo.CreateReport(ctx, report); err != nil {
			return nil, fmt.Errorf("creating report: %w", err)
		}
	}
	if err := s.repo.ClaimReportGeneration(ctx, report.ID); err != nil {
		return nil, fmt.Errorf("starting report generation: %w", err)
	}
	report.Status = model.ReportStatusProcessing

	user, err := s.userRepo.GetById(ctx, UserID)
	writingStyleProfile := "Default writing format: use formal professional engineering report language with clear technical paragraphs, evidence-based recommendations, and consistent geotechnical terminology."
	if err == nil && user != nil && strings.TrimSpace(user.WritingStyleProfile) != "" {
		writingStyleProfile = strings.TrimSpace(user.WritingStyleProfile)
	}

	fmt.Println("this is the users writing style format", writingStyleProfile)

	// Long provider calls must outlive the HTTP request and its client timeout.
	// Keep the returned report immutable while the background worker updates DB.
	workerReport := *report
	workerReport.Sections = append([]model.ReportSection(nil), report.Sections...)
	workerProject := *project
	workerTopics := append([]model.ReportTopic(nil), topics...)
	report.Status = model.ReportStatusProcessing
	go func() {
		workerCtx, cancel := context.WithTimeout(context.Background(), 45*time.Minute)
		defer cancel()

		if err := s.generateSections(workerCtx, &workerReport, &workerProject, workerTopics, writingStyleProfile); err != nil {
			log.Printf("[REPORT] generation failed report=%d: %v", workerReport.ID, err)
			statusCtx, statusCancel := context.WithTimeout(context.WithoutCancel(workerCtx), 10*time.Second)
			defer statusCancel()
			if statusErr := s.repo.UpdateReportStatus(statusCtx, workerReport.ID, model.ReportStatusFailed); statusErr != nil {
				log.Printf("[REPORT] failed status update report=%d: %v", workerReport.ID, statusErr)
			}
			return
		}

		if err := s.repo.UpdateReportStatus(workerCtx, workerReport.ID, model.ReportStatusCompleted); err != nil {
			log.Printf("[REPORT] final status update error report=%d: %v", workerReport.ID, err)
			statusCtx, statusCancel := context.WithTimeout(context.WithoutCancel(workerCtx), 10*time.Second)
			defer statusCancel()
			if statusErr := s.repo.UpdateReportStatus(statusCtx, workerReport.ID, model.ReportStatusFailed); statusErr != nil {
				log.Printf("[REPORT] failed status update report=%d: %v", workerReport.ID, statusErr)
			}
			return
		}

		if err := s.userRepo.DeductCredits(workerCtx, UserID, 9); err != nil {
			log.Printf("[CREDITS] deduction error user=%d: %v", UserID, err)
		}
		fmt.Printf("[REPORT] completed report=%d\n", workerReport.ID)
	}()

	return report, nil
}

func (s *reportService) generateSections(ctx context.Context,
	report *model.Report,
	project *model.Project,
	topics []model.ReportTopic,
	writingStyleProfile string,
) error {
	var supportingTexts []string
	var labPDFPaths []string

	supportingFiles, err := s.repo.GetSupportingFilesByProjectID(ctx, project.ID)
	if err != nil {
		log.Printf("[REPORT] could not fetch supporting files project=%d: %v", project.ID, err)
	} else {
		for _, sf := range supportingFiles {
			fmt.Printf("[REPORT] extracting supporting file=%s project=%d\n", sf.FileName, project.ID)
			text, err := extractText(sf.FilePath)
			if err != nil {
				log.Printf("[REPORT] skipping supporting file=%s: %v", sf.FileName, err)
				continue
			}
			//! Commented this code so that entire text is passed to AI rather than the summarized verison of it
			/* 			words := strings.Fields(text)
			   			if len(words) > 40000 {
			   				fmt.Printf("[REPORT] compressing supporting file=%s (%d words)\n", sf.FileName, len(words))
			   				chunks := chunkText(text, chunkWordLimit)
			   				var summaries []string
			   				for i, chunk := range chunks {
			   					summary, err := summarizeChunk(chunk, i, len(chunks), len(words))
			   					if err != nil {
			   						log.Printf("[REPORT] chunk %d compress error file=%s: %v", i+1, sf.FileName, err)
			   						continue
			   					}
			   					summaries = append(summaries, summary)
			   				}
			   				if len(summaries) > 1 {
			   					merged, err := mergeSummaries(summaries)
			   					if err != nil {
			   						log.Printf("[REPORT] merge error file=%s: %v", sf.FileName, err)
			   						text = strings.Join(summaries, "\n")
			   					} else {
			   						text = merged
			   					}
			   				} else if len(summaries) == 1 {
			   					text = summaries[0]
			   				}
			   			} */
			supportingTexts = append(supportingTexts, fmt.Sprintf("[File: %s]\n%s", sf.FileName, text))
			labPDFPaths = append(labPDFPaths, sf.FilePath)
		}
	}

	labTablesHTML := ""
	if len(labPDFPaths) > 0 {
		html, err := CompileLabResultsToHTML(labPDFPaths)
		fmt.Println("This is the html", html)

		if err != nil {
			log.Printf("[REPORT] lab table compile error project=%d: %v", project.ID, err)
		} else {
			labTablesHTML = html
			fmt.Printf("[REPORT] lab tables compiled, %d chars project=%d\n", len(html), project.ID)
		}
	}

	// fullSupportingText := strings.Join(supportingTexts, "\n\n")
	// summarizedSupportingText, err := summarizeChunk(fullSupportingText, 1, 1, len(strings.Fields(fullSupportingText)))
	// if err != nil {
	// 	log.Printf("[REPORT] supporting text summarization failed project=%d: %v", project.ID, err)
	// }
	if !strings.Contains(strings.ToLower(labTablesHTML), "<table") || strings.TrimSpace(labTablesHTML) == "" {
		// Text was already extracted successfully above. Use it directly so the
		// fallback also works with gateways that do not process PDF attachments.
		fallbackHTML := fallbackLabTablesHTMLFromAI(strings.Join(supportingTexts, "\n\n"))
		if fallbackHTML != "" {
			fmt.Println("This is the fallback", fallbackHTML)
			labTablesHTML = fallbackHTML
			fmt.Printf("[REPORT] lab tables fallback rendered, %d chars project=%d\n", len(fallbackHTML), project.ID)
		}
	}

	projectContext := buildProjectContext(project, labTablesHTML, supportingTexts...)

	var topicList []sectionPromptTopic
	for _, t := range topics {
		tc := sectionPromptTopic{
			Title:     t.Title,
			Order:     t.Order,
			SubTopics: []sectionPromptSubTopic{},
		}
		for _, sub := range t.SubTopics {
			tc.SubTopics = append(tc.SubTopics, sectionPromptSubTopic{
				Title: sub.Title,
				Order: sub.Order,
			})
		}
		topicList = append(topicList, tc)
	}

	topicListJSON, err := json.Marshal(topicList)
	if err != nil {
		return fmt.Errorf("marshaling topic list: %w", err)
	}

	fmt.Printf("[REPORT] streaming %d topics from AI report=%d\n", len(topics), report.ID)

	completedOrders := make(map[int]bool, len(report.Sections))
	for _, section := range report.Sections {
		completedOrders[section.Order] = true
	}
	saveSection := func(sec sectionResult) error {
		ensureSiteImagesPlaceholder([]sectionResult{sec})
		section := &model.ReportSection{
			ReportID:    report.ID,
			Title:       sec.Title,
			Order:       sec.Order,
			ContentHTML: sec.ContentHTML,
		}
		subSections := make([]model.ReportSubSection, 0, len(sec.SubSections))
		for _, sub := range sec.SubSections {
			subSections = append(subSections, model.ReportSubSection{
				Title:       sub.Title,
				Order:       sub.Order,
				ContentHTML: sub.ContentHTML,
			})
		}
		if err := s.repo.CreateReportSectionWithSubSections(ctx, section, subSections); err != nil {
			return fmt.Errorf("saving section %q and its subsections: %w", sec.Title, err)
		}
		report.Sections = append(report.Sections, *section)
		completedOrders[sec.Order] = true
		fmt.Printf("[REPORT] section saved title=%s sectionID=%d subsections=%d\n", sec.Title, section.ID, len(subSections))
		return nil
	}
	sections, err := generateAllSectionsFromAI(projectContext, string(topicListJSON), writingStyleProfile, completedOrders, saveSection)
	if err != nil {
		return fmt.Errorf("AI generation failed: %w", err)
	}

	fmt.Printf("[REPORT] AI returned %d sections report=%d\n", len(sections), report.ID)
	if len(report.Sections) != len(topics) {
		return fmt.Errorf("saved %d complete sections for %d topics; refusing incomplete report", len(report.Sections), len(topics))
	}

	return nil
}

const (
	maxFallbackRawTextChars = 30000
	maxProjectContextChars  = 40000
)

func trimTextForAI(text string, maxChars int) string {
	text = strings.TrimSpace(text)
	if text == "" || len([]rune(text)) <= maxChars {
		return text
	}
	trimmed := []rune(text)[:maxChars]
	return string(trimmed) + "\n\n[TRUNCATED: original text exceeded the model context limit]"
}

func fallbackLabTablesHTMLFromAI(rawText string) string {
	if strings.TrimSpace(rawText) == "" {
		return ""
	}

	rawText = trimTextForAI(rawText, maxFallbackRawTextChars)

	prompt := strings.ReplaceAll(`You are a geotechnical laboratory data extraction assistant.

You will be given raw text extracted from one or more geotechnical laboratory report PDFs. Your job is to extract all lab test results and return them as complete HTML tables.

IMPORTANT: Return ONLY valid HTML. No explanation, no markdown, no code fences. Just raw HTML starting with <!DOCTYPE html>.

You must generate up to THREE separate tables depending on what data exists in the source text. Only render a table if that data type actually exists in the source text.

=== TABLE 1: GEOTECHNICAL (SOIL) ===
Only render this table if any soil test data exists (LL, PL, PI, PSD, fractions, compaction, CBR).
Title paragraph text: Table – Summary of laboratory test results – geotechnical

The table must have a two-row grouped header exactly like this:

Row 1 headers (with rowspan/colspan):
- "Test ID" rowspan=2
- "Sample depth (m)" rowspan=2
- "Soil classification (AS 1726)" rowspan=2
- "Geological unit" rowspan=2
- "Particle size distribution" colspan=5  (group header)
- "Atterberg's Limits" colspan=4          (group header)
- "Physical properties" colspan=6         (group header)

Row 2 sub-headers under each group:
- Under Particle size distribution: % Clay | % Silt | % Sand | % Gravel | % Fines
- Under Atterberg's Limits: LL | PL | PI | LS
- Under Physical properties: Organic Content % | SMDD (t/m³) | MMDD (t/m³) | Moisture Content % | OMC % | CBR %

Data mapping:
- Test ID → test_id field
- Sample depth → sample_depth field
- Soil classification → material_txt field (the soil description like "sandy CLAY", "GRAVEL")
- Geological unit → geological_unit field
- % Clay → clay field
- % Silt → silt field
- % Sand → sand field
- % Gravel → gravel field
- % Fines → fines field
- LL → ll field
- PL → pl field
- PI → pi field (if non-plastic show "NP")
- LS → ls field
- Organic Content % → organic_content field
- SMDD → smdd field
- MMDD → mmdd field
- Moisture Content % → moisture_content field
- OMC % → omc field
- CBR % → cbr field

=== TABLE 2: ROCK ===
Only render this table if any rock test data exists (is50_axial, is50_diam, ucs, caco3).
Title paragraph text: Table – Summary of laboratory test results – rock

Single-row header with these columns:
Test ID | Sample depth (m) | Rock unit | Axial Is50 (MPa) | Diametral Is50 (MPa) | UCS (MPa) | Strength from UCS (AS 1726) | Strength from Is50 (AS 1726) | CaCO₃ %

Data mapping:
- Test ID → test_id
- Sample depth → sample_depth
- Rock unit → geological_unit
- Axial Is50 → is50_axial
- Diametral Is50 → is50_diam
- UCS → ucs
- Strength from UCS → derive from UCS value using AS 1726: <0.25 MPa=Extremely Low, 0.25-1=Very Low, 1-5=Low, 5-25=Medium, 25-50=High, 50-100=Very High, >100=Extremely High
- Strength from Is50 → derive from Is50 value using same AS 1726 scale applied to Is50*24 as approximate UCS
- CaCO₃ % → caco3

=== TABLE 3: CHEMISTRY / DURABILITY ===
Only render this table if any chemistry data exists (ph, chloride, sulfate).
Title paragraph text: Table – Summary of laboratory test results – chemistry / durability

Single-row header with these columns:
Test ID | Sample depth (m) | pH | Chloride (mg/kg) | Sulfate (mg/kg)

Data mapping:
- Test ID → test_id
- Sample depth → sample_depth
- pH → ph
- Chloride → chloride
- Sulfate → sulfate

=== EXTRACTION RULES ===

1. SAMPLE IDENTIFICATION
   - test_id is the field sample ID like BH-01, TP-03, Bore 1, S-04
   - sample_depth is the depth interval like 1.5-3.0 or 2.00-3.50
   - If a sample has both geotechnical and chemistry data, it appears as a row in BOTH Table 1 and Table 3

2. PSD FRACTIONS
   - gravel, sand, fines, clay, silt are percentages
   - Only populate if the report explicitly states these percentages
   - Do not calculate from raw sieve data yourself

3. ATTERBERG LIMITS
   - If PI is reported as NP (non-plastic), show "NP" in the PI cell
   - Leave cells empty if the value was not reported

4. ROCK STRENGTH
   - is50_axial and is50_diam are in MPa
   - If Is50 values appear greater than 10, divide by 10 (converting from kN to MPa)
   - ucs is in MPa

5. CHEMISTRY
   - If a value is preceded by < (less than detection limit), show it as-is e.g. <5

6. EMPTY CELLS
   - Leave the cell empty if a value was not reported for that sample
   - Never guess or estimate values

7. HTML STYLE
   Use exactly this style block in the <head>:
   <style>
   body{font-family:Arial,sans-serif;font-size:13px;margin:20px;color:#222}
   p{margin-top:32px;margin-bottom:6px;font-size:14px;font-style:italic}
   table{border-collapse:collapse;width:100%;margin-bottom:36px;font-size:12px}
   th,td{border:1px solid #999;padding:5px 8px;text-align:center;white-space:nowrap}
   th{background:#1a1a1a;color:#fff;font-weight:bold;vertical-align:middle}
   th.grp{background:#3a3a3a}
   th.sub{background:#1a1a1a;font-weight:normal}
   td.l{text-align:left}
   tr:nth-child(even) td{background:#f5f5f5}
   </style>

   Apply class="grp" to group header cells (Particle size distribution, Atterberg's Limits, Physical properties).
   Apply class="sub" to sub-header cells under groups (% Clay, % Silt, LL, PL, etc).
   Apply class="l" to left-aligned text cells (Test ID, Sample depth, Soil classification, Geological unit).

Here is the raw extracted text from the lab report PDFs:

<lab_report_text>
{{RAW_PDF_TEXT}}
</lab_report_text>
`, "{{RAW_PDF_TEXT}}", rawText)

	raw, err := config.ClaudeTextCompletionStreaming(prompt)
	if err != nil {
		log.Printf("[REPORT] fallback lab Claude call failed: %v", err)
		return ""
	}

	// OpenAI implementation commented out — using Claude instead:
	// resp, err := chatCompletionWithFallback(context.Background(), "fallback-lab-html", []openai.ChatCompletionMessageParamUnion{
	// 	openai.UserMessage(prompt),
	// })
	// if err != nil {
	// 	log.Printf("[REPORT] fallback lab OpenAI call failed: %v", err)
	// 	return ""
	// }
	// if len(resp.Choices) == 0 {
	// 	log.Printf("[REPORT] fallback lab OpenAI returned no choices")
	// 	return ""
	// }
	// raw := strings.TrimSpace(resp.Choices[0].Message.Content)

	raw = stripCodeFence(raw, "html")

	if !strings.Contains(strings.ToLower(raw), "<table") {
		log.Printf("[REPORT] fallback lab AI returned no tables")
		return ""
	}
	log.Printf("[REPORT] fallback lab AI returned HTML with %d chars", len(raw))
	return raw
}

func fallbackLabTablesHTMLFromAIFiles(pdfPaths []string) string {
	if len(pdfPaths) == 0 {
		return ""
	}

	prompt := `You are a geotechnical laboratory data extraction assistant.

You will be given one or more geotechnical laboratory report PDFs as attached documents. Your job is to extract all lab test results and return them as complete HTML tables.

IMPORTANT: Return ONLY valid HTML. No explanation, no markdown, no code fences. Just raw HTML starting with <!DOCTYPE html>.

You must generate up to THREE separate tables depending on what data exists in the attached documents. Only render a table if that data type actually exists.

=== TABLE 1: GEOTECHNICAL (SOIL) ===
Only render this table if any soil test data exists (LL, PL, PI, PSD, fractions, compaction, CBR).
Title paragraph text: Table – Summary of laboratory test results – geotechnical

The table must have a two-row grouped header exactly like this:

Row 1 headers (with rowspan/colspan):
- "Test ID" rowspan=2
- "Sample depth (m)" rowspan=2
- "Soil classification (AS 1726)" rowspan=2
- "Geological unit" rowspan=2
- "Particle size distribution" colspan=5  (group header)
- "Atterberg's Limits" colspan=4          (group header)
- "Physical properties" colspan=6         (group header)

Row 2 sub-headers under each group:
- Under Particle size distribution: % Clay | % Silt | % Sand | % Gravel | % Fines
- Under Atterberg's Limits: LL | PL | PI | LS
- Under Physical properties: Organic Content % | SMDD (t/m³) | MMDD (t/m³) | Moisture Content % | OMC % | CBR %

Data mapping:
- Test ID → test_id field
- Sample depth → sample_depth field
- Soil classification → material_txt field (the soil description like "sandy CLAY", "GRAVEL")
- Geological unit → geological_unit field
- % Clay → clay field
- % Silt → silt field
- % Sand → sand field
- % Gravel → gravel field
- % Fines → fines field
- LL → ll field
- PL → pl field
- PI → pi field (if non-plastic show "NP")
- LS → ls field
- Organic Content % → organic_content field
- SMDD → smdd field
- MMDD → mmdd field
- Moisture Content % → moisture_content field
- OMC % → omc field
- CBR % → cbr field

=== TABLE 2: ROCK ===
Only render this table if any rock test data exists (is50_axial, is50_diam, ucs, caco3).
Title paragraph text: Table – Summary of laboratory test results – rock

Single-row header with these columns:
Test ID | Sample depth (m) | Rock unit | Axial Is50 (MPa) | Diametral Is50 (MPa) | UCS (MPa) | Strength from UCS (AS 1726) | Strength from Is50 (AS 1726) | CaCO₃ %

Data mapping:
- Test ID → test_id
- Sample depth → sample_depth
- Rock unit → geological_unit
- Axial Is50 → is50_axial
- Diametral Is50 → is50_diam
- UCS → ucs
- Strength from UCS → derive from UCS value using AS 1726: <0.25 MPa=Extremely Low, 0.25-1=Very Low, 1-5=Low, 5-25=Medium, 25-50=High, 50-100=Very High, >100=Extremely High
- Strength from Is50 → derive from Is50 value using same AS 1726 scale applied to Is50*24 as approximate UCS
- CaCO₃ % → caco3

=== TABLE 3: CHEMISTRY / DURABILITY ===
Only render this table if any chemistry data exists (ph, chloride, sulfate).
Title paragraph text: Table – Summary of laboratory test results – chemistry / durability

Single-row header with these columns:
Test ID | Sample depth (m) | pH | Chloride (mg/kg) | Sulfate (mg/kg)

Data mapping:
- Test ID → test_id
- Sample depth → sample_depth
- pH → ph
- Chloride → chloride
- Sulfate → sulfate

=== EXTRACTION RULES ===

1. SAMPLE IDENTIFICATION
   - test_id is the field sample ID like BH-01, TP-03, Bore 1, S-04
   - sample_depth is the depth interval like 1.5-3.0 or 2.00-3.50
   - If a sample has both geotechnical and chemistry data, it appears as a row in BOTH Table 1 and Table 3

2. PSD FRACTIONS
   - gravel, sand, fines, clay, silt are percentages
   - Only populate if the report explicitly states these percentages
   - Do not calculate from raw sieve data yourself

3. ATTERBERG LIMITS
   - If PI is reported as NP (non-plastic), show "NP" in the PI cell
   - Leave cells empty if the value was not reported

4. ROCK STRENGTH
   - is50_axial and is50_diam are in MPa
   - If Is50 values appear greater than 10, divide by 10 (converting from kN to MPa)
   - ucs is in MPa

5. CHEMISTRY
   - If a value is preceded by < (less than detection limit), show it as-is e.g. <5

6. EMPTY CELLS
   - Leave the cell empty if a value was not reported for that sample
   - Never guess or estimate values

7. HTML STYLE
   Use exactly this style block in the <head>:
   <style>
   body{font-family:Arial,sans-serif;font-size:13px;margin:20px;color:#222}
   p{margin-top:32px;margin-bottom:6px;font-size:14px;font-style:italic}
   table{border-collapse:collapse;width:100%;margin-bottom:36px;font-size:12px}
   th,td{border:1px solid #999;padding:5px 8px;text-align:center;white-space:nowrap}
   th{background:#1a1a1a;color:#fff;font-weight:bold;vertical-align:middle}
   th.grp{background:#3a3a3a}
   th.sub{background:#1a1a1a;font-weight:normal}
   td.l{text-align:left}
   tr:nth-child(even) td{background:#f5f5f5}
   </style>

   Apply class="grp" to group header cells (Particle size distribution, Atterberg's Limits, Physical properties).
   Apply class="sub" to sub-header cells under groups (% Clay, % Silt, LL, PL, etc).
   Apply class="l" to left-aligned text cells (Test ID, Sample depth, Soil classification, Geological unit).

Please extract the necessary information from the attached PDF documents.`

	raw, err := config.ClaudeDocumentCompletion(prompt, pdfPaths)
	if err != nil {
		log.Printf("[REPORT] fallback lab document Claude call failed: %v", err)
		return ""
	}

	// OpenAI Responses implementation commented out — using Claude instead:
	// raw, err := openAIDocumentCompletion(prompt, pdfPaths)
	// if err != nil {
	// 	log.Printf("[REPORT] fallback lab document OpenAI call failed: %v", err)
	// 	return ""
	// }

	raw = stripCodeFence(raw, "html")

	if !strings.Contains(strings.ToLower(raw), "<table") {
		log.Printf("[REPORT] fallback lab AI returned no tables")
		return ""
	}
	log.Printf("[REPORT] fallback lab AI returned HTML with %d chars", len(raw))
	return raw
}

/*
// OpenAI PDF upload helper commented out — using ClaudeDocumentCompletion instead:
func openAIDocumentCompletion(prompt string, pdfPaths []string) (string, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
	defer cancel()

	client := config.NewChatGPTClient()
	var contentList responses.ResponseInputMessageContentListParam
	var uploadedIDs []string

	defer func() {
		for _, id := range uploadedIDs {
			_, _ = client.Files.Delete(context.Background(), id)
		}
	}()

	for _, path := range pdfPaths {
		f, err := os.Open(path)
		if err != nil {
			return "", fmt.Errorf("open pdf file %s: %w", path, err)
		}
		up, err := client.Files.New(ctx, openai.FileNewParams{
			File:    openai.File(f, filepath.Base(path), "application/pdf"),
			Purpose: openai.FilePurposeAssistants,
		})
		_ = f.Close()
		if err != nil {
			return "", fmt.Errorf("upload pdf file %s to openai: %w", path, err)
		}
		uploadedIDs = append(uploadedIDs, up.ID)
		contentList = append(contentList, responses.ResponseInputContentUnionParam{
			OfInputFile: &responses.ResponseInputFileParam{
				FileID: openai.String(up.ID),
				Type:   "input_file",
			},
		})
	}

	contentList = append(contentList, responses.ResponseInputContentUnionParam{
		OfInputText: &responses.ResponseInputTextParam{
			Text: prompt,
			Type: "input_text",
		},
	})

	input := responses.ResponseNewParamsInputUnion{
		OfInputItemList: responses.ResponseInputParam{
			responses.ResponseInputItemParamOfMessage(contentList, "user"),
		},
	}

	var lastErr error
	for i, model := range reportChatModelCandidates() {
		resp, err := client.Responses.New(ctx, responses.ResponseNewParams{
			Model: string(model),
			Input: input,
		})
		if err == nil {
			if i > 0 {
				log.Printf("[fallback-lab-doc] fell back to OpenAI model=%s", model)
			}
			return strings.TrimSpace(resp.OutputText()), nil
		}

		lastErr = err
		if !isModelNotFoundError(err) {
			return "", fmt.Errorf("openai document request failed: %w", err)
		}
		log.Printf("[fallback-lab-doc] OpenAI model unavailable model=%s: %v", model, err)
	}

	return "", lastErr
}
*/

func renderLabTablesHTML(records []*LabRecord) string {
	if len(records) == 0 {
		return ""
	}

	projOrder := []string{}
	byProject := map[string][]*LabRecord{}
	for _, r := range records {
		p := normProject(r.Project)
		if _, ok := byProject[p]; !ok {
			projOrder = append(projOrder, p)
		}
		byProject[p] = append(byProject[p], r)
	}

	safeName := func(s string) string {
		return strings.Map(func(r rune) rune {
			if unicode.IsPrint(r) {
				return r
			}
			return -1
		}, s)
	}

	var buf bytes.Buffer
	buf.WriteString(`<!DOCTYPE html>
<html><head><meta charset="UTF-8">
<title>Lab Results Summary</title>`)
	buf.WriteString(labHTMLStyle)
	buf.WriteString("</head><body>\n\n")

	for _, proj := range projOrder {
		recs := byProject[proj]
		var soil, rock, chem []*LabRecord
		for _, r := range recs {
			switch r.Material {
			case "chemistry":
				chem = append(chem, r)
			case "rock":
				rock = append(rock, r)
			default:
				soil = append(soil, r)
			}
		}
		pn := safeName(proj)
		if len(soil) > 0 {
			writeSoilTable(&buf, soil, "Table – Summary of laboratory test results – geotechnical ["+pn+"]")
		}
		if len(rock) > 0 {
			writeRockTable(&buf, rock, "Table – Summary of laboratory test results – rock ["+pn+"]")
		}
		if len(chem) > 0 {
			writeChemTable(&buf, chem, "Table – Summary of laboratory test results – chemistry / durability ["+pn+"]")
		}
	}

	buf.WriteString("</body></html>")
	return buf.String()
}

func generateAllSectionsFromAI(projectContext string, topicListJSON string, writingStyleProfile string, completedOrders map[int]bool, saveSection func(sectionResult) error) ([]sectionResult, error) {
	var topics []sectionPromptTopic
	if err := json.Unmarshal([]byte(topicListJSON), &topics); err != nil {
		return nil, fmt.Errorf("failed to parse report topics: %w", err)
	}
	if len(topics) == 0 {
		return nil, fmt.Errorf("no report topics to generate")
	}

	sections := make([]sectionResult, 0, len(topics))
	for i, topic := range topics {
		if completedOrders[topic.Order] {
			log.Printf("[REPORT] skipping completed section %d/%d title=%q", i+1, len(topics), topic.Title)
			continue
		}
		log.Printf("[REPORT] generating section %d/%d title=%q", i+1, len(topics), topic.Title)

		var section sectionResult
		var err error
		if len(topic.SubTopics) > 5 {
			log.Printf("[REPORT] splitting large section %q across subtopic calls (%d subtopics)", topic.Title, len(topic.SubTopics))
			section, err = generateTopicWithSubtopicChunks(projectContext, topic, writingStyleProfile)
		} else {
			section, err = requestReportTopicFromAI(projectContext, topic, writingStyleProfile)
			if err != nil && strings.Contains(strings.ToLower(err.Error()), "max_tokens") && len(topic.SubTopics) > 0 {
				log.Printf("[REPORT] section %q exceeded max_tokens; retrying in subtopic calls", topic.Title)
				section, err = generateTopicWithSubtopicChunks(projectContext, topic, writingStyleProfile)
			}
		}
		if err != nil {
			return nil, fmt.Errorf("claude report section %d/%d (%q) failed: %w", i+1, len(topics), topic.Title, err)
		}
		if strings.TrimSpace(section.ContentHTML) == "" {
			return nil, fmt.Errorf("AI returned empty content for section %q", topic.Title)
		}
		if len(section.SubSections) != len(topic.SubTopics) {
			return nil, fmt.Errorf("AI returned %d subsections for section %q; expected %d", len(section.SubSections), topic.Title, len(topic.SubTopics))
		}
		section.Title = topic.Title
		section.Order = topic.Order
		for j := range section.SubSections {
			if strings.TrimSpace(section.SubSections[j].ContentHTML) == "" {
				return nil, fmt.Errorf("AI returned empty content for subsection %q in section %q", topic.SubTopics[j].Title, topic.Title)
			}
			section.SubSections[j].Title = topic.SubTopics[j].Title
			section.SubSections[j].Order = topic.SubTopics[j].Order
		}
		sections = append(sections, section)
		if saveSection != nil {
			if err := saveSection(section); err != nil {
				return nil, fmt.Errorf("save report section %q: %w", topic.Title, err)
			}
		}
	}
	return sections, nil
}

func requestReportTopicFromAI(projectContext string, topic sectionPromptTopic, writingStyleProfile string) (sectionResult, error) {
	topicJSON, err := json.Marshal([]sectionPromptTopic{topic})
	if err != nil {
		return sectionResult{}, fmt.Errorf("marshal report topic %q: %w", topic.Title, err)
	}
	prompt := prompts.GenerateAllSectionsPrompt(projectContext, string(topicJSON), writingStyleProfile)
	raw, err := config.ClaudeTextCompletionStreaming(prompt)
	if err != nil {
		return sectionResult{}, err
	}
	generated, err := parseGeneratedSections(stripCodeFence(raw, "json"))
	if err != nil {
		return sectionResult{}, fmt.Errorf("parse response: %w", err)
	}
	if len(generated) != 1 {
		return sectionResult{}, fmt.Errorf("AI returned %d sections for requested topic %q; expected exactly one", len(generated), topic.Title)
	}
	return generated[0], nil
}

// generateTopicWithSubtopicChunks avoids the provider's output-token ceiling
// for large sections. It asks for at most two subsections at a time, and retries
// a failed chunk one subsection at a time before returning an error.
func generateTopicWithSubtopicChunks(projectContext string, topic sectionPromptTopic, writingStyleProfile string) (sectionResult, error) {
	if len(topic.SubTopics) == 0 {
		return sectionResult{}, fmt.Errorf("section %q has no subsections to split", topic.Title)
	}
	merged := sectionResult{Title: topic.Title, Order: topic.Order}
	for start := 0; start < len(topic.SubTopics); start += 2 {
		end := start + 2
		if end > len(topic.SubTopics) {
			end = len(topic.SubTopics)
		}
		chunkTopic := topic
		chunkTopic.SubTopics = topic.SubTopics[start:end]
		chunk, err := requestReportTopicFromAI(projectContext, chunkTopic, writingStyleProfile)
		if err != nil || len(chunk.SubSections) != len(chunkTopic.SubTopics) {
			if len(chunkTopic.SubTopics) == 1 {
				if err != nil {
					return sectionResult{}, fmt.Errorf("subtopic %q failed: %w", chunkTopic.SubTopics[0].Title, err)
				}
				return sectionResult{}, fmt.Errorf("AI returned %d subsections for %q; expected 1", len(chunk.SubSections), chunkTopic.SubTopics[0].Title)
			}
			chunk, err = generateTopicOneSubtopicAtATime(projectContext, chunkTopic, writingStyleProfile)
			if err != nil {
				return sectionResult{}, err
			}
		}
		if start == 0 {
			merged.ContentHTML = chunk.ContentHTML
		}
		merged.SubSections = append(merged.SubSections, chunk.SubSections...)
	}
	return merged, nil
}

func generateTopicOneSubtopicAtATime(projectContext string, topic sectionPromptTopic, writingStyleProfile string) (sectionResult, error) {
	merged := sectionResult{Title: topic.Title, Order: topic.Order}
	for _, subtopic := range topic.SubTopics {
		oneTopic := topic
		oneTopic.SubTopics = []sectionPromptSubTopic{subtopic}
		section, err := requestReportTopicFromAI(projectContext, oneTopic, writingStyleProfile)
		if err != nil {
			return sectionResult{}, fmt.Errorf("subtopic %q failed: %w", subtopic.Title, err)
		}
		if len(section.SubSections) != 1 {
			return sectionResult{}, fmt.Errorf("AI returned %d subsections for %q; expected 1", len(section.SubSections), subtopic.Title)
		}
		if len(merged.SubSections) == 0 {
			merged.ContentHTML = section.ContentHTML
		}
		merged.SubSections = append(merged.SubSections, section.SubSections[0])
	}
	return merged, nil
}

func parseGeneratedSections(raw string) ([]sectionResult, error) {
	var sections []sectionResult
	if err := json.Unmarshal([]byte(raw), &sections); err == nil {
		return sections, nil
	}

	var wrapped struct {
		Sections []sectionResult `json:"sections"`
		Section  *sectionResult  `json:"section"`
	}
	if err := json.Unmarshal([]byte(raw), &wrapped); err == nil {
		if len(wrapped.Sections) > 0 {
			return wrapped.Sections, nil
		}
		if wrapped.Section != nil {
			return []sectionResult{*wrapped.Section}, nil
		}
	}

	var single sectionResult
	if err := json.Unmarshal([]byte(raw), &single); err == nil && strings.TrimSpace(single.Title) != "" {
		return []sectionResult{single}, nil
	}
	return nil, fmt.Errorf("response was not a JSON array or a single section object")
}

func ensureSiteImagesPlaceholder(sections []sectionResult) {
	const placeholder = "<site_images></site_images>"
	for i := range sections {
		sections[i].ContentHTML = strings.ReplaceAll(sections[i].ContentHTML, placeholder, "")
		for j := range sections[i].SubSections {
			sections[i].SubSections[j].ContentHTML = strings.ReplaceAll(sections[i].SubSections[j].ContentHTML, placeholder, "")
		}
	}
	for i := range sections {
		if strings.Contains(strings.ToLower(sections[i].Title), "site description") {
			sections[i].ContentHTML = strings.TrimSpace(sections[i].ContentHTML) + placeholder
			return
		}
		for j := range sections[i].SubSections {
			if strings.Contains(strings.ToLower(sections[i].SubSections[j].Title), "site description") {
				sections[i].SubSections[j].ContentHTML = strings.TrimSpace(sections[i].SubSections[j].ContentHTML) + placeholder
				return
			}
		}
	}
}

func extractTablesFromText(text string) []string {
	lines := strings.Split(text, "\n")

	// Regex patterns
	pipeRow := regexp.MustCompile(`^\s*\|.+\|`)           // | col1 | col2 |
	multiColRow := regexp.MustCompile(`\S+\s{2,}\S+`)     // col1   col2 (2+ spaces between)
	separatorRow := regexp.MustCompile(`^[\s\-\+\|=]+$`)  // --- or === or +---+
	headerDivider := regexp.MustCompile(`^[-=\s|+]{3,}$`) // divider lines

	type tableBlock struct {
		rows []string
	}

	var tables []tableBlock
	var currentBlock []string
	inBlock := false

	for _, line := range lines {
		trimmed := strings.TrimSpace(line)
		if trimmed == "" {
			if inBlock && len(currentBlock) >= 2 {
				tables = append(tables, tableBlock{rows: currentBlock})
			}
			currentBlock = nil
			inBlock = false
			continue
		}

		isTableLine := pipeRow.MatchString(line) ||
			(multiColRow.MatchString(line) && !separatorRow.MatchString(trimmed)) ||
			headerDivider.MatchString(trimmed)

		if isTableLine {
			currentBlock = append(currentBlock, trimmed)
			inBlock = true
		} else {
			if inBlock && len(currentBlock) >= 2 {
				tables = append(tables, tableBlock{rows: currentBlock})
			}
			currentBlock = nil
			inBlock = false
		}
	}

	// flush last block
	if inBlock && len(currentBlock) >= 2 {
		tables = append(tables, tableBlock{rows: currentBlock})
	}

	// Convert blocks to readable strings
	var result []string
	for _, tb := range tables {
		// Skip blocks that are just separator lines with no real data
		dataRows := 0
		for _, r := range tb.rows {
			if !regexp.MustCompile(`^[-=\s|+]+$`).MatchString(r) {
				dataRows++
			}
		}
		if dataRows < 2 {
			continue
		}
		result = append(result, strings.Join(tb.rows, "\n"))
	}

	return result
}

func buildProjectContext(p *model.Project, labTablesHTML string, supportingTexts ...string) string {
	var sb strings.Builder
	sb.WriteString("=== PROJECT DETAILS ===\n")
	sb.WriteString(fmt.Sprintf("Client: %s\n", p.ClientName))
	sb.WriteString(fmt.Sprintf("Project Address: %s\n", p.ProjectAddress))
	sb.WriteString(fmt.Sprintf("Proposed Development: %s\n", p.ProposedDevelopment))
	sb.WriteString(fmt.Sprintf("Observation Narrative: %s\n", p.ObservationNarrative))
	sb.WriteString(fmt.Sprintf("Compliance Status: %v\n", p.ComplianceStatus))
	if p.DeviationReason != "" {
		sb.WriteString(fmt.Sprintf("Deviation Reason: %s\n", p.DeviationReason))
	}
	sb.WriteString(fmt.Sprintf("Methodology: %s\n", p.Methodology))
	if p.SiteDescription != "" {
		sb.WriteString(fmt.Sprintf("\n=== SITE DESCRIPTION (USE Exact One — DO NOT REWRITE) ===\n%s\n=== END SITE DESCRIPTION ===\n", p.SiteDescription))
	} else {
		sb.WriteString("Site Description: Not provided\n")
	}
	if p.LeadAuthor != "" {
		sb.WriteString(fmt.Sprintf("Lead Author: %s\n", p.LeadAuthor))
	}
	if p.TechnicalReviewer != "" {
		sb.WriteString(fmt.Sprintf("Technical Reviewer: %s\n", p.TechnicalReviewer))
	}
	if p.ProposalFileSummary != "" {
		sb.WriteString(fmt.Sprintf("\n=== PROPOSAL DOCUMENT SUMMARY ===\n%s\n", p.ProposalFileSummary))
	}
	if len(supportingTexts) > 0 {
		for i, text := range supportingTexts {
			if strings.TrimSpace(text) != "" {
				sb.WriteString(fmt.Sprintf("\n=== SUPPORTING DOCUMENT %d ===\n%s\n", i+1, text))
			}
		}
	} else if p.SupportingFileSummary != "" {
		sb.WriteString(fmt.Sprintf("\n=== SUPPORTING DOCUMENT SUMMARY ===\n%s\n", p.SupportingFileSummary))
	}
	// Apply the narrative/source-text budget before appending structured tables,
	// so truncation cannot silently remove rows or leave half an HTML table.
	boundedContext := trimTextForAI(sb.String(), maxProjectContextChars)
	sb.Reset()
	sb.WriteString(boundedContext)
	if labTablesHTML != "" {
		sb.WriteString("\n=== PRE-EXTRACTED LABORATORY RESULT TABLES (AUTHORITATIVE — EMBED VERBATIM) ===\n")
		sb.WriteString("CRITICAL: These HTML tables are final authoritative lab data. You MUST embed them verbatim into the laboratory testing section content_html. Do NOT recreate, summarise, restyle, or omit them.\n")
		sb.WriteString(labTablesHTML)
		sb.WriteString("\n=== END PRE-EXTRACTED LABORATORY RESULT TABLES ===\n")
	}
	return sb.String()
}

func (s *reportService) UpdateProject(ctx context.Context, ownerID uint, projectID uint, input dto.UpdateProjectInput) (*model.Project, error) {
	project, err := s.repo.GetProjectByID(ctx, projectID)
	if err != nil {
		return nil, fmt.Errorf("project not found")
	}
	if project.OwnerID != ownerID {
		return nil, fmt.Errorf("forbidden")
	}

	updates := map[string]any{}

	if input.ClientName != nil {
		updates["client_name"] = *input.ClientName
	}
	if input.ProjectAddress != nil {
		updates["project_address"] = *input.ProjectAddress
	}
	if input.ProposedDevelopment != nil {
		updates["proposed_development"] = *input.ProposedDevelopment
	}
	if input.ObservationNarrative != nil {
		updates["observation_narrative"] = *input.ObservationNarrative
	}
	if input.ComplianceStatus != nil {
		updates["compliance_status"] = *input.ComplianceStatus
	}
	if input.DeviationReason != nil {
		updates["deviation_reason"] = *input.DeviationReason
	}
	/*
			if input.NumberOfBoreholes != nil {
		   		updates["number_of_boreholes"] = *input.NumberOfBoreholes
		   	}
		   	if input.TargetedFromDepth != nil {
		   		updates["targeted_from_depth"] = *input.TargetedFromDepth
		   	}
		   	if input.TargetedToDepth != nil {
		   		updates["targeted_to_depth"] = *input.TargetedToDepth
		   	} */
	// if input.RigUsed != nil {
	// 	switch *input.RigUsed {
	// 	case model.RigTypeCPT3MultiRig, model.RigTypeSonicRig, model.RigTypeRotaryRig:
	// 		updates["rig_used"] = *input.RigUsed
	// 	default:
	// 		return nil, fmt.Errorf("invalid rig_used value: %s", *input.RigUsed)
	// 	}
	// }
	if input.Methodology != nil {
		updates["methodology"] = *input.Methodology
	}
	if input.SiteDescription != nil {
		updates["site_description"] = *input.SiteDescription
	}
	if input.ProposalTextContext != nil {
		updates["proposal_text_context"] = *input.ProposalTextContext
	}

	if input.TemplateFile != nil {
		newTemplatePath, err := saveFile(input.TemplateFile)
		if err != nil {
			return nil, fmt.Errorf("saving template file: %w", err)
		}
		updates["template_file_path"] = newTemplatePath
	}

	if input.SiteImage != nil {
		newSiteImagePath, err := saveFile(input.SiteImage)
		if err != nil {
			return nil, fmt.Errorf("saving site image: %w", err)
		}
		updates["site_image_path"] = newSiteImagePath
	}

	if input.SiteInspectionDate != nil {
		parsed, err := time.Parse("2006-01-02", *input.SiteInspectionDate)
		if err != nil {
			return nil, fmt.Errorf("invalid site_inspection_date format, use YYYY-MM-DD: %w", err)
		}
		updates["site_inspection_date"] = parsed
	}

	if input.SiteImageInfo != nil {
		updates["site_image_info"] = *input.SiteImageInfo
	}

	if len(updates) == 0 {
		return nil, fmt.Errorf("no fields to update")
	}

	if err := s.repo.UpdateProjectFields(ctx, projectID, updates); err != nil {
		return nil, fmt.Errorf("updating project: %w", err)
	}

	project, err = s.repo.GetProjectByID(ctx, projectID)
	if err != nil {
		return nil, fmt.Errorf("fetching updated project: %w", err)
	}

	if project.SiteImagePath != "" && project.SiteDescription == "" {

		var siteInspectionDateStr string
		if project.SiteInspectionDate != nil {
			siteInspectionDateStr = project.SiteInspectionDate.Format("2006-01-02")
		}
		newContext := fmt.Sprintf(`
        Proposed Development: %s
        Methodology: %s
		Address: %s
		Street: %s
		Longitude %f, 
		Latitude %f,
		Site Inspection Date: %s,
		Site Image Addition Info from User: %s
    `,
			project.ProposedDevelopment,
			project.Methodology,
			project.ProjectAddress,
			project.StreetName,
			project.Longitude,
			project.Latitude,
			siteInspectionDateStr,
			project.SiteImageInfo,
		)

		siteDescription, err := generateSiteDescriptionFromAI(project.SiteImagePath, newContext)
		if err != nil {
			return nil, fmt.Errorf("generating site description: %w", err)
		}
		// siteDescription += "<site_images></site_images>"
		if err := s.repo.UpdateProjectFields(ctx, projectID, map[string]interface{}{
			"site_description": siteDescription,
		}); err != nil {
			return nil, fmt.Errorf("saving site description: %w", err)
		}
	}

	if project.ProposedDevelopment != "" {
		existingRequirements, err := s.repo.GetAssessmentRequirementsByProjectID(ctx, projectID)
		if err != nil {
			log.Printf("[UPDATE] failed to check existing requirements project=%d: %v", projectID, err)
			existingRequirements = []model.AssessmentRequirement{}
		}

		if len(existingRequirements) == 0 {
			func() {
				fmt.Printf("[UPDATE] generating assessment requirements for project=%d\n", projectID)
				newText := fmt.Sprintf(`
					Proposed Development: %s
					Observation Narrative: %s
					Deviation Reason: %s
					Methodology: %s
				`,
					project.ProposedDevelopment,
					project.ObservationNarrative,
					project.DeviationReason,
					project.Methodology,
				)
				items, err := extractAssessmentRequirementsFromAI(newText)
				if err != nil {
					log.Printf("[UPDATE] assessment AI failed project=%d: %v", projectID, err)
					return
				}

				var records []model.AssessmentRequirement
				for _, item := range items {
					records = append(records, model.AssessmentRequirement{
						ProjectID:   projectID,
						Title:       item.Title,
						Description: item.Description,
					})
				}

				if err := s.repo.BulkCreateAssessmentRequirements(ctx, records); err != nil {
					log.Printf("[UPDATE] save requirements failed project=%d: %v", projectID, err)
					return
				}
				fmt.Printf("[UPDATE] saved %d requirements for project=%d\n", len(records), projectID)
			}()
		}
	}

	return project, nil
}

func (s *reportService) GetProjectByFilePath(ctx context.Context, path string) (*model.Project, error) {
	return s.repo.GetProjectByFilePath(ctx, path)
}

// extractTOCContext finds "table of contents" (case-insensitive) in text
// and returns up to wordLimit words following it, cleaned of dot separators.
func extractTOCContext(text string, wordLimit int) string {
	lowerText := strings.ToLower(text)

	markers := []string{"table of contents", "table of content", "contents"}
	idx := -1
	matchedMarker := ""

	for _, marker := range markers {
		i := strings.Index(lowerText, marker)
		if i != -1 {
			idx = i
			matchedMarker = marker
			break
		}
	}

	if idx == -1 {
		fmt.Println("Warning: no table of contents found in template")
		return ""
	}

	// Slice from after the matched marker
	start := idx + len(matchedMarker)
	remaining := strings.TrimSpace(text[start:])

	// Clean up dot sequences like ".....", ". . . .", and trailing page numbers
	// e.g. "INTRODUCTION .............. 4" -> "INTRODUCTION"
	dotPattern := regexp.MustCompile(`\.{2,}|\s*\d+\s*$`)

	var cleanedLines []string
	for _, line := range strings.Split(remaining, "\n") {
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		// Remove dot leaders and the page number at the end of each line
		line = dotPattern.ReplaceAllString(line, "")
		line = strings.TrimSpace(line)
		if line != "" {
			cleanedLines = append(cleanedLines, line)
		}
	}

	cleaned := strings.Join(cleanedLines, " ")

	// Take up to wordLimit words
	words := strings.Fields(cleaned)
	if len(words) > wordLimit {
		words = words[:wordLimit]
	}

	if len(words) == 0 {
		fmt.Println("Warning: TOC heading found but no content followed it")
		return ""
	}

	return strings.Join(words, " ")
}

func generateSiteDescriptionFromAI(imagePath string, additionalContext string) (string, error) {
	prompt := prompts.GenerateSiteDescriptionPrompt(additionalContext)
	mimeType := detectImageMimeType(imagePath)

	// OpenAI vision implementation commented out — using Claude instead:
	// client := config.NewChatGPTClient()
	// imageData, err := os.ReadFile(imagePath)
	// if err != nil {
	// 	return "", fmt.Errorf("failed to read site image: %w", err)
	// }
	// base64Image := base64.StdEncoding.EncodeToString(imageData)
	// dataURL := fmt.Sprintf("data:%s;base64,%s", mimeType, base64Image)
	// resp, err := client.Chat.Completions.New(context.Background(), openai.ChatCompletionNewParams{
	// 	Model: openai.ChatModelGPT4o,
	// 	Messages: []openai.ChatCompletionMessageParamUnion{
	// 		{
	// 			OfUser: &openai.ChatCompletionUserMessageParam{
	// 				Content: openai.ChatCompletionUserMessageParamContentUnion{
	// 					OfArrayOfContentParts: []openai.ChatCompletionContentPartUnionParam{
	// 						{
	// 							OfText: &openai.ChatCompletionContentPartTextParam{
	// 								Text: prompt,
	// 							},
	// 						},
	// 						{
	// 							OfImageURL: &openai.ChatCompletionContentPartImageParam{
	// 								ImageURL: openai.ChatCompletionContentPartImageImageURLParam{
	// 									URL: dataURL,
	// 								},
	// 							},
	// 						},
	// 					},
	// 				},
	// 			},
	// 		},
	// 	},
	// })
	// if err != nil {
	// 	return "", fmt.Errorf("openai call failed: %w", err)
	// }
	// siteDescription := strings.TrimSpace(resp.Choices[0].Message.Content)
	// return siteDescription, nil

	siteDescription, err := config.ClaudeImageCompletion(prompt, imagePath, mimeType)
	if err != nil {
		return "", fmt.Errorf("claude site description call failed: %w", err)
	}
	return strings.TrimSpace(siteDescription), nil
}

func detectImageMimeType(filePath string) string {
	ext := strings.ToLower(filepath.Ext(filePath))
	switch ext {
	case ".jpg", ".jpeg":
		return "image/jpeg"
	case ".png":
		return "image/png"
	case ".gif":
		return "image/gif"
	case ".webp":
		return "image/webp"
	default:
		return "image/jpeg"
	}
}

func (s *reportService) GenerateWritingStyleProfileFromFiles(
	ctx context.Context,
	userID uint,
	filePaths []string,
) error {
	var combinedText strings.Builder

	for _, filePath := range filePaths {
		text, err := extractText(filePath)
		if err != nil {
			return fmt.Errorf("extracting text from %s: %w", filePath, err)
		}

		if strings.TrimSpace(text) == "" {
			continue
		}

		combinedText.WriteString(text)
		combinedText.WriteString("\n\n")
	}

	if combinedText.Len() == 0 {
		return fmt.Errorf("unable to extract text from uploaded files")
	}

	extractedText := combinedText.String()
	if len(extractedText) > 50000 {
		extractedText = extractedText[:50000]
	}

	profile, err := generateWritingStyleProfileText(extractedText)
	if err != nil {
		return err
	}

	return s.userRepo.UpdateWritingStyleProfile(ctx, userID, profile)
}

func (s *reportService) GenerateWritingStyleProfile(
	ctx context.Context,
	userID uint,
	text string,
) error {
	profile, err := generateWritingStyleProfileText(text)
	if err != nil {
		return err
	}

	return s.userRepo.UpdateWritingStyleProfile(ctx, userID, profile)
}

func generateWritingStyleProfileText(text string) (string, error) {

	prompt := fmt.Sprintf(`
You are a writing style compiler.

Your task is to analyze one or more reports and convert the writing style into STRICT generation instructions that another AI will later use when creating new reports.

IMPORTANT OBJECTIVE

The goal is NOT to summarize the reports.

The goal is NOT to describe the author's style.

The goal is to produce a reusable style profile that can be directly injected into a report-generation system prompt.

The generated instructions must reproduce:

* tone
* formality
* sentence construction
* formatting behavior
* report organization
* terminology choices
* recommendation patterns
* writing habits
* level of detail

IMPORTANT RULES

* Return ONLY valid JSON.
* Do not include markdown.
* Do not include explanations.
* Do not include observations about the author.
* Do not mention the source reports.
* Every value must be written as instructions for a future AI writer.
* Use imperative language:

  * "You must..."
  * "Always..."
  * "Never..."
  * "Ensure that..."
* Extract only patterns that clearly appear in the reports.
* Do not invent preferences that are not supported by the reports.
* If a characteristic cannot be determined, return an empty string or empty array.
* Focus on repeatable writing behavior rather than report content.

Return JSON in exactly this structure:

{
"tone": "",
"formality": "",
"sentence_style": "",
"paragraph_style": "",
"detail_level": "",
"evidence_style": "",
"voice": "",
"perspective": "",
"transition_style": "",
"report_structure": [],
"section_order": [],
"heading_style": "",
"table_usage": "",
"bullet_usage": "",
"numbering_style": "",
"preferred_terms": [],
"common_phrases": [],
"recommendation_style": "",
"writing_characteristics": []
}

FIELD RULES

1. tone

* Convert tone into strict writing instructions.
* Example:
  "You must write in a formal, objective, and technical tone. Never use emotional or promotional language."

2. formality

* Define the required professional level.
* Example:
  "You must maintain a highly formal professional reporting standard."

3. sentence_style

* Define sentence construction rules.
* Include:

  * sentence length
  * complexity
  * passive vs active voice
  * narrative vs factual style

4. paragraph_style

* Define paragraph structure.
* Include:

  * short vs long paragraphs
  * single-topic paragraphs
  * grouped findings
  * dense vs spaced formatting

5. detail_level

* Define how much explanation should be provided.
* Example:
  "You must provide detailed explanations for findings and avoid brief summaries."

6. evidence_style

* Define how evidence is presented.
* Include:

  * observations
  * measurements
  * data references
  * factual support requirements

7. voice

* Define writing voice.
* Example:
  "You must use an objective analytical voice."

8. perspective

* Define perspective.
* Example:
  "You must write in third person and avoid first-person references."

9. transition_style

* Define section and paragraph transition behavior.
* Example:
  "You must use formal transitions between major sections."

10. report_structure

* Generate mandatory report construction instructions.
* Each array item should be a separate instruction.

Example:

[
"You must begin with project information.",
"You must present methodology before findings.",
"You must conclude with a summary section."
]

11. section_order

* Extract the actual section ordering pattern.
* Return ordered section names when identifiable.

Example:

[
"Introduction",
"Methodology",
"Findings",
"Recommendations",
"Conclusion"
]

12. heading_style

* Define heading usage requirements.

13. table_usage

* Define when tables should be used.

14. bullet_usage

* Define when bullet points should be used.

15. numbering_style

* Define section numbering requirements.

16. preferred_terms

* Extract frequently preferred terminology.
* Return only terms that appear repeatedly.
* Do not include instructions.
* Example:

[
"Observation",
"Compliance Status",
"Sample Location"
]

17. common_phrases

* Extract reusable recurring phrases.
* Return phrases only.
* Do not rewrite them as instructions.

18. recommendation_style

* Define recommendation behavior.
* Include:

  * direct vs indirect recommendations
  * compliance language
  * action-oriented language
  * risk language

19. writing_characteristics

* Extract global writing rules.
* Each item must be an instruction.

Example:

[
"You must prioritize factual observations over narrative discussion.",
"You must present data before conclusions.",
"You must maintain consistent terminology throughout the report."
]

REPORTS:

%s
`, text)
	// OpenAI implementation commented out — using Claude instead:
	// resp, err := chatCompletionWithFallback(context.Background(), "writing-style", []openai.ChatCompletionMessageParamUnion{
	// 	openai.UserMessage(prompt),
	// })
	// if err != nil {
	// 	return "", fmt.Errorf("openai call failed: %w", err)
	// }
	// raw := strings.TrimSpace(resp.Choices[0].Message.Content)

	raw, err := config.ClaudeTextCompletion(prompt)
	if err != nil {
		return "", fmt.Errorf("claude writing-style call failed: %w", err)
	}
	raw = stripCodeFence(raw, "json")

	return raw, nil
}
