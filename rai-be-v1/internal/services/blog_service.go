package services

import (
	"context"
	"fmt"
	"io"
	"mime/multipart"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"

	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/repository"
)

type blogService struct {
	repo repository.BlogRepository
}

type BlogService interface {
	CreateBlog(ctx context.Context, title, description string, tags []string, images []*multipart.FileHeader) (*model.Blog, error)
	UpdateBlog(ctx context.Context, id uint, title, description *string, tags []string, images []*multipart.FileHeader) (*model.Blog, error)
	ListBlogs(ctx context.Context) ([]*model.Blog, error)
	GetBlogBySlug(ctx context.Context, slug string) (*model.Blog, error)
	GetBlogByID(ctx context.Context, id uint) (*model.Blog, error)
	DeleteBlog(ctx context.Context, id uint) error
}

func NewBlogService(repo repository.BlogRepository) BlogService {
	return &blogService{repo: repo}
}

func (s *blogService) CreateBlog(
	ctx context.Context,
	title, description string,
	tags []string,
	images []*multipart.FileHeader,
) (*model.Blog, error) {
	title = strings.TrimSpace(title)
	description = strings.TrimSpace(description)
	if title == "" {
		return nil, fmt.Errorf("title is required")
	}
	if description == "" {
		return nil, fmt.Errorf("description is required")
	}

	normalizedTags := make([]string, 0, len(tags))
	seen := map[string]struct{}{}
	for _, tag := range tags {
		tag = strings.TrimSpace(tag)
		if tag == "" {
			continue
		}
		key := strings.ToLower(tag)
		if _, exists := seen[key]; exists {
			continue
		}
		seen[key] = struct{}{}
		normalizedTags = append(normalizedTags, tag)
	}

	blog := &model.Blog{
		Title:       title,
		Description: description,
		Slug:        s.generateUniqueSlug(ctx, title),
	}

	var tagModels []*model.Tag
	if len(normalizedTags) > 0 {
		var err error
		tagModels, err = s.repo.FindOrCreateTags(ctx, normalizedTags)
		if err != nil {
			return nil, err
		}
	}

	imageModels := make([]*model.BlogImage, 0, len(images))
	for _, image := range images {
		if image == nil {
			continue
		}
		path, err := s.saveBlogImage(image)
		if err != nil {
			return nil, err
		}
		imageModels = append(imageModels, &model.BlogImage{
			FileName: image.Filename,
			Path:     path,
		})
	}

	if err := s.repo.Create(ctx, blog, tagModels, imageModels); err != nil {
		return nil, err
	}

	return s.repo.GetBySlug(ctx, blog.Slug)
}

func (s *blogService) UpdateBlog(
	ctx context.Context,
	id uint,
	title, description *string,
	tags []string,
	images []*multipart.FileHeader,
) (*model.Blog, error) {
	blog, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return nil, err
	}

	if title != nil {
		newTitle := strings.TrimSpace(*title)
		if newTitle != "" && newTitle != blog.Title {
			blog.Title = newTitle
			blog.Slug = s.generateUniqueSlug(ctx, newTitle)
		}
	}

	if description != nil {
		newDesc := strings.TrimSpace(*description)
		if newDesc != "" {
			blog.Description = newDesc
		}
	}

	var tagModels []*model.Tag
	if tags != nil {
		normalizedTags := make([]string, 0, len(tags))
		seen := map[string]struct{}{}
		for _, tag := range tags {
			tag = strings.TrimSpace(tag)
			if tag == "" {
				continue
			}
			key := strings.ToLower(tag)
			if _, exists := seen[key]; exists {
				continue
			}
			seen[key] = struct{}{}
			normalizedTags = append(normalizedTags, tag)
		}

		if len(normalizedTags) > 0 {
			var err error
			tagModels, err = s.repo.FindOrCreateTags(ctx, normalizedTags)
			if err != nil {
				return nil, err
			}
		} else {
			tagModels = []*model.Tag{}
		}
	}

	imageModels := make([]*model.BlogImage, 0, len(images))
	for _, image := range images {
		if image == nil {
			continue
		}
		path, err := s.saveBlogImage(image)
		if err != nil {
			return nil, err
		}
		imageModels = append(imageModels, &model.BlogImage{
			FileName: image.Filename,
			Path:     path,
		})
	}

	if err := s.repo.Update(ctx, blog, tagModels, imageModels); err != nil {
		return nil, err
	}

	return s.repo.GetByID(ctx, id)
}

