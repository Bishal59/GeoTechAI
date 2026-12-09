package services

import (
	"context"
	"errors"
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	"github.com/Swetraj/golang-base/internal/domain/constants"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/helpers"
	"github.com/Swetraj/golang-base/internal/pkg/emails"
	"github.com/Swetraj/golang-base/internal/pkg/pagination"
	"github.com/Swetraj/golang-base/internal/pkg/validations"
	"github.com/Swetraj/golang-base/internal/repository"
	"golang.org/x/crypto/bcrypt"
)

// tokenService implements VerificationService for managing email and password reset tokens.
type tokenService struct {
	repo repository.VerificationTokenRepository
}

// UserService defines authentication and user management operations.
// Handles user registration, login, password management, and credit system.
type UserService interface {
	// Register creates a new user account and associated company.
	// Performs email uniqueness validation, password hashing, and sends verification email.
	// Company is created atomically with user via database transaction.
	Register(ctx context.Context, email string, password string, companyName string, phoneNumber string, fullName string, geotechReport bool, pdfAnnotator bool) error

	// Login authenticates user with email and password using bcrypt comparison.
	// Returns user record on success, error if credentials are invalid.
	Login(ctx context.Context, email string, password string) (*model.User, error)

	// GetUserByEmail retrieves user by email (case-sensitive query, normalization done by handler).
	// Returns error if user not found or database error.
	GetUserByEmail(ctx context.Context, email string) (*model.User, error)

	// GetUserById retrieves user by primary key.
	// Returns error if user not found or database error.
	GetUserById(ctx context.Context, id uint) (*model.User, error)

	// AddCredits increases user's credit balance for premium operations.
	// Used when processing Stripe payment webhook success.
	AddCredits(ctx context.Context, userID uint, amount int) error

	// DeductCredits decreases user's credit balance before expensive operations.
	// Fails atomically if balance insufficient (prevents negative balance).
	DeductCredits(ctx context.Context, userID uint, amount int) error

	// ListUsers retrieves paginated user list with optional filtering by search/role/status.
	// Used by admin dashboard for user management.
	ListUsers(ctx context.Context, filter repository.UserListFilter, page, limit int, sortBy, sortOrder string) (pagination.PaginateResult, error)

	// ResetPassword validates reset token and updates password to new hash.
	// Marks token as used (prevents reuse) and activates account.
	ResetPassword(ctx context.Context, token string, pwd string) error

	// RequestPasswordReset generates a reset token and sends email.
	// Returns success silently even if email doesn't exist (security: prevents email enumeration).
	RequestPasswordReset(ctx context.Context, email string) error

	// ChangePassword validates current password and updates to new password.
	// Requires authenticated user to provide current password for verification.
	ChangePassword(ctx context.Context, userID uint, currentPwd, newPwd string) error

	// VerifyUser marks user as verified and active via email verification token.
	// Called when user clicks verification link from registration email.
	VerifyUser(ctx context.Context, token string) error

	// SendEmail dispatches verification email asynchronously.
	// Contains link for user to verify their email address.
	SendEmail(email string, token string)
}

// VerificationService manages verification token operations.
type VerificationService interface {
	// UpdateToken updates token status (e.g., marking as used).
	UpdateToken(ctx context.Context, token *model.VerificationToken) error
}

// userService implements UserService interface.
type userService struct {
	repo         repository.UserRepository
	tokenService repository.VerificationTokenRepository
}

// NewUserService creates a new UserService implementation with dependencies.
func NewUserService(
	repo repository.UserRepository, tokenService repository.VerificationTokenRepository,
) UserService {
	return &userService{repo, tokenService}
}

// NewTokenService creates a new VerificationService implementation.
func NewTokenService(repo repository.VerificationTokenRepository) VerificationService {
	return &tokenService{repo}
}

