package handler

import (
	"context"
	"fmt"
	"net/http"
	"os"

	"github.com/Swetraj/golang-base/api/middleware"
	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/gin-gonic/gin"
)

func (handler *RoutesHandler) CreateFile(c *gin.Context) {
	var req dto.FileRequest
	if !validations.BindAndValidate(c, &req) {
		return
	}

	ctx := context.Background()

	user, exists := c.Get("authUser")
	if !exists {
		c.Status(http.StatusUnauthorized)
		return
	}
	authUser := user.(middleware.AuthUser)
	tokenString, exists := c.Get("tokenString")
	if !exists {
		c.JSON(http.StatusBadRequest, "no token")
		return
	}
	sessionID := tokenString.(string)
	folder, err := handler.fileService.CreateFile(ctx, req, authUser.ID, sessionID)
	if err != nil {
		fmt.Println(err)
		c.JSON(http.StatusBadRequest, err)
		return
	}

	c.JSON(http.StatusOK, dto.FileResponseDTO(folder))
}

func (handler *RoutesHandler) ServeMediaFile(c *gin.Context) {
	user, exists := c.Get("authUser")
	if !exists {
		c.Status(http.StatusUnauthorized)
		return
	}
	authUser := user.(middleware.AuthUser)

	name := c.Param("name")
	ctx := context.Background()
	file, err := handler.fileService.GetSingleFileByPath(ctx, "media/"+name)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "File not found"})
	}
	folder, err := handler.folderService.GetSingleFolder(ctx, file.FolderID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "folder not found"})
		return
	}
	if folder.OwnerID != authUser.ID && !file.IsPublic {
		c.JSON(403, gin.H{"error": "forbidden"})
		return
	}

	if _, err := os.Stat(file.Path); err != nil {
		c.JSON(404, gin.H{"error": "file missing on server"})
		return
	}

	c.File(file.Path)
}
