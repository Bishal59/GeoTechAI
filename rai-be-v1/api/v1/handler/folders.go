package handler

import (
	"context"
	"github.com/Swetraj/golang-base/api/middleware"
	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/gin-gonic/gin"
	"net/http"
	"strconv"
	"time"
)

func (handler *RoutesHandler) GetAllFolders(c *gin.Context) {
	var req dto.FolderRequest
	if !validations.BindAndValidate(c, &req) {
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	user, exists := c.Get("authUser")
	if !exists {
		c.Status(http.StatusUnauthorized)
		return
	}
	authUser := user.(middleware.AuthUser)

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))

	folder, err := handler.folderService.GetPaginatedFolderByUser(ctx, authUser.ID, page, limit)
	if err != nil {
		c.Status(http.StatusBadRequest)
		return
	}

	c.JSON(http.StatusOK, folder)
}
