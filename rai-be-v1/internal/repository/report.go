// Package repository implements data access patterns across the platform.
// This layer isolates DB-specific logic from application services.
package repository

import (
	"context"
	"errors"
	"fmt"

	"github.com/Swetraj/golang-base/internal/domain/model"
	"gorm.io/gorm"
)

// reportRepo integrates GORM with PostgreSQL, servicing report/project data models.
type reportRepo struct {
	db *gorm.DB
}

// ReportRepository establishes the interface for report and project data interactions.
// Any logic invoking project creation, file tracking, report metadata mutation,
// or nested document assembly states (Topics, SubTopics, AssessmentRequirements) flows here.
type ReportRepository interface {
	CreateProject(ctx context.Context, project *model.Project) error
	BulkCreateTopics(ctx context.Context, topics []model.ReportTopic) error
	UpdateProposalSummary(ctx context.Context, projectID uint, summary string) error
	UpdateProjectFields(ctx context.Context, projectID uint, fields map[string]interface{}) error
	GetProjectByID(ctx context.Context, projectID uint) (*model.Project, error)
	CreateTopic(ctx context.Context, topic *model.ReportTopic) error
	BulkUpdateTopics(ctx context.Context, topics []model.ReportTopic) error
	GetProjectsByOwner(ctx context.Context, ownerID uint) ([]model.Project, error)
	GetAllProjects(ctx context.Context, filterUserID *uint) ([]model.Project, error)
	GetTopicsByProjectID(ctx context.Context, projectID uint) ([]model.ReportTopic, error)
	CreateSubTopic(ctx context.Context, subtopic *model.SubTopic) error
	DeleteSubTopic(ctx context.Context, subtopicID uint) error
	GetSubTopicByID(ctx context.Context, subtopicID uint) (*model.SubTopic, error)
	GetTopicByID(ctx context.Context, topicID uint) (*model.ReportTopic, error)
	UpdateSupportingFileSummary(ctx context.Context, projectID uint, summary string) error
	CreateReport(ctx context.Context, report *model.Report) error
	UpdateReportStatus(ctx context.Context, reportID uint, status model.ReportStatus) error
	ClaimReportGeneration(ctx context.Context, reportID uint) error
	GetReportByProjectID(ctx context.Context, projectID uint) (*model.Report, error)
	CreateReportSection(ctx context.Context, section *model.ReportSection) error
	CreateReportSectionWithSubSections(ctx context.Context, section *model.ReportSection, subSections []model.ReportSubSection) error
	CreateReportSubSection(ctx context.Context, sub *model.ReportSubSection) error
	GetSelectedTopicsWithSubTopics(ctx context.Context, projectID uint) ([]model.ReportTopic, error)
	BulkCreateSubTopics(ctx context.Context, subs []model.SubTopic) error
	BulkUpdateSubTopics(ctx context.Context, subs []model.SubTopic) error
	DeleteTopic(ctx context.Context, topicID uint) error
	GetTopicsByProjectIDAfterOrder(ctx context.Context, projectID uint, order int) ([]model.ReportTopic, error)
	GetSubTopicsByTopicIDAfterOrder(ctx context.Context, topicID uint, order int) ([]model.SubTopic, error)
	BulkCreateAssessmentRequirements(ctx context.Context, requirements []model.AssessmentRequirement) error
	GetAssessmentRequirementsByProjectID(ctx context.Context, projectID uint) ([]model.AssessmentRequirement, error)
	CreateAssessmentRequirement(ctx context.Context, requirement *model.AssessmentRequirement) error
	GetAssessmentRequirementByID(ctx context.Context, requirementID uint) (*model.AssessmentRequirement, error)
	UpdateAssessmentRequirementFields(ctx context.Context, requirementID uint, fields map[string]interface{}) error
	DeleteAssessmentRequirement(ctx context.Context, requirementID uint) error
	GetProjectByFilePath(ctx context.Context, path string) (*model.Project, error)
	CreateSupportingFile(ctx context.Context, file *model.SupportingFile) error
	BulkCreateSupportingFiles(ctx context.Context, files []model.SupportingFile) error
	GetSupportingFilesByProjectID(ctx context.Context, projectID uint) ([]model.SupportingFile, error)
	UpsertReportSettings(ctx context.Context, settings *model.ReportSettings) error
	GetReportSettingsByUserID(ctx context.Context, userID uint) (*model.ReportSettings, error)
	ReplaceAssessmentRequirements(ctx context.Context, projectID uint, requirements []model.AssessmentRequirement) error
	ReplaceSubTopics(ctx context.Context, topicID uint, subtopics []model.SubTopic) error
}

