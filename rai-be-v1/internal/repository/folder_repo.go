package repository

import (
	"context"

	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/pkg/pagination"
	"gorm.io/gorm"
)

type folderRepo struct {
	db *gorm.DB
}
type FolderRepository interface {
	Create(ctx context.Context, file *model.Folder) error
	GetById(ctx context.Context, id uint) (*model.Folder, error)
	GetByUser(ctx context.Context, userId uint) ([]*model.Folder, error)
	GetPaginatedByUser(ctx context.Context, userId uint, page, limit int) (pagination.PaginateResult, error)
	Update(ctx context.Context, user *model.Folder) error
}

func NewFolderRepository(db *gorm.DB) FolderRepository {
	return &folderRepo{db: db}
}

func (f *folderRepo) Create(ctx context.Context, file *model.Folder) error {
	return f.db.WithContext(ctx).Create(file).Error
}

func (f *folderRepo) GetById(ctx context.Context, id uint) (*model.Folder, error) {
	var folder model.Folder
	err := f.db.WithContext(ctx).First(&folder, "id = ?", id).Error
	if err != nil {
		return nil, err
	}
	return &folder, nil
}

func (f *folderRepo) GetByUser(ctx context.Context, userId uint) ([]*model.Folder, error) {
	var folders []*model.Folder
	err := f.db.WithContext(ctx).Find(&folders, "owner_id = ?", userId).Error
	if err != nil {
		return nil, err
	}
	return folders, nil
}

func (f *folderRepo) Update(ctx context.Context, user *model.Folder) error {
	return f.db.WithContext(ctx).Save(user).Error
}
func (f *folderRepo) GetPaginatedByUser(ctx context.Context, userId uint, page, limit int) (
	pagination.PaginateResult, error,
) {
	var folders []*model.Folder
	return pagination.Paginate(
		f.db.WithContext(ctx),
		page,
		limit,
		func(db *gorm.DB) *gorm.DB {
			return db.Where("owner_id = ?", userId).Order("created_at DESC")
		},
		&folders,
		func(data []*model.Folder) []dto.FolderResponse {
			return dto.MapFolderToResponse(data)
		},
	)
}