func (s *blogService) ListBlogs(ctx context.Context) ([]*model.Blog, error) {
	return s.repo.List(ctx)
}

func (s *blogService) GetBlogBySlug(ctx context.Context, slug string) (*model.Blog, error) {
	return s.repo.GetBySlug(ctx, slug)
}

func (s *blogService) GetBlogByID(ctx context.Context, id uint) (*model.Blog, error) {
	return s.repo.GetByID(ctx, id)
}

func (s *blogService) DeleteBlog(ctx context.Context, id uint) error {
	blog, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return err
	}

	for _, image := range blog.Images {
		if image.Path == "" {
			continue
		}
		localPath := resolveBlogImagePath(image.Path)
		if localPath == "" {
			continue
		}
		if err := os.Remove(localPath); err != nil && !os.IsNotExist(err) {
			return err
		}
	}

	return s.repo.Delete(ctx, id)
}

func (s *blogService) generateUniqueSlug(ctx context.Context, title string) string {
	slug := sanitizeSlug(title)
	if slug == "" {
		slug = "blog"
	}

	base := slug
	counter := 1
	for {
		exists, err := s.repo.SlugExists(ctx, slug)
		if err != nil {
			break
		}
		if !exists {
			return slug
		}
		slug = fmt.Sprintf("%s-%d", base, counter)
		counter++
	}
	return slug
}

func sanitizeSlug(value string) string {
	value = strings.TrimSpace(strings.ToLower(value))
	value = strings.ReplaceAll(value, "_", "-")
	re := regexp.MustCompile(`[^a-z0-9\-]+`)
	value = re.ReplaceAllString(value, "-")
	value = strings.Trim(value, "-")
	value = regexp.MustCompile(`-{2,}`).ReplaceAllString(value, "-")
	return value
}

func (s *blogService) saveBlogImage(fh *multipart.FileHeader) (string, error) {
	uploadDir := filepath.Join(".", "blog", "media")
	if err := os.MkdirAll(uploadDir, 0755); err != nil {
		return "", err
	}

	ext := strings.ToLower(filepath.Ext(fh.Filename))
	baseName := strings.TrimSuffix(fh.Filename, filepath.Ext(fh.Filename))
	baseName = sanitizeFilename(baseName)
	if baseName == "" {
		baseName = "image"
	}
	finalName := fmt.Sprintf("%s_%s%s", baseName, time.Now().Format("20060102_150405"), ext)
	filePath := filepath.Join(uploadDir, finalName)

	src, err := fh.Open()
	if err != nil {
		return "", err
	}
	defer src.Close()

	dst, err := os.Create(filePath)
	if err != nil {
		return "", err
	}
	defer dst.Close()

	if _, err := io.Copy(dst, src); err != nil {
		return "", err
	}

	return buildBlogImageURL(finalName), nil
}

func buildBlogImageURL(fileName string) string {
	return fmt.Sprintf("http://localhost:1420/api/blog/media/%s", url.PathEscape(strings.TrimSpace(fileName)))
}

func resolveBlogImagePath(storedPath string) string {
	storedPath = strings.TrimSpace(storedPath)
	if storedPath == "" {
		return ""
	}

	if parsedURL, err := url.Parse(storedPath); err == nil && parsedURL.Scheme != "" && parsedURL.Host != "" {
		storedPath = parsedURL.Path
	}

	if strings.Contains(storedPath, "/api/blog/media/") {
		return filepath.Join(".", "blog", "media", filepath.Base(storedPath))
	}
	if strings.Contains(storedPath, "blog_images") {
		return filepath.Join(".", "uploads", "blog_images", filepath.Base(storedPath))
	}
	if filepath.IsAbs(storedPath) || strings.HasPrefix(storedPath, ".") || strings.HasPrefix(storedPath, "/") {
		return filepath.Clean(storedPath)
	}

	return filepath.Join(".", "blog", "media", filepath.Base(storedPath))
}

func sanitizeFilename(name string) string {
	name = strings.TrimSpace(name)
	name = regexp.MustCompile(`[^a-zA-Z0-9\-_]+`).ReplaceAllString(name, "-")
	name = strings.Trim(name, "-")
	return name
}
