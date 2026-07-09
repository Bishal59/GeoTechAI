package middleware

import (
	"net/http"

	"github.com/Swetraj/golang-base/db/initializers"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/gin-gonic/gin"
)

// RequireAdmin is a middleware that enforces admin-only access control.
// Must be applied AFTER RequireAuth middleware so that authUser is available in context.
//
// Authorization check:
// 1. Verifies authUser exists in gin context (set by RequireAuth)
// 2. Queries database to get fresh user data (handles role changes)
// 3. Checks both IsAdmin flag and Role="admin" for flexibility
// 4. Returns 403 Forbidden if user lacks admin privileges
//
// Used for sensitive endpoints like:
// - Blog creation/deletion
// - User management
// - System administration features
func RequireAdmin(c *gin.Context) {
	// Get authUser from context (set by RequireAuth middleware)
	authUser, exists := c.Get("authUser")
	if !exists {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
			"error": "Unauthorized",
		})
		return
	}

	// Type assert to AuthUser struct
	user, ok := authUser.(AuthUser)
	if !ok {
		c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{
			"error": "Failed to parse user",
		})
		return
	}

	// Query fresh user data from database (handles role changes in real-time)
	var dbUser model.User
	if err := initializers.DB.First(&dbUser, user.ID).Error; err != nil {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
			"error": "User not found",
		})
		return
	}

	// Check admin status: either IsAdmin flag OR Role="admin"
	if !dbUser.IsAdmin && dbUser.Role != "admin" {
		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
			"error": "Admin access required",
		})
		return
	}

	// User is admin - continue to next handler
	c.Next()
}