// NewReportRepository constructs a new ReportRepository instance via the provided db context.
func NewReportRepository(db *gorm.DB) ReportRepository {
	return &reportRepo{db: db}
}

func (r *reportRepo) ReplaceAssessmentRequirements(ctx context.Context, projectID uint, requirements []model.AssessmentRequirement) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Delete all existing requirements for this project
		if err := tx.Where("project_id = ?", projectID).
			Delete(&model.AssessmentRequirement{}).Error; err != nil {
			return fmt.Errorf("deleting existing requirements: %w", err)
		}

		// Skip insert if payload was empty
		if len(requirements) == 0 {
			return nil
		}

		// Bulk insert the new requirements
		if err := tx.Create(&requirements).Error; err != nil {
			return fmt.Errorf("bulk creating requirements: %w", err)
		}

		return nil
	})
}

func (r *reportRepo) ReplaceSubTopics(ctx context.Context, topicID uint, subtopics []model.SubTopic) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("topic_id = ?", topicID).Delete(&model.SubTopic{}).Error; err != nil {
			return fmt.Errorf("deleting existing subtopics: %w", err)
		}

		if len(subtopics) == 0 {
			return nil
		}

		if err := tx.Create(&subtopics).Error; err != nil {
			return fmt.Errorf("bulk creating subtopics: %w", err)
		}

		return nil
	})
}

func (r *reportRepo) UpsertReportSettings(ctx context.Context, settings *model.ReportSettings) error {
	var existing model.ReportSettings
	err := r.db.WithContext(ctx).Where("user_id = ?", settings.UserID).First(&existing).Error

	if err != nil {
		// No existing record — create fresh
		return r.db.WithContext(ctx).Create(settings).Error
	}

	// Preserve existing logo if no new one was uploaded
	if settings.LogoPath == "" {
		settings.LogoPath = existing.LogoPath
	}

	settings.ID = existing.ID
	settings.CreatedAt = existing.CreatedAt
	return r.db.WithContext(ctx).Model(&existing).Select("*").Updates(settings).Error
}

func (r *reportRepo) GetReportSettingsByUserID(ctx context.Context, userID uint) (*model.ReportSettings, error) {
	var settings model.ReportSettings
	if err := r.db.WithContext(ctx).Where("user_id = ?", userID).First(&settings).Error; err != nil {
		return nil, err
	}
	return &settings, nil
}

func (r *reportRepo) GetProjectByFilePath(ctx context.Context, path string) (*model.Project, error) {
	var project model.Project

	// Check proposal, template, and site image file paths directly on the project
	err := r.db.WithContext(ctx).Preload("SupportingFiles").Where(
		"proposal_file_path = ? OR template_file_path = ? OR site_image_path = ?",
		path, path, path,
	).First(&project).Error

	if err == nil {
		return &project, nil
	}

	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, err
	}

	var supportingFile model.SupportingFile
	err = r.db.WithContext(ctx).Where("file_path = ?", path).First(&supportingFile).Error
	if err != nil {
		return nil, err
	}

	var projectBySupportingFile model.Project
	err = r.db.WithContext(ctx).Preload("SupportingFiles").First(&projectBySupportingFile, supportingFile.ProjectID).Error
	if err != nil {
		return nil, err
	}

	return &projectBySupportingFile, nil
}

