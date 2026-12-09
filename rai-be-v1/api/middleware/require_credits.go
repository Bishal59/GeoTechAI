// Package middleware provides HTTP middleware for authentication, authorization, and business rule enforcement.
package middleware

import (
	"net/http"

	"github.com/Swetraj/golang-base/db/initializers"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/gin-gonic/gin"
)

// RequireCredits is a middleware that enforces credit balance requirements.
// Must be applied AFTER RequireAuth middleware so that authUser is available in context.
//
// Credit system:
// - Users start with 100 credits
// - Most operations (report generation, file analysis) cost 9 credits
// - Credits are purchased via Stripe integration
// - Operations are atomic: if cost is too high, operation fails before any database changes
//
// Authorization check:
// 1. Verifies authUser exists in gin context (set by RequireAuth)
// 2. Queries database for current user credit balance
// 3. Checks if user has at least 9 credits available
// 4. Returns 403 Forbidden with current balance if insufficient
//
// Used for expensive operations like:
// - Report generation (/report/project/:id/generate-report)
// - File analysis via AI (included in file upload)
// - Any premium feature requiring external API calls
func RequireCredits(c *gin.Context) {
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

	// Query fresh user data from database (ensures real-time credit balance)
	var dbUser model.User
	if err := initializers.DB.First(&dbUser, user.ID).Error; err != nil {
		c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{
			"error": "User not found",
		})
		return
	}

	// Check minimum credit threshold (9 credits required for most operations)
	if dbUser.Credits < 9 {
		c.AbortWithStatusJSON(http.StatusForbidden, gin.H{
			"error":   "Insufficient credits",
			"credits": dbUser.Credits,
		})
		return
	}

	// User has sufficient credits - continue to next handler
	c.Next()
}
