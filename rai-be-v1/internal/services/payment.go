package services

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"strconv"

	"github.com/Swetraj/golang-base/internal/repository"
	"github.com/stripe/stripe-go/v81"
	"github.com/stripe/stripe-go/v81/checkout/session"
	"github.com/stripe/stripe-go/v81/webhook"
)

type PaymentService interface {
	CreateCheckoutSession(ctx context.Context, userID uint, creditAmount int) (string, error)
	HandleWebhook(ctx context.Context, payload []byte, signature string) error
}

type paymentService struct {
	userRepo repository.UserRepository
}

func NewPaymentService(userRepo repository.UserRepository) PaymentService {
	stripe.Key = os.Getenv("STRIPE_SECRET_KEY")
	return &paymentService{userRepo: userRepo}
}

func (s *paymentService) CreateCheckoutSession(ctx context.Context, userID uint, creditAmount int) (string, error) {
	// 1 credit = $1 (amount in cents, so creditAmount * 100)
	unitAmount := int64(creditAmount * 100)

	params := &stripe.CheckoutSessionParams{
		PaymentMethodTypes: stripe.StringSlice([]string{"card"}),
		LineItems: []*stripe.CheckoutSessionLineItemParams{
			{
				PriceData: &stripe.CheckoutSessionLineItemPriceDataParams{
					Currency: stripe.String("usd"),
					ProductData: &stripe.CheckoutSessionLineItemPriceDataProductDataParams{
						Name:        stripe.String(fmt.Sprintf("%d Report Credits", creditAmount)),
						Description: stripe.String(fmt.Sprintf("Purchase %d credits for report generation", creditAmount)),
					},
					UnitAmount: stripe.Int64(unitAmount),
				},
				Quantity: stripe.Int64(1),
			},
		},
		Mode:       stripe.String(string(stripe.CheckoutSessionModePayment)),
		SuccessURL: stripe.String(os.Getenv("WEB_FRONTEND_URL") + "/payment/success"),
		CancelURL:  stripe.String(os.Getenv("WEB_FRONTEND_URL") + "/payment/cancel"),
		Metadata: map[string]string{
			"user_id":       fmt.Sprintf("%d", userID),
			"credit_amount": fmt.Sprintf("%d", creditAmount),
		},
		InvoiceCreation: &stripe.CheckoutSessionInvoiceCreationParams{
			Enabled: stripe.Bool(true),
		},
	}

	sess, err := session.New(params)
	if err != nil {
		return "", fmt.Errorf("creating stripe checkout session: %w", err)
	}

	return sess.URL, nil
}

func (s *paymentService) HandleWebhook(ctx context.Context, payload []byte, signature string) error {
	webhookSecret := os.Getenv("STRIPE_WEBHOOK_SECRET")

	event, err := webhook.ConstructEventWithOptions(payload, signature, webhookSecret,
		webhook.ConstructEventOptions{
			IgnoreAPIVersionMismatch: true,
		},
	)
	if err != nil {
		return fmt.Errorf("verifying webhook signature: %w", err)
	}

	switch event.Type {
	case "checkout.session.completed":
		return s.handleCheckoutComplete(ctx, event)
	default:
		return nil
	}
}

func (s *paymentService) handleCheckoutComplete(ctx context.Context, event stripe.Event) error {
	var sess stripe.CheckoutSession
	if err := json.Unmarshal(event.Data.Raw, &sess); err != nil {
		return fmt.Errorf("parsing checkout session: %w", err)
	}

	// Only process fully paid sessions
	if sess.PaymentStatus != stripe.CheckoutSessionPaymentStatusPaid {
		return nil
	}

	userIDStr, ok := sess.Metadata["user_id"]
	if !ok {
		return fmt.Errorf("missing user_id in session metadata")
	}

	creditAmountStr, ok := sess.Metadata["credit_amount"]
	if !ok {
		return fmt.Errorf("missing credit_amount in session metadata")
	}

	userID, err := strconv.ParseUint(userIDStr, 10, 32)
	if err != nil {
		return fmt.Errorf("parsing user_id: %w", err)
	}

	creditAmount, err := strconv.Atoi(creditAmountStr)
	if err != nil {
		return fmt.Errorf("parsing credit_amount: %w", err)
	}

	if err := s.userRepo.AddCredits(ctx, uint(userID), creditAmount); err != nil {
		return fmt.Errorf("adding credits to user %d: %w", userID, err)
	}

	return nil
}