func (r *reportRepo) CreateSupportingFile(ctx context.Context, file *model.SupportingFile) error {
	return r.db.WithContext(ctx).Create(file).Error
}

func (r *reportRepo) BulkCreateSupportingFiles(ctx context.Context, files []model.SupportingFile) error {
	return r.db.WithContext(ctx).Create(&files).Error
}

func (r *reportRepo) GetSupportingFilesByProjectID(ctx context.Context, projectID uint) ([]model.SupportingFile, error) {
	var files []model.SupportingFile
	err := r.db.WithContext(ctx).Where("project_id = ?", projectID).Find(&files).Error
	return files, err
}

func (r *reportRepo) CreateAssessmentRequirement(ctx context.Context, requirement *model.AssessmentRequirement) error {
	return r.db.WithContext(ctx).Create(requirement).Error
}

func (r *reportRepo) GetAssessmentRequirementByID(ctx context.Context, requirementID uint) (*model.AssessmentRequirement, error) {
	var requirement model.AssessmentRequirement
	if err := r.db.WithContext(ctx).First(&requirement, requirementID).Error; err != nil {
		return nil, err
	}
	return &requirement, nil
}

func (r *reportRepo) UpdateAssessmentRequirementFields(ctx context.Context, requirementID uint, fields map[string]interface{}) error {
	return r.db.WithContext(ctx).Model(&model.AssessmentRequirement{}).
		Where("id = ?", requirementID).
		Updates(fields).Error
}

func (r *reportRepo) DeleteAssessmentRequirement(ctx context.Context, requirementID uint) error {
	return r.db.WithContext(ctx).Delete(&model.AssessmentRequirement{}, requirementID).Error
}

func (r *reportRepo) UpdateProjectFields(ctx context.Context, projectID uint, fields map[string]interface{}) error {
	if len(fields) == 0 {
		return nil
	}
	return r.db.WithContext(ctx).Model(&model.Project{}).
		Where("id = ?", projectID).
		Updates(fields).Error
}

func (r *reportRepo) BulkCreateAssessmentRequirements(ctx context.Context, requirements []model.AssessmentRequirement) error {
	if len(requirements) == 0 {
		return nil
	}
	return r.db.WithContext(ctx).Create(&requirements).Error
}

func (r *reportRepo) GetAssessmentRequirementsByProjectID(ctx context.Context, projectID uint) ([]model.AssessmentRequirement, error) {
	var requirements []model.AssessmentRequirement
	if err := r.db.WithContext(ctx).Where("project_id = ?", projectID).Find(&requirements).Error; err != nil {
		return nil, err
	}
	return requirements, nil
}

func (r *reportRepo) GetReportByProjectID(ctx context.Context, projectID uint) (*model.Report, error) {
	var report model.Report

	err := r.db.WithContext(ctx).
		Preload("Sections", func(db *gorm.DB) *gorm.DB {
			return db.Order(`"order" ASC`)
		}).
		Preload("Sections.SubSections", func(db *gorm.DB) *gorm.DB {
			return db.Order(`"order" ASC`)
		}).
		Where("project_id = ?", projectID).
		First(&report).Error

	if err != nil {
		return nil, err
	}

	return &report, nil
}

func (r *reportRepo) DeleteTopic(ctx context.Context, topicID uint) error {
	return r.db.WithContext(ctx).Delete(&model.ReportTopic{}, topicID).Error
}

func (r *reportRepo) GetTopicsByProjectIDAfterOrder(ctx context.Context, projectID uint, order int) ([]model.ReportTopic, error) {
	var topics []model.ReportTopic
	err := r.db.WithContext(ctx).Where("project_id = ? AND \"order\" > ?", projectID, order).
		Order(`"order" ASC`).
		Find(&topics).Error
	return topics, err
}

