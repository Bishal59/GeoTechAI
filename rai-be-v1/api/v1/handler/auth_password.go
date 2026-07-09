package handler

import (
	"context"
	"net/http"
	"os"
	"time"

	"github.com/Swetraj/golang-base/api/v1/dto"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

func (handler *RoutesHandler) ForgotPassword(c *gin.Context) {
	var req dto.ForgotPasswordRequest
	if !validations.BindAndValidate(c, &req) {
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	// Don't reveal whether email exists
	err := handler.userService.RequestPasswordReset(ctx, req.Email)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Unable to process request"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "If the account exists, a password reset link has been sent"})
}

func (handler *RoutesHandler) ChangePassword(c *gin.Context) {
	// Authenticate via cookie
	tokenString, err := c.Cookie("auth_token")
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "No Auth Token"})
		return
	}

	secret := os.Getenv("SECRET")
	token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, jwt.ErrTokenSignatureInvalid
		}
		return []byte(secret), nil
	})
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User is not authorized"})
		return
	}

	claims := token.Claims.(jwt.MapClaims)
	userIDf, ok := claims["userId"].(float64)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid Token"})
		return
	}

	userID := uint(userIDf)

	var req dto.ChangePasswordRequest
	if !validations.BindAndValidate(c, &req) {
		return
	}

	if err := validations.ValidatePassword(req.NewPassword); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	if err := handler.userService.ChangePassword(ctx, userID, req.CurrentPassword, req.NewPassword); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Password changed successfully"})
}