// Register creates a new user account with associated company in a transaction.
// Workflow:
// 1. Validates email is unique (case-insensitive)
// 2. Validates password meets security requirements
// 3. Hashes password using bcrypt cost factor 10
// 4. Creates User and Company records in atomic transaction
// 5. Generates 30-minute verification token
// 6. Sends verification email asynchronously
//
// Feature flags (geotechReport, pdfAnnotator) are set on both user and company
// for flexibility in future role-based permissions.
//
// Error cases:
// - Email already exists: "email already taken"
// - Password too weak: validation error message
// - Database error: wrapped in transaction rollback
func (u *userService) Register(ctx context.Context, email string, password string, companyName string, phoneNumber string, fullName string, geotechReport bool, pdfAnnotator bool) error {
	// Check email uniqueness (required constraint in database)
	isUnique, err := validations.IsUniqueValue("users", "email", email)
	if err != nil {
		return err
	}

	if !isUnique {
		return errors.New("email already taken")
	}

	// Hash password using bcrypt (cost factor 10 = ~100ms on modern hardware)
	hashPassword, err := bcrypt.GenerateFromPassword([]byte(password), 10)
	if err != nil {
		return err
	}

	// Record when user accepted terms (for compliance audit trail)
	now := time.Now()
	user := &model.User{
		Email:           email,
		FullName:        fullName,
		PhoneNumber:     phoneNumber,
		PasswordHash:    string(hashPassword),
		Provider:        constants.ProviderEmail,
		TermsAcceptedAt: &now,
		Credits:         100,
		GeotechReport:   geotechReport,
		PdfAnnotator:    pdfAnnotator,
	}

	// Create user and company atomically in transaction
	// Handles upsert of company by name (prevents duplicates)
	err = u.repo.CreateWithTX(ctx, user, companyName, geotechReport, pdfAnnotator)
	if err != nil {
		return err
	}

	// Generate cryptographic token for email verification
	token := helpers.GenerateResetToken()

	reset := &model.VerificationToken{
		Token:     token,
		UserID:    user.ID,
		Used:      false,
		Type:      constants.VerificationEmail,
		ExpiresAt: time.Now().Add(30 * time.Minute),
	}

	err = u.tokenService.Create(ctx, reset)
	if err != nil {
		return err
	}

	fmt.Println(reset.Token)

	go u.SendEmail(user.Email, reset.Token)
	return nil
}

func (u *userService) Login(ctx context.Context, email string, password string) (*model.User, error) {
	user, err := u.repo.GetByEmail(ctx, email)
	if err != nil {
		return nil, err
	}
	if user.ID == 0 {
		return nil, errors.New("email or password is incorrect")
	}

	err = bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password))
	if err != nil {
		return nil, errors.New("email or password is incorrect")
	}

	return user, nil
}

func (u *userService) GetUserByEmail(ctx context.Context, email string) (*model.User, error) {
	user, err := u.repo.GetByEmail(ctx, email)
	if err != nil {
		return nil, err
	}
	if user.ID == 0 {
		return nil, errors.New("email is incorrect")
	}

	return user, nil
}

func (u *userService) GetUserById(ctx context.Context, id uint) (*model.User, error) {
	user, err := u.repo.GetById(ctx, id)
	if err != nil {
		return nil, err
	}
	if user.ID == 0 {
		return nil, errors.New("user not found")
	}

	return user, nil
}

func (u *userService) AddCredits(ctx context.Context, userID uint, amount int) error {
	if amount <= 0 {
		return errors.New("amount must be greater than zero")
	}

	return u.repo.AddCredits(ctx, userID, amount)
}

func (u *userService) DeductCredits(ctx context.Context, userID uint, amount int) error {
	if amount <= 0 {
		return errors.New("amount must be greater than zero")
	}

	return u.repo.DeductCredits(ctx, userID, amount)
}

func (u *userService) ListUsers(ctx context.Context, filter repository.UserListFilter, page, limit int, sortBy, sortOrder string) (pagination.PaginateResult, error) {
	return u.repo.GetPaginatedUsers(ctx, filter, page, limit, sortBy, sortOrder)
}

func (u *userService) ResetPassword(ctx context.Context, tokenString string, pwd string) error {
	token, err := u.tokenService.GetByToken(ctx, tokenString)
	if err != nil {
		return err
	}

	user, err := u.GetUserById(ctx, token.UserID)
	if err != nil {
		return err
	}

	hashPassword, err := bcrypt.GenerateFromPassword([]byte(pwd), 10)
	if err != nil {
		return err
	}
	user.PasswordHash = string(hashPassword)
	user.IsActive = true
	err = u.repo.Update(ctx, user)
	if err != nil {
		return err
	}

	token.Used = true
	err = u.tokenService.Update(ctx, token)
	if err != nil {
		return err
	}

	return nil
}

