package handler

import (
	"context"
	"log"
	"net/http"

	"github.com/Swetraj/golang-base/api/middleware"
	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/gin-gonic/gin"
)

func (handler *RoutesHandler) CreateFolder(c *gin.Context) {
	var req dto.FolderRequest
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

	folder, err := handler.folderService.CreateFolder(ctx, req.Name, req.Domain, authUser.ID)
	if err != nil {
		log.Println(err)
		c.Status(http.StatusBadRequest)
		return
	}

	c.JSON(http.StatusOK, dto.FolderResponseDTO(folder))
}
