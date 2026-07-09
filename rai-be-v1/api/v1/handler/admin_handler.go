package handler

import (
	"context"
	"net/http"
	"strconv"
	"time"

	"github.com/Swetraj/golang-base/api/middleware"
	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/Swetraj/golang-base/internal/repository"
	"github.com/gin-gonic/gin"
)

// RegisterAdminRoutes encapsulates endpoints specifically strictly reserved for system administrators.
// It applies a RequireAdmin middleware to ensure callers have sufficient elevation.
func (handler *RoutesHandler) RegisterAdminRoutes(rg *gin.RouterGroup) {
	adminRoutes := rg.Group("/admin")
	adminRoutes.Use(middleware.RequireAdmin)
	userRoutes := adminRoutes.Group("/users")
	{
		userRoutes.GET("", handler.ListUsers)
		userRoutes.POST("/:userId/credits/add", handler.AddCredits)
		userRoutes.POST("/:userId/credits/deduct", handler.DeductCredits)
	}
	projectRoutes := adminRoutes.Group("/projects")
	{
		projectRoutes.GET("", handler.AdminListProjects)
	}
}

// AddCredits handles the administrative action of depositing credits to a given user.
// Uses a bind-and-validate middleware check and requires a positive adjustment amount.
func (handler *RoutesHandler) AddCredits(c *gin.Context) {
	var req dto.CreditAdjustmentRequest
	if !validations.BindAndValidate(c, &req) {
		return
	}

	if req.Amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Amount must be greater than zero"})
		return
	}

	userID, err := strconv.ParseUint(c.Param("userId"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	if err := handler.userService.AddCredits(ctx, uint(userID), req.Amount); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	user, err := handler.userService.GetUserById(ctx, uint(userID))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to return updated user"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": gin.H{
		"id":         user.ID,
		"email":      user.Email,
		"credits":    user.Credits,
		"is_admin":   user.IsAdmin,
		"role":       user.Role,
		"is_active":  user.IsActive,
		"company_id": user.CompanyID,
	}})
}

// DeductCredits handles the administrative action of withdrawing credits from a user.
// Returns a 400 Bad Request if the deduction would drop the balance below 0 or if validation fails.
func (handler *RoutesHandler) DeductCredits(c *gin.Context) {
	var req dto.CreditAdjustmentRequest
	if !validations.BindAndValidate(c, &req) {
		return
	}

	if req.Amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Amount must be greater than zero"})
		return
	}

	userID, err := strconv.ParseUint(c.Param("userId"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	if err := handler.userService.DeductCredits(ctx, uint(userID), req.Amount); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	user, err := handler.userService.GetUserById(ctx, uint(userID))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to return updated user"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": gin.H{
		"id":         user.ID,
		"email":      user.Email,
		"credits":    user.Credits,
		"is_admin":   user.IsAdmin,
		"role":       user.Role,
		"is_active":  user.IsActive,
		"company_id": user.CompanyID,
	}})
}

// ListUsers returns a paginated list of all system users.
// Provides filtering options based on search term, user role, and status, 
// assisting the frontend admin area in sorting and tracking customer records.
func (handler *RoutesHandler) ListUsers(c *gin.Context) {
	page := 1
	limit := 20
	if q := c.Query("page"); q != "" {
		if parsed, err := strconv.Atoi(q); err == nil && parsed > 0 {
			page = parsed
		}
	}
	if q := c.Query("limit"); q != "" {
		if parsed, err := strconv.Atoi(q); err == nil && parsed > 0 {
			limit = parsed
		}
	}

	filter := repository.UserListFilter{
		Search: c.Query("search"),
		Role:   c.Query("role"),
		Status: c.Query("status"),
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	result, err := handler.userService.ListUsers(ctx, filter, page, limit, c.Query("sortBy"), c.Query("sortOrder"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to list users"})
		return
	}

	users, ok := result.Data.([]model.User)
	if !ok {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to format users"})
		return
	}

	responseUsers := make([]dto.AdminUserResponse, 0, len(users))
	for _, user := range users {
		companyName := ""
		if user.Company.ID > 0 {
			companyName = user.Company.Name
		}
		
		projectIDs := make([]uint, 0, len(user.Projects))
		for _, p := range user.Projects {
			projectIDs = append(projectIDs, p.ID)
		}

		responseUsers = append(responseUsers, dto.AdminUserResponse{
			ID:    user.ID,
			Email: user.Email, FullName: user.FullName, PhoneNumber: user.PhoneNumber,
			IsActive:    user.IsActive,
			Role:        user.Role,
			IsAdmin:     user.IsAdmin,
			Credits:     user.Credits,
			CompanyID:   user.CompanyID,
			CompanyName: companyName,
			CreatedAt:   user.CreatedAt.Format("2006-01-02 15:04:05"),
			ProjectIDs:  projectIDs,
		})
	}

	result.Data = responseUsers
	c.JSON(http.StatusOK, result)
}

// AdminListProjects retrieves all projects in the system regardless of ownership.
// It conditionally filters by user if `user_id` query is supplied, offering admins an overview
// of the entire platform's project activities.
func (handler *RoutesHandler) AdminListProjects(c *gin.Context) {
	var filterUserID *uint

	userIDStr := c.Query("user_id")
	if userIDStr != "" {
		id, err := strconv.ParseUint(userIDStr, 10, 32)
		if err == nil {
			val := uint(id)
			filterUserID = &val
		}
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	projects, err := handler.reportService.GetAllProjects(ctx, filterUserID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to list projects", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"projects": projects})
}
