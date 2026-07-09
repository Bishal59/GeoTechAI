package handler

import (
	"context"
	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/gin-gonic/gin"
	"net/http"
	"strconv"
	"time"
)

func (handler *RoutesHandler) GetFileByID(c *gin.Context) {

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ID"})
		return
	}

	file, err := handler.fileService.GetSingleFile(ctx, uint(id))
	if err != nil {
		c.Status(http.StatusBadRequest)
		return
	}

	c.JSON(http.StatusOK, dto.FileResponseDTO(file))
}
