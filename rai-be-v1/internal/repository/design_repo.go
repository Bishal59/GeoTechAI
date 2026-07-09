package repository

import (
	"context"

	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/pkg/pagination"
	"gorm.io/gorm"
)

type designRepo struct {
	db *gorm.DB
}
type DesignRepository interface {
	Create(ctx context.Context, file *model.DesignReview) error
	GetPaginatedByUser(ctx context.Context, userId uint, page, limit int) (
		pagination.PaginateResult, error,
	)
	GetByPath(ctx context.Context, path string) (*model.DesignReview, error)
}

// Create implements repository.DesignRepository.
func (d *designRepo) Create(ctx context.Context, file *model.DesignReview) error {
	return d.db.WithContext(ctx).Create(file).Error
}

// GetByPath implements repository.DesignRepository.
func (d *designRepo) GetByPath(ctx context.Context, path string) (*model.DesignReview, error) {
	var design = &model.DesignReview{
		Path: path,
	}
	err := d.db.WithContext(ctx).Select(design).Error
	return design, err
}

func NewDesignRepository(db *gorm.DB) DesignRepository {
	return &designRepo{db: db}
}

func (d *designRepo) GetPaginatedByUser(ctx context.Context, userId uint, page, limit int) (
	pagination.PaginateResult, error,
) {
	var file []*model.DesignReview
	return pagination.Paginate[*model.DesignReview, model.DesignReview](
		d.db.WithContext(ctx),
		page,
		limit,
		func(db *gorm.DB) *gorm.DB {
			return db.Where("owner_id = ?", userId).Order("created_at DESC")
		},
		&file,
		nil,
	)
}