func (r *reportRepo) GetSubTopicsByTopicIDAfterOrder(ctx context.Context, topicID uint, order int) ([]model.SubTopic, error) {
	var subs []model.SubTopic
	err := r.db.WithContext(ctx).Where("topic_id = ? AND \"order\" > ?", topicID, order).
		Order(`"order" ASC`).
		Find(&subs).Error
	return subs, err
}

func (r *reportRepo) BulkCreateSubTopics(ctx context.Context, subs []model.SubTopic) error {
	if len(subs) == 0 {
		return nil
	}
	return r.db.WithContext(ctx).Create(&subs).Error
}

func (r *reportRepo) BulkUpdateSubTopics(ctx context.Context, subs []model.SubTopic) error {
	for _, s := range subs {
		err := r.db.WithContext(ctx).Model(&model.SubTopic{}).
			Where("id = ? AND topic_id = ?", s.ID, s.TopicID).
			Updates(map[string]interface{}{
				"title": s.Title,
				"order": s.Order,
			}).Error
		if err != nil {
			return err
		}
	}
	return nil
}

func (r *reportRepo) CreateReport(ctx context.Context, report *model.Report) error {
	return r.db.WithContext(ctx).Create(report).Error
}

func (r *reportRepo) UpdateReportStatus(ctx context.Context, reportID uint, status model.ReportStatus) error {
	return r.db.WithContext(ctx).Model(&model.Report{}).
		Where("id = ?", reportID).
		Update("status", status).Error
}

// ClaimReportGeneration prevents two retries from generating the same report.
func (r *reportRepo) ClaimReportGeneration(ctx context.Context, reportID uint) error {
	result := r.db.WithContext(ctx).Model(&model.Report{}).
		Where("id = ? AND status IN ?", reportID, []model.ReportStatus{model.ReportStatusPending, model.ReportStatusFailed}).
		Update("status", model.ReportStatusProcessing)
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected != 1 {
		return fmt.Errorf("report is already processing or completed")
	}
	return nil
}

func (r *reportRepo) CreateReportSection(ctx context.Context, section *model.ReportSection) error {
	return r.db.WithContext(ctx).Create(section).Error
}

func (r *reportRepo) CreateReportSectionWithSubSections(ctx context.Context, section *model.ReportSection, subSections []model.ReportSubSection) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(section).Error; err != nil {
			return err
		}
		for i := range subSections {
			subSections[i].SectionID = section.ID
		}
		if len(subSections) > 0 {
			if err := tx.Create(&subSections).Error; err != nil {
				return err
			}
		}
		section.SubSections = subSections
		return nil
	})
}

func (r *reportRepo) CreateReportSubSection(ctx context.Context, sub *model.ReportSubSection) error {
	return r.db.WithContext(ctx).Create(sub).Error
}

func (r *reportRepo) GetSelectedTopicsWithSubTopics(ctx context.Context, projectID uint) ([]model.ReportTopic, error) {
	var topics []model.ReportTopic
	err := r.db.WithContext(ctx).Where("project_id = ? AND is_selected = ?", projectID, true).
		Preload("SubTopics", func(db *gorm.DB) *gorm.DB {
			return db.Order(`"order" ASC`)
		}).
		Order(`"order" ASC`).
		Find(&topics).Error
	return topics, err
}

func (r *reportRepo) UpdateSupportingFileSummary(ctx context.Context, projectID uint, summary string) error {
	return r.db.WithContext(ctx).Model(&model.Project{}).
		Where("id = ?", projectID).
		Update("supporting_file_summary", summary).Error
}

func (r *reportRepo) GetTopicsByProjectID(ctx context.Context, projectID uint) ([]model.ReportTopic, error) {
	var topics []model.ReportTopic
	err := r.db.WithContext(ctx).Where("project_id = ?", projectID).
		Preload("SubTopics", func(db *gorm.DB) *gorm.DB {
			return db.Order(`"order" ASC`)
		}).
		Order(`"order" ASC`).
		Find(&topics).Error
	return topics, err
}

