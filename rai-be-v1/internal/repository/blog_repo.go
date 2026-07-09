package repository

import (
	"context"
	"errors"

	"github.com/Swetraj/golang-base/internal/domain/model"
	"gorm.io/gorm"
)

type blogRepo struct {
	db *gorm.DB
}

type BlogRepository interface {
	Create(ctx context.Context, blog *model.Blog, tags []*model.Tag, images []*model.BlogImage) error
	Update(ctx context.Context, blog *model.Blog, tags []*model.Tag, images []*model.BlogImage) error
	GetByID(ctx context.Context, id uint) (*model.Blog, error)
	GetBySlug(ctx context.Context, slug string) (*model.Blog, error)
	List(ctx context.Context) ([]*model.Blog, error)
	FindOrCreateTags(ctx context.Context, titles []string) ([]*model.Tag, error)
	Delete(ctx context.Context, id uint) error
	SlugExists(ctx context.Context, slug string) (bool, error)
}

func NewBlogRepository(db *gorm.DB) BlogRepository {
	return &blogRepo{db: db}
}

func (r *blogRepo) Create(ctx context.Context, blog *model.Blog, tags []*model.Tag, images []*model.BlogImage) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(blog).Error; err != nil {
			return err
		}

		if len(tags) > 0 {
			if err := tx.Model(blog).Association("Tags").Replace(tags); err != nil {
				return err
			}
		}

		if len(images) > 0 {
			for _, image := range images {
				if image.BlogID == 0 {
					image.BlogID = blog.ID
				}
				if err := tx.Create(image).Error; err != nil {
					return err
				}
			}
		}

		return nil
	})
}

func (r *blogRepo) Update(ctx context.Context, blog *model.Blog, tags []*model.Tag, images []*model.BlogImage) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Save(blog).Error; err != nil {
			return err
		}

		if tags != nil {
			if err := tx.Model(blog).Association("Tags").Replace(tags); err != nil {
				return err
			}
		}

		if len(images) > 0 {
			for _, image := range images {
				if image.BlogID == 0 {
					image.BlogID = blog.ID
				}
				if err := tx.Create(image).Error; err != nil {
					return err
				}
			}
		}

		return nil
	})
}

func (r *blogRepo) GetByID(ctx context.Context, id uint) (*model.Blog, error) {
	var blog model.Blog
	err := r.db.WithContext(ctx).
		Preload("Images").
		Preload("Tags").
		First(&blog, id).Error
	if err != nil {
		return nil, err
	}
	return &blog, nil
}

func (r *blogRepo) Delete(ctx context.Context, id uint) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var blog model.Blog
		if err := tx.Preload("Tags").First(&blog, id).Error; err != nil {
			return err
		}

		if err := tx.Model(&blog).Association("Tags").Clear(); err != nil {
			return err
		}

		if err := tx.Where("blog_id = ?", id).Delete(&model.BlogImage{}).Error; err != nil {
			return err
		}

		if err := tx.Delete(&blog).Error; err != nil {
			return err
		}

		return nil
	})
}

func (r *blogRepo) GetBySlug(ctx context.Context, slug string) (*model.Blog, error) {
	var blog model.Blog
	err := r.db.WithContext(ctx).
		Preload("Images").
		Preload("Tags").
		Where("slug = ?", slug).
		First(&blog).Error
	if err != nil {
		return nil, err
	}
	return &blog, nil
}

func (r *blogRepo) List(ctx context.Context) ([]*model.Blog, error) {
	var blogs []*model.Blog
	err := r.db.WithContext(ctx).
		Preload("Images").
		Preload("Tags").
		Order("created_at DESC").
		Find(&blogs).Error
	if err != nil {
		return nil, err
	}
	return blogs, nil
}

func (r *blogRepo) FindOrCreateTags(ctx context.Context, titles []string) ([]*model.Tag, error) {
	var tags []*model.Tag
	for _, title := range titles {
		if title == "" {
			continue
		}

		var tag model.Tag
		result := r.db.WithContext(ctx).Where("title = ?", title).First(&tag)
		if errors.Is(result.Error, gorm.ErrRecordNotFound) {
			tag = model.Tag{Title: title}
			if err := r.db.WithContext(ctx).Create(&tag).Error; err != nil {
				return nil, err
			}
		} else if result.Error != nil {
			return nil, result.Error
		}

		tags = append(tags, &tag)
	}
	return tags, nil
}

func (r *blogRepo) SlugExists(ctx context.Context, slug string) (bool, error) {
	var count int64
	err := r.db.WithContext(ctx).Model(&model.Blog{}).Where("slug = ?", slug).Count(&count).Error
	if err != nil {
		return false, err
	}
	return count > 0, nil
}
