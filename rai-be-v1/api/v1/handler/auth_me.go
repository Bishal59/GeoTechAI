package handler

import (
	"context"
	"net/http"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

func (handler *RoutesHandler) Me(c *gin.Context) {

	tokenString, err := c.Cookie("auth_token")
	if err != nil {
		c.JSON(
			http.StatusUnauthorized, gin.H{
				"error": "No Auth Token",
			},
		)
		return
	}

	secret := os.Getenv("SECRET")
	token, err := jwt.Parse(
		tokenString, func(token *jwt.Token) (interface{}, error) {
			if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, jwt.ErrTokenSignatureInvalid
			}
			return []byte(secret), nil
		},
	)
	if err != nil {
		c.JSON(
			http.StatusUnauthorized, gin.H{
				"error": "User is not authorized",
			},
		)
		return
	}
	claims := token.Claims.(jwt.MapClaims)
	userID, ok := claims["userId"].(float64)
	if !ok {
		c.JSON(
			http.StatusUnauthorized, gin.H{
				"error": "Invalid Token",
			},
		)
		return
	}

	uint64Id := uint64(userID)

	ctx, cancel := context.WithTimeout(c.Request.Context(), 10*time.Second)
	defer cancel()

	user, err := handler.userService.GetUserById(ctx, uint(uint64Id))

	if err != nil {
		c.JSON(
			http.StatusUnauthorized, gin.H{
				"error": "User is not authorized",
			},
		)
		return
	}

	companyName := ""
	if user.Company.ID > 0 {
		companyName = user.Company.Name
	}

	c.JSON(
		http.StatusOK, gin.H{
			"user": gin.H{
				"id":           user.ID,
				"email":        user.Email,
				"full_name":    user.FullName,
				"phone_number": user.PhoneNumber,
				"company_name": companyName,
				"created_at":   user.CreatedAt,
				"credits":      user.Credits,
			},
		},
	)
}