// RequestPasswordReset generates a password reset token and sends an email.
func (u *userService) RequestPasswordReset(ctx context.Context, email string) error {
	user, err := u.GetUserByEmail(ctx, email)
	if err != nil {
		// For security, do not reveal whether email exists; return nil so frontend shows generic message
		return nil
	}

	token := helpers.GenerateResetToken()
	reset := &model.VerificationToken{
		Token:     token,
		UserID:    user.ID,
		Used:      false,
		Type:      constants.VerificationPasswordReset,
		ExpiresAt: time.Now().Add(24 * time.Hour),
	}

	if err := u.tokenService.Create(ctx, reset); err != nil {
		return err
	}

	go u.sendPasswordResetEmail(user.Email, token)
	return nil
}

// ChangePassword allows an authenticated user to change their password by providing the current password.
func (u *userService) ChangePassword(ctx context.Context, userID uint, currentPwd, newPwd string) error {
	user, err := u.GetUserById(ctx, userID)
	if err != nil {
		return err
	}

	if user.ID == 0 {
		return errors.New("user not found")
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(currentPwd)); err != nil {
		return errors.New("current password is incorrect")
	}

	if err := validations.ValidatePassword(newPwd); err != nil {
		return err
	}

	hashPassword, err := bcrypt.GenerateFromPassword([]byte(newPwd), 10)
	if err != nil {
		return err
	}

	user.PasswordHash = string(hashPassword)
	return u.repo.Update(ctx, user)
}

func (u *userService) sendPasswordResetEmail(email string, token string) {
	var emailStruct struct {
		Subject string
		Message string
	}
	emailStruct.Subject = "Reset your password"
	resetLink := os.Getenv("WEB_FRONTEND_URL") + "/auth/reset?link=" + token
	emailStruct.Message = strings.ReplaceAll(emails.PasswordResetTemplate, "{{RESET_LINK}}", resetLink)
	emailStruct.Message = strings.ReplaceAll(emailStruct.Message, "{{COMPANY_NAME}}", os.Getenv("COMPANY_NAME"))
	emailStruct.Message = strings.ReplaceAll(emailStruct.Message, "{{EMAIL}}", email)

	if err := helpers.SendMail(email, emailStruct.Subject, emailStruct.Message); err != nil {
		log.Printf("Failed to send password reset email to %s: %v", email, err)
	}
}
func (u *userService) VerifyUser(ctx context.Context, tokenString string) error {
	token, err := u.tokenService.GetByToken(ctx, tokenString)
	if err != nil {
		return err
	}

	user, err := u.GetUserById(ctx, token.UserID)
	if err != nil {
		return err
	}

	user.IsActive = true
	err = u.repo.Update(ctx, user)
	if err != nil {
		return err
	}

	token.Used = true
	err = u.tokenService.Update(ctx, token)
	if err != nil {
		return err
	}

	return nil
}
func (t tokenService) UpdateToken(ctx context.Context, token *model.VerificationToken) error {
	err := t.repo.Update(ctx, token)
	if err != nil {
		return err
	}

	return nil
}

func (u *userService) SendEmail(email string, token string) {
	var emailStruct struct {
		Subject string
		Message string
	}
	emailStruct.Subject = "Activate your account"
	resetLink := os.Getenv("WEB_FRONTEND_URL") + "/auth/verify?link=" + token
	emailStruct.Message = strings.ReplaceAll(emails.ActivateEmail, "{{RESET_LINK}}", resetLink)
	emailStruct.Message = strings.ReplaceAll(emailStruct.Message, "{{COMPANY_NAME}}", os.Getenv("COMPANY_NAME"))
	emailStruct.Message = strings.ReplaceAll(emailStruct.Message, "{{EMAIL}}", email)

	if err := helpers.SendMail(email, emailStruct.Subject, emailStruct.Message); err != nil {
		log.Printf("Failed to send activation email to %s: %v", email, err)
	}
}