func (r *reportRepo) CreateSubTopic(ctx context.Context, subtopic *model.SubTopic) error {
	return r.db.WithContext(ctx).Create(subtopic).Error
}

func (r *reportRepo) DeleteSubTopic(ctx context.Context, subtopicID uint) error {
	return r.db.WithContext(ctx).Delete(&model.SubTopic{}, subtopicID).Error
}

func (r *reportRepo) GetSubTopicByID(ctx context.Context, subtopicID uint) (*model.SubTopic, error) {
	var subtopic model.SubTopic
	err := r.db.WithContext(ctx).First(&subtopic, subtopicID).Error
	if err != nil {
		return nil, err
	}
	return &subtopic, nil
}

func (r *reportRepo) GetTopicByID(ctx context.Context, topicID uint) (*model.ReportTopic, error) {
	var topic model.ReportTopic
	err := r.db.WithContext(ctx).First(&topic, topicID).Error
	if err != nil {
		return nil, err
	}
	return &topic, nil
}

func (r *reportRepo) CreateProject(ctx context.Context, project *model.Project) error {
	return r.db.WithContext(ctx).Create(project).Error
}

func (r *reportRepo) BulkCreateTopics(ctx context.Context, topics []model.ReportTopic) error {
	if len(topics) == 0 {
		return nil
	}
	return r.db.WithContext(ctx).Create(&topics).Error
}

func (r *reportRepo) UpdateProposalSummary(ctx context.Context, projectID uint, summary string) error {
	return r.db.WithContext(ctx).Model(&model.Project{}).
		Where("id = ?", projectID).
		Update("proposal_file_summary", summary).Error
}

func (r *reportRepo) GetProjectByID(ctx context.Context, projectID uint) (*model.Project, error) {
	var project model.Project
	err := r.db.WithContext(ctx).Preload("Topics", func(db *gorm.DB) *gorm.DB {
		return db.Order(`"order" ASC`)
	}).
		Preload("SupportingFiles").
		First(&project, projectID).Error
	if err != nil {
		return nil, err
	}
	return &project, nil
}

func (r *reportRepo) CreateTopic(ctx context.Context, topic *model.ReportTopic) error {
	return r.db.WithContext(ctx).Create(topic).Error
}

func (r *reportRepo) BulkUpdateTopics(ctx context.Context, topics []model.ReportTopic) error {
	for _, t := range topics {
		err := r.db.WithContext(ctx).Model(&model.ReportTopic{}).
			Where("id = ? AND project_id = ?", t.ID, t.ProjectID).
			Updates(map[string]interface{}{
				"title":       t.Title,
				"order":       t.Order,
				"is_selected": t.IsSelected,
			}).Error
		if err != nil {
			return err
		}
	}
	return nil
}

func (r *reportRepo) GetProjectsByOwner(ctx context.Context, ownerID uint) ([]model.Project, error) {
	var projects []model.Project
	err := r.db.WithContext(ctx).Where("owner_id = ?", ownerID).
		Preload("Topics", func(db *gorm.DB) *gorm.DB {
			return db.Order(`"order" ASC`)
		}).
		Preload("SupportingFiles").
		Order("created_at DESC").
		Find(&projects).Error
	return projects, err
}

func (r *reportRepo) GetAllProjects(ctx context.Context, filterUserID *uint) ([]model.Project, error) {
	var projects []model.Project
	query := r.db.WithContext(ctx)
	if filterUserID != nil {
		query = query.Where("owner_id = ?", *filterUserID)
	}
	err := query.
		Preload("Topics", func(db *gorm.DB) *gorm.DB {
			return db.Order(`"order" ASC`)
		}).
		Preload("SupportingFiles").
		Order("created_at DESC").
		Find(&projects).Error
	return projects, err
}
