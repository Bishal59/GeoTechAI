package handler

import (
	"context"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

// Login handles user authentication with email and password.
// Returns a JWT token and user info on successful authentication.
// The JWT token is valid for 30 days and includes user ID, email, and feature flags.
// Token is set as a secure, httpOnly cookie and returned in response body.
//
// Request: POST /api/auth/login
// Body: { "email": "user@example.com", "password": "password123" }
// Response: { "token": "jwt_token_string", "user": { "id": 1, "email": "user@example.com", "is_active": true } }
func (handler *RoutesHandler) Login(c *gin.Context) {
	var userRequest dto.LoginRequest

	// Bind JSON request body to DTO and validate required fields
	if !validations.BindAndValidate(c, &userRequest) {
		return
	}

	// Create a context with timeout to prevent hanging requests
	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	// Authenticate user by checking email and bcrypt password hash
	user, err := handler.userService.Login(ctx, strings.ToLower(userRequest.Email), userRequest.Password)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Map user model to login response DTO (excludes sensitive fields)
	userResponse := dto.LoginResponseDTO(user)

	// Create JWT token signed with SECRET environment variable
	tknString, err := handler.createJWT(user.ID, strings.ToLower(userRequest.Email), user.IsAdmin, user.GeotechReport, user.PdfAnnotator)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Unable to authorize user"})
		return
	}

	// Set JWT as secure httpOnly cookie (can't be accessed by JavaScript)
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(
		"auth_token",
		tknString,
		3600*24*30, // 30 days in seconds
		"",
		"",
		false,
		true, // httpOnly flag - prevents XSS attacks
	)

	// Return JWT token and user info in response body for API clients
	c.JSON(
		http.StatusOK,
		gin.H{
			"token": tknString,
			"user":  userResponse,
		},
	)
}

// createJWT generates a signed JWT token with user claims.
// Token includes user ID, email, admin status, and feature flags.
// Token expires in 30 days and is signed with the SECRET environment variable.
//
// Claims included in token:
// - userId: User database ID for authorization middleware
// - email: User email address
// - isAdmin: Whether user has admin privileges
// - geotechReport: Feature flag for geotechnical report generation
// - pdfAnnotator: Feature flag for PDF annotation tool
// - exp: Unix timestamp of expiration time (30 days from now)
func (handler *RoutesHandler) createJWT(
	id uint,
	email string,
	isAdmin bool,
	geotechReport bool,
	pdfAnnotator bool,
) (string, error) {
	// Create JWT with HMAC SHA256 signing method
	token := jwt.NewWithClaims(
		jwt.SigningMethodHS256, jwt.MapClaims{
			"userId":        id,
			"email":         email,
			"isAdmin":       isAdmin,
			"geotechReport": geotechReport,
			"pdfAnnotator":  pdfAnnotator,
			"exp":           time.Now().Add(time.Hour * 24 * 30).Unix(),
		},
	)
	// Sign token with SECRET from environment (must be kept secure)
	return token.SignedString([]byte(os.Getenv("SECRET")))
}
