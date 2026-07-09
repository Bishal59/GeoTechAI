package dto

import (
	"fmt"
	"net/url"
	"path"
	"strings"

	"github.com/Swetraj/golang-base/internal/domain/model"
)

type CreateBlogRequest struct {
	Title       string   `form:"title" binding:"required"`
	Description string   `form:"description" binding:"required"`
	Tags        []string `form:"tags[]"`
}

type UpdateBlogRequest struct {
	Title       *string  `form:"title"`
	Description *string  `form:"description"`
	Tags        []string `form:"tags[]"`
}

type BlogImageResponse struct {
	ID       uint   `json:"id"`
	FileName string `json:"file_name"`
	URL      string `json:"url"`
}

type TagResponse struct {
	ID    uint   `json:"id"`
	Title string `json:"title"`
}

type BlogResponse struct {
	ID          uint                `json:"id"`
	Title       string              `json:"title"`
	Slug        string              `json:"slug"`
	Description string              `json:"description"`
	Images      []BlogImageResponse `json:"images"`
	Tags        []TagResponse       `json:"tags"`
	CreatedAt   string              `json:"created_at"`
	UpdatedAt   string              `json:"updated_at"`
}

func MapBlogToResponse(blog *model.Blog) BlogResponse {
	images := make([]BlogImageResponse, 0, len(blog.Images))
	for _, image := range blog.Images {
		imageURL := strings.TrimSpace(image.Path)
		if imageURL != "" && !strings.HasPrefix(imageURL, "http://") && !strings.HasPrefix(imageURL, "https://") {
			imageURL = buildBlogImageURL(path.Base(imageURL))
		}
		images = append(images, BlogImageResponse{
			ID:       image.ID,
			FileName: image.FileName,
			URL:      imageURL,
		})
	}

	tags := make([]TagResponse, 0, len(blog.Tags))
	for _, tag := range blog.Tags {
		tags = append(tags, TagResponse{ID: tag.ID, Title: tag.Title})
	}

	return BlogResponse{
		ID:          blog.ID,
		Title:       blog.Title,
		Slug:        blog.Slug,
		Description: blog.Description,
		Images:      images,
		Tags:        tags,
		CreatedAt:   blog.CreatedAt.Format("2006-01-02 15:04:05"),
		UpdatedAt:   blog.UpdatedAt.Format("2006-01-02 15:04:05"),
	}
}

func MapBlogsToResponse(blogs []*model.Blog) []BlogResponse {
	result := make([]BlogResponse, 0, len(blogs))
	for _, blog := range blogs {
		result = append(result, MapBlogToResponse(blog))
	}
	return result
}

func buildBlogImageURL(fileName string) string {
	return fmt.Sprintf("http://localhost:1420/api/blog/media/%s", url.PathEscape(strings.TrimSpace(fileName)))
}
