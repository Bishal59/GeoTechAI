package handler

import (
	"context"
	"errors"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func (handler *RoutesHandler) CreateBlog(c *gin.Context) {
	var req dto.CreateBlogRequest
	if !validations.BindAndValidate(c, &req) {
		return
	}

	if len(req.Tags) == 0 {
		req.Tags = append(req.Tags, c.PostFormArray("tags")...)
		req.Tags = append(req.Tags, c.PostFormArray("tags[]")...)
		if rawTags := c.PostForm("tags"); len(req.Tags) == 0 && rawTags != "" {
			for _, tag := range strings.Split(rawTags, ",") {
				trimmed := strings.TrimSpace(tag)
				if trimmed != "" {
					req.Tags = append(req.Tags, trimmed)
				}
			}
		}
	}

	if len(req.Tags) > 0 {
		tagSet := make(map[string]struct{}, len(req.Tags))
		uniqueTags := make([]string, 0, len(req.Tags))
		for _, tag := range req.Tags {
			normalized := strings.ToLower(strings.TrimSpace(tag))
			if normalized == "" {
				continue
			}
			if _, exists := tagSet[normalized]; exists {
				continue
			}
			tagSet[normalized] = struct{}{}
			uniqueTags = append(uniqueTags, strings.TrimSpace(tag))
		}
		req.Tags = uniqueTags
	}

	images := handler.collectBlogImages(c)

	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Minute)
	defer cancel()

	blog, err := handler.blogService.CreateBlog(ctx, req.Title, req.Description, req.Tags, images)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"blog": dto.MapBlogToResponse(blog)})
}

func (handler *RoutesHandler) collectBlogImages(c *gin.Context) []*multipart.FileHeader {
	images := make([]*multipart.FileHeader, 0)
	if form, err := c.MultipartForm(); err == nil && form != nil {
		images = append(images, form.File["images"]...)
		images = append(images, form.File["images[]"]...)
	}

	if image, err := c.FormFile("images"); err == nil {
		images = append(images, image)
	}
	if image, err := c.FormFile("image"); err == nil {
		images = append(images, image)
	}

	return images
}

func (handler *RoutesHandler) ListBlogs(c *gin.Context) {
	ctx, cancel := context.WithTimeout(c.Request.Context(), 30*time.Second)
	defer cancel()

	blogs, err := handler.blogService.ListBlogs(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"blogs": dto.MapBlogsToResponse(blogs)})
}

func (handler *RoutesHandler) GetBlogByID(c *gin.Context) {
	idParam := c.Param("id")
	if idParam == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "blog identifier is required"})
		return
	}

	blogID, err := strconv.ParseUint(idParam, 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid blog id"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 30*time.Second)
	defer cancel()

	blog, err := handler.blogService.GetBlogByID(ctx, uint(blogID))
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "blog not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"blog": dto.MapBlogToResponse(blog)})
}

func (handler *RoutesHandler) DeleteBlog(c *gin.Context) {
	idParam := c.Param("id")
	if idParam == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "blog identifier is required"})
		return
	}

	blogID, err := strconv.ParseUint(idParam, 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid blog id"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 30*time.Second)
	defer cancel()

	if err := handler.blogService.DeleteBlog(ctx, uint(blogID)); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "blog not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "blog deleted successfully"})
}

func (handler *RoutesHandler) ServeBlogImage(c *gin.Context) {
	name := filepath.Base(c.Param("name"))
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "image name is required"})
		return
	}

	candidates := []string{
		filepath.Join(".", "blog", "media", name),
		filepath.Join(".", "uploads", "blog_images", name),
	}

	var filePath string
	for _, candidate := range candidates {
		if _, err := os.Stat(candidate); err == nil {
			filePath = candidate
			break
		}
	}

	if filePath == "" {
		c.JSON(http.StatusNotFound, gin.H{"error": "image not found"})
		return
	}

	c.File(filePath)
}

func (handler *RoutesHandler) UpdateBlog(c *gin.Context) {
	idParam := c.Param("id")
	if idParam == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "blog identifier is required"})
		return
	}

	blogID, err := strconv.ParseUint(idParam, 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid blog id"})
		return
	}

	var req dto.UpdateBlogRequest
	if err := c.ShouldBind(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var tagsPtr []string
	tagsProvided := false

	if _, exists := c.GetPostFormArray("tags"); exists {
		tagsProvided = true
	} else if _, exists := c.GetPostFormArray("tags[]"); exists {
		tagsProvided = true
	} else if _, exists := c.GetPostForm("tags"); exists {
		tagsProvided = true
	}

	if tagsProvided {
		tagsPtr = make([]string, 0)
		tagsPtr = append(tagsPtr, req.Tags...)
		tagsPtr = append(tagsPtr, c.PostFormArray("tags")...)
		tagsPtr = append(tagsPtr, c.PostFormArray("tags[]")...)
		if rawTags := c.PostForm("tags"); len(tagsPtr) == 0 && rawTags != "" {
			for _, tag := range strings.Split(rawTags, ",") {
				trimmed := strings.TrimSpace(tag)
				if trimmed != "" {
					tagsPtr = append(tagsPtr, trimmed)
				}
			}
		}
		
		tagSet := make(map[string]struct{})
		uniqueTags := make([]string, 0)
		for _, tag := range tagsPtr {
			normalized := strings.ToLower(strings.TrimSpace(tag))
			if normalized == "" {
				continue
			}
			if _, exists := tagSet[normalized]; exists {
				continue
			}
			tagSet[normalized] = struct{}{}
			uniqueTags = append(uniqueTags, strings.TrimSpace(tag))
		}
		tagsPtr = uniqueTags
	}

	images := handler.collectBlogImages(c)

	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Minute)
	defer cancel()

	blog, err := handler.blogService.UpdateBlog(ctx, uint(blogID), req.Title, req.Description, tagsPtr, images)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "blog not found"})
			return
		}
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"blog": dto.MapBlogToResponse(blog)})
}
