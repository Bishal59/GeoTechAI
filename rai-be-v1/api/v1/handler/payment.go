package handler

import (
	"fmt"
	"io"
	"net/http"

	"github.com/Swetraj/golang-base/api/middleware"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/gin-gonic/gin"
)

type CreateCheckoutRequest struct {
	CreditAmount int `json:"credit_amount" validate:"required,min=1,max=10000"`
}

func (h *RoutesHandler) CreateCheckoutSession(c *gin.Context) {
	var req CreateCheckoutRequest
	if !validations.BindAndValidate(c, &req) {
		return
	}

	user, exists := c.Get("authUser")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	authUser := user.(middleware.AuthUser)
	userID := authUser.ID

	url, err := h.paymentService.CreateCheckoutSession(c.Request.Context(), userID, req.CreditAmount)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create checkout session"})
		return
	}
	fmt.Println("this is the url", url)

	c.JSON(http.StatusOK, gin.H{"checkout_url": url})
}

func (h *RoutesHandler) HandleStripeWebhook(c *gin.Context) {
	// Must read raw body for Stripe signature verification — do NOT bind as JSON
	payload, err := io.ReadAll(c.Request.Body)
	if err != nil {
		fmt.Printf("Error reading webhook body: %v\n", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": "failed to read request body"})
		return
	}

	signature := c.GetHeader("Stripe-Signature")
	if signature == "" {
		fmt.Println("Missing Stripe signature")
		c.JSON(http.StatusBadRequest, gin.H{"error": "missing stripe signature"})
		return
	}

	if err := h.paymentService.HandleWebhook(c.Request.Context(), payload, signature); err != nil {
		// Return 400 so Stripe retries the webhook
		fmt.Printf("Error handling webhook: %v\n", err)
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Always return 200 to acknowledge receipt
	c.JSON(http.StatusOK, gin.H{"received": true})
}
