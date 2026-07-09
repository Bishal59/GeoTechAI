package handler

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/Swetraj/golang-base/api/middleware"
	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/gin-gonic/gin"
)

func (handler *RoutesHandler) CreateDesignReview(c *gin.Context) {
	var req dto.DesignRequest
	if !validations.BindAndValidate(c, &req) {
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 90*time.Second)
	defer cancel()

	user, exists := c.Get("authUser")
	if !exists {
		c.Status(http.StatusUnauthorized)
		return
	}
	authUser := user.(middleware.AuthUser)

	if req.File == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "file is required for design type"})
		return
	}

	design, err := handler.designService.Create(ctx, &req, authUser.ID)
	if err != nil {
		log.Println("Error creating design review:", err)
		c.JSON(http.StatusBadRequest, err)
		return
	}

	var data map[string]interface{}
	if err := json.Unmarshal([]byte(design.Output), &data); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, data)
}

func (handler *RoutesHandler) ListDesignReview(c *gin.Context) {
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

	folder, err := handler.designService.GetByUser(ctx, authUser, page, limit)
	if err != nil {
		c.Status(http.StatusBadRequest)
		return
	}

	c.JSON(http.StatusOK, folder)
}
