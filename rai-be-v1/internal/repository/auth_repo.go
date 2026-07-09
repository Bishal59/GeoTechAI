// Package repository provides data access layer for database operations.
// Repositories encapsulate SQL/GORM queries and return domain models.
// All repository methods accept context for cancellation and timeout support.
package repository

import (
	"context"
	"fmt"
	"strings"

	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/pkg/pagination"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// userRepo implements UserRepository interface using GORM.
type userRepo struct {
	db *gorm.DB
}

// UserListFilter provides search and filtering options for user listing.
// Supports full-text search by email/role/provider and status filtering.
type UserListFilter struct {
	Search string // Search term (email, role, provider)
	Role   string // Filter by role ('user', 'admin')
	Status string // Filter by status ('active', 'inactive', 'banned')
}

// UserRepository defines data access operations for User model.
// Methods handle GORM queries, transactions, and data persistence.
type UserRepository interface {
	// CreateWithTX creates a new user and company atomically in a transaction.
	// Handles upsert of company by name to prevent duplicates.
	// Associates user with company after creation.
	CreateWithTX(ctx context.Context, user *model.User, companyName string, geotechReport bool, pdfAnnotator bool) error

	// Create persists a user record to database.
	Create(ctx context.Context, user *model.User) error

	// GetByEmail retrieves user by email with associated company (single query).
	// Returns empty User if not found (not an error).
	GetByEmail(ctx context.Context, email string) (*model.User, error)

	// GetById retrieves user by primary key with associated company.
	// Returns empty User if not found (not an error).
	GetById(ctx context.Context, id uint) (*model.User, error)

	// Update persists user changes to database.
	Update(ctx context.Context, user *model.User) error

	// AddCredits increases user's credit balance using atomic SQL operation.
	AddCredits(ctx context.Context, userID uint, amount int) error

	// DeductCredits decreases user's balance only if sufficient credits exist.
	// Prevents negative balance via WHERE clause (atomic operation).
	DeductCredits(ctx context.Context, userID uint, amount int) error

	// GetPaginatedUsers returns paginated, filtered, and sorted user list.
	// Supports search, role filter, status filter, and custom sorting.
	GetPaginatedUsers(ctx context.Context, filter UserListFilter, page, limit int, sortBy, sortOrder string) (pagination.PaginateResult, error)

	// UpdateWritingStyleProfile updates user's custom writing style preferences.
	// Used for customizing report generation output.
	UpdateWritingStyleProfile(ctx context.Context, userID uint, profile string) error
}

// VerificationTokenRepository defines operations for email/password reset tokens.
type VerificationTokenRepository interface {
	// Create persists a new verification token.
	Create(ctx context.Context, token *model.VerificationToken) error

	// GetByToken retrieves token by random token string.
	// Used for email verification and password reset link handling.
	GetByToken(ctx context.Context, token string) (*model.VerificationToken, error)

	// Update modifies token record (e.g., marking as used).
	Update(ctx context.Context, token *model.VerificationToken) error
}

// NewUserRepository creates a new UserRepository implementation.
func NewUserRepository(db *gorm.DB) UserRepository {
	return &userRepo{db: db}
}

// GetByEmail retrieves user by email with company data preloaded.
// Filters for IsActive=true users only (soft delete pattern).
func (u *userRepo) GetByEmail(ctx context.Context, email string) (*model.User, error) {
	var user model.User
	err := u.db.WithContext(ctx).Preload("Company").Where(
		&model.User{
			Email:    email,
			IsActive: true,
		},
	).First(&user).Error
	return &user, err
}

// GetById retrieves user by primary key with company data preloaded.
func (u *userRepo) GetById(ctx context.Context, id uint) (*model.User, error) {
	var user model.User
	err := u.db.WithContext(ctx).Preload("Company").Where("id=?", id).First(&user).Error
	return &user, err
}

// Create persists a user record.
func (u *userRepo) Create(ctx context.Context, user *model.User) error {
	return u.db.WithContext(ctx).Create(user).Error
}

// Update persists user changes using GORM Save.
func (u *userRepo) Update(ctx context.Context, user *model.User) error {
	return u.db.WithContext(ctx).Save(user).Error
}

// CreateWithTX creates user and company atomically using database transaction.
// Company upsert strategy:
// 1. If company with same name exists: update feature flags
// 2. If not exists: create new company
// 3. Then create user associated with company
//
// This prevents creating duplicate companies when multiple users from same organization register.
func (u *userRepo) CreateWithTX(ctx context.Context, user *model.User, companyName string, geotechReport bool, pdfAnnotator bool) error {
	return u.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		var company model.Company

		// Upsert company: insert or update on name conflict
		// Updates feature flags if company already exists
		if err := tx.
			Clauses(clause.OnConflict{
				Columns: []clause.Column{{Name: "name"}},
				DoUpdates: clause.Assignments(map[string]interface{}{
					"geotech_report": geotechReport,
					"pdf_annotator":  pdfAnnotator,
				}),
			}).
			Create(&model.Company{Name: companyName, GeotechReport: geotechReport, PdfAnnotator: pdfAnnotator}).Error; err != nil {
			return err
		}

		// Fetch company record (whether newly created or existing)
		if err := tx.Where("name = ?", companyName).First(&company).Error; err != nil {
			return err
		}

		// Associate user with company
		user.CompanyID = company.ID
		return tx.Create(user).Error
	})
}

