// Package middleware provides HTTP middleware functions for cross-cutting concerns
// like authentication, authorization, CORS, and credit checking.
package middleware

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/Swetraj/golang-base/db/initializers"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

// AuthUser represents authenticated user information extracted from JWT claims.
// This is set in the gin context during RequireAuth middleware execution.
type AuthUser struct {
	ID      uint   `json:"ID"`
	Email   string `json:"Email"`
	Role    string `json:"Role"`
	IsAdmin bool   `json:"IsAdmin"`
}

// RequireAuth is a middleware that validates JWT tokens and enforces authentication.
// It must be applied to protected routes to ensure only authenticated users can access them.
//
// Authentication flow:
// 1. Extracts Authorization header expecting "Bearer <token>" format
// 2. Parses and validates JWT signature using SECRET environment variable
// 3. Verifies token expiration time
// 4. Validates user still exists in database (handles deleted accounts)
// 5. Sets authenticated user info in gin context for use by handlers
//
// On authentication failure, returns 401 Unauthorized and aborts request processing.
// On success, sets gin context values:
// - "authUser": AuthUser struct with ID, Email, Role, IsAdmin
// - "tokenString": Original JWT token string for pass-through scenarios
func RequireAuth(c *gin.Context) {
	// Extract Authorization header
	authHeader := c.GetHeader("Authorization")
	if authHeader == "" {
		log.Println("empty")
		c.AbortWithStatus(http.StatusUnauthorized)
		return
	}

	// Parse Bearer token format: "Bearer <token>"
	tokenString := strings.TrimSpace(strings.TrimPrefix(authHeader, "Bearer "))

	// Parse and validate JWT signature
	token, err := jwt.Parse(
		tokenString, func(token *jwt.Token) (interface{}, error) {
			// Verify token uses HMAC signing method (prevent algorithm confusion attacks)
			if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
			}
			// Return secret key for signature verification
			return []byte(os.Getenv("SECRET")), nil
		},
	)

	// Token parsing or validation failed
	if err != nil || !token.Valid {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		c.Abort()
		return
	}

	// Extract and verify token claims
	if claims, ok := token.Claims.(jwt.MapClaims); ok && token.Valid {
		// Check token expiration time (Unix timestamp)
		if float64(time.Now().Unix()) > claims["exp"].(float64) {
			c.AbortWithStatus(http.StatusUnauthorized)
			return
		}

		// Extract userId from claims (stored as float64 from JWT)
		userIdFloat, ok := claims["userId"].(float64)
		if !ok {
			c.AbortWithStatusJSON(
				http.StatusUnauthorized, gin.H{
					"error": "Invalid token claims",
				},
			)
			return
		}

		userId := uint(userIdFloat)

		// Verify user still exists in database (handles account deletion)
		var user model.User
		initializers.DB.Find(&user, userId)

		if user.ID == 0 {
			c.AbortWithStatusJSON(
				http.StatusUnauthorized, gin.H{
					"error": "Unauthorized",
				},
			)
			return
		}

		// Set authenticated user information in context for handlers to access
		authUser := AuthUser{
			ID:      user.ID,
			Email:   user.Email,
			Role:    user.Role,
			IsAdmin: user.IsAdmin,
		}

		c.Set("authUser", authUser)
		c.Set("tokenString", tokenString)

		// Continue to next handler in chain
		c.Next()
	} else {
		c.AbortWithStatus(http.StatusUnauthorized)
	}
}
