package handler

import (
	"context"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/gin-gonic/gin"
)

// RegisterUser handles new user registration with email and password.
// Creates a new user account and company in a single transaction.
// Sends a verification email with a token link (valid for 30 minutes).
// User must verify email before account becomes active.
//
// Business rules:
// - Email must be unique (case-insensitive)
// - Password must pass validation (min length, complexity)
// - Terms and conditions must be accepted
// - Feature flags (geotechReport, pdfAnnotator) determine company capabilities
//
// Request: POST /api/auth/register
//
//	Body: {
//	  "company_name": "ACME Corp",
//	  "email": "user@acme.com",
//	  "full_name": "John Doe",
//	  "phone_number": "+1234567890",
//	  "password": "SecurePass123!",
//	  "accepted_terms": true,
//	  "geotech_report": true,
//	  "pdf_annotator": false
//	}
//
// Response: { "message": "Successfully Register User" }
func (handler *RoutesHandler) RegisterUser(c *gin.Context) {
	var userRequest dto.RegisterRequest

	// Bind JSON request body to DTO and validate required fields
	if !validations.BindAndValidate(c, &userRequest) {
		return
	}

	// User must explicitly accept terms and conditions
	if !userRequest.AcceptedTerms {
		c.JSON(http.StatusBadRequest, gin.H{"error": "You must accept the terms and conditions"})
		return
	}

	// Validate password meets security requirements
	if err := validations.ValidatePassword(userRequest.Password); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Create a context with timeout to prevent hanging requests
	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	// Register user with service which handles:
	// 1. Email uniqueness check
	// 2. Password bcrypt hashing
	// 3. User and Company creation in transaction
	// 4. Generation and sending of verification email
	err := handler.userService.Register(
		ctx,
		strings.ToLower(userRequest.Email), // Normalize email to lowercase
		userRequest.Password,
		userRequest.CompanyName,
		userRequest.PhoneNumber,
		userRequest.FullName,
		userRequest.GeotechReport,
		userRequest.PdfAnnotator,
	)
	if err != nil {
		log.Println("Error registering user:", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Return success message - client should prompt user to check email for verification link
	c.JSON(
		http.StatusOK, gin.H{
			"message": "Successfully Register User",
		},
	)
}