// AddCredits increases user's credit balance atomically using SQL expression.
// SQL: UPDATE users SET credits = credits + amount WHERE id = userID
// Returns error if user not found.
func (u *userRepo) AddCredits(ctx context.Context, userID uint, amount int) error {
	result := u.db.WithContext(ctx).Model(&model.User{}).
		Where("id = ?", userID).
		Update("credits", gorm.Expr("credits + ?", amount))

	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("user not found")
	}
	return nil
}

// DeductCredits decreases user's credit balance atomically.
// SQL: UPDATE users SET credits = credits - amount WHERE id = userID AND credits >= amount
// Returns error if:
// - User not found
// - Insufficient credits (prevents negative balance)
func (u *userRepo) DeductCredits(ctx context.Context, userID uint, amount int) error {
	result := u.db.WithContext(ctx).Model(&model.User{}).
		Where("id = ? AND credits >= ?", userID, amount).
		Update("credits", gorm.Expr("credits - ?", amount))

	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		return fmt.Errorf("insufficient credits or user not found")
	}
	return nil
}

// GetPaginatedUsers retrieves paginated, filtered, and sorted user list.
// Supports multiple filter options and custom sorting with validation.
func (u *userRepo) GetPaginatedUsers(ctx context.Context, filter UserListFilter, page, limit int, sortBy, sortOrder string) (pagination.PaginateResult, error) {
	// Normalize pagination parameters (minimum 1, maximum 100)
	page = paginationPage(page)
	limit = paginationLimit(limit)

	// Whitelist allowed sort columns to prevent SQL injection
	allowedSortBy := map[string]string{
		"createdat": "created_at",
		"email":     "email",
		"credits":   "credits",
		"role":      "role",
	}

	// Map requested sort column to safe column name, default to created_at
	if mapped, ok := allowedSortBy[strings.ToLower(strings.ReplaceAll(sortBy, "-", ""))]; ok {
		sortBy = mapped
	} else {
		sortBy = "created_at"
	}

	// Normalize sort order (asc or desc)
	sortOrder = strings.ToLower(sortOrder)
	if sortOrder != "asc" {
		sortOrder = "desc"
	}

	// Build query with filters
	queryBuilder := func(db *gorm.DB) *gorm.DB {
		db = db.Preload("Company").Preload("Projects")
		
		// Full-text search on email, role, provider
		if filter.Search != "" {
			searchTerm := "%" + strings.ToLower(filter.Search) + "%"
			db = db.Where(
				"LOWER(email) LIKE ? OR LOWER(role) LIKE ? OR LOWER(provider) LIKE ?",
				searchTerm, searchTerm, searchTerm,
			)
		}

		// Filter by role
		if filter.Role != "" {
			if strings.EqualFold(filter.Role, "admin") {
				// Admin filter: either Role='admin' or IsAdmin flag
				db = db.Where("role = ? OR is_admin = ?", "admin", true)
			} else {
				db = db.Where("role = ?", strings.ToLower(filter.Role))
			}
		}

		// Filter by account status
		if filter.Status != "" {
			switch strings.ToLower(filter.Status) {
			case "active":
				db = db.Where("is_active = ?", true)
			case "inactive", "banned":
				db = db.Where("is_active = ?", false)
			}
		}

		return db.Order(sortBy + " " + sortOrder)
	}

	var users []model.User
	return pagination.Paginate[model.User, model.User](u.db.WithContext(ctx), page, limit, queryBuilder, &users, nil)
}

// Validation helpers for pagination parameters
func paginationPage(page int) int {
	if page < 1 {
		return 1
	}
	return page
}

func paginationLimit(limit int) int {
	if limit < 1 {
		return 20
	}
	if limit > 100 {
		return 100
	}
	return limit
}

// UpdateWritingStyleProfile updates user's writing style preferences.
func (u *userRepo) UpdateWritingStyleProfile(
	ctx context.Context,
	userID uint,
	profile string,
) error {
	return u.db.WithContext(ctx).
		Model(&model.User{}).
		Where("id = ?", userID).
		Update("writing_style_profile", profile).
		Error
}
