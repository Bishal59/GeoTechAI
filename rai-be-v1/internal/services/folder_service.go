package services

import (
	"context"

	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/pkg/pagination"
	"github.com/Swetraj/golang-base/internal/repository"
)

type folderService struct {
	repo     repository.FolderRepository
	userRepo repository.UserRepository
}
type FolderService interface {
	CreateFolder(ctx context.Context, name, domain string, userId uint) (*model.Folder, error)
	GetFolderByUser(ctx context.Context, userId uint) ([]*model.Folder, error)
	GetPaginatedFolderByUser(ctx context.Context, userID uint, page, limit int) (pagination.PaginateResult, error)
	GetSingleFolder(ctx context.Context, folderID uint) (*model.Folder, error)
	Update(ctx context.Context, folder *model.Folder) error
}

func NewFolderService(repo repository.FolderRepository, userRepo repository.UserRepository) FolderService {
	return &folderService{repo, userRepo}
}

func (f *folderService) CreateFolder(ctx context.Context, name, domain string, userId uint) (*model.Folder, error) {

	user, err := f.userRepo.GetById(ctx, userId)
	if err != nil {
		return nil, err
	}

	folder := model.Folder{
		Name:       name,
		OwnerID:    user.ID,
		Domain:     domain,
		Discipline: "Civil Engineering",
		IsPublic:   false,
	}

	err = f.repo.Create(ctx, &folder)

	if err != nil {
		return nil, err
	}

	return &folder, nil
}

func (f *folderService) GetFolderByUser(ctx context.Context, userID uint) ([]*model.Folder, error) {
	user, err := f.userRepo.GetById(ctx, userID)
	if err != nil {
		return nil, err
	}
	folders, err := f.repo.GetByUser(ctx, user.ID)

	if err != nil {
		return nil, err
	}

	return folders, nil
}

func (f *folderService) Update(ctx context.Context, folder *model.Folder) error {
	return f.repo.Update(ctx, folder)
}

func (f *folderService) GetPaginatedFolderByUser(
	ctx context.Context, userId uint, page, limit int,
) (pagination.PaginateResult, error) {
	return f.repo.GetPaginatedByUser(ctx, userId, page, limit)
}
func (f *folderService) GetSingleFolder(ctx context.Context, folderID uint) (*model.Folder, error) {
	return f.repo.GetById(ctx, folderID)
}
