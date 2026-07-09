package repository

import (
	"context"

	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/pkg/pagination"
	"gorm.io/gorm"
)

type fileRepo struct {
	db *gorm.DB
}
type FileRepository interface {
	Create(ctx context.Context, file *model.File) error
	GetById(ctx context.Context, id uint) (*model.File, error)
	GetByUser(ctx context.Context, userId uint) ([]*model.File, error)
	GetByFolderId(ctx context.Context, folderId uint) ([]*model.File, error)
	GetPaginatedByFolder(ctx context.Context, folderId uint, page, limit int) (
		pagination.PaginateResult, error,
	)
	GetPaginatedByUser(ctx context.Context, userId uint, page, limit int) (
		pagination.PaginateResult, error,
	)
	GetByPath(ctx context.Context, path string) (*model.File, error)
	Update(ctx context.Context, file *model.File) error
	UpdatePath(ctx context.Context, id uint, path string) error
}

func NewFileRepository(db *gorm.DB) FileRepository {
	return &fileRepo{db: db}
}

func (f *fileRepo) Create(ctx context.Context, file *model.File) error {
	return f.db.WithContext(ctx).Create(file).Error
}

func (f *fileRepo) GetById(ctx context.Context, id uint) (*model.File, error) {
	var file model.File
	err := f.db.WithContext(ctx).Preload("Findings").First(&file, "id = ?", id).Error
	if err != nil {
		return nil, err
	}
	return &file, nil
}

func (f *fileRepo) GetByPath(ctx context.Context, path string) (*model.File, error) {
	var file model.File
	err := f.db.WithContext(ctx).First(&file, "path = ?", path).Error
	if err != nil {
		return nil, err
	}
	return &file, nil
}

func (f *fileRepo) GetByUser(ctx context.Context, userId uint) ([]*model.File, error) {
	var files []*model.File
	err := f.db.WithContext(ctx).Find(&files, "owner_id = ?", userId).Error
	if err != nil {
		return nil, err
	}
	return files, nil
}

func (f *fileRepo) GetByFolderId(ctx context.Context, folderId uint) ([]*model.File, error) {
	var files []*model.File
	err := f.db.WithContext(ctx).Find(&files, "folder_id = ?", folderId).Error
	if err != nil {
		return nil, err
	}
	return files, nil
}

func (f *fileRepo) GetPaginatedByUser(ctx context.Context, userId uint, page, limit int) (
	pagination.PaginateResult, error,
) {
	var file []*model.File
	return pagination.Paginate(
		f.db.WithContext(ctx),
		page,
		limit,
		func(db *gorm.DB) *gorm.DB {
			return db.
				Joins("JOIN folders ON folders.id = files.folder_id").
				Where("folders.owner_id = ?", userId).
				Order("files.created_at DESC")
		},
		&file,
		func(data []*model.File) []dto.FileResponse {
			return dto.MapFileToResponse(data)
		},
	)
}

func (f *fileRepo) GetPaginatedByFolder(ctx context.Context, folderId uint, page, limit int) (
	pagination.PaginateResult, error,
) {
	var file []*model.File
	return pagination.Paginate(
		f.db.WithContext(ctx),
		page,
		limit,
		func(db *gorm.DB) *gorm.DB {
			return db.Where("folder_id = ?", folderId).Order("created_at DESC")
		},
		&file,
		func(data []*model.File) []dto.FileResponse {
			return dto.MapFileToResponse(data)
		},
	)
}

func (f *fileRepo) Update(ctx context.Context, file *model.File) error {
	return f.db.WithContext(ctx).Save(file).Error
}

func (f *fileRepo) UpdatePath(ctx context.Context, id uint, path string) error {
	return f.db.WithContext(ctx).
		Model(&model.File{}).
		Where("id = ?", id).
		Update("path", path).Error
}
