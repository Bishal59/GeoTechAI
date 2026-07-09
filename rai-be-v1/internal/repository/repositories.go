// Package repository provides data access layer abstractions.
// It defines interfaces for all repository types and implements factory pattern
// to inject repositories into the service layer. All repositories use GORM for database operations.
package repository

import (
	"gorm.io/gorm"
)

// Repositories holds all repository implementations for dependency injection.
// Each repository is responsible for a specific domain entity (User, File, Folder, etc.)
// and provides CRUD operations with queries optimized for business logic.
type Repositories struct {
	Auth   UserRepository
	Token  VerificationTokenRepository
	Folder FolderRepository
	File   FileRepository
	Design DesignRepository
	Report ReportRepository
	Blog   BlogRepository
}

// NewRepositories creates and returns a new Repositories instance with all implementations initialized.
// This factory function ensures consistent setup and makes it easy to swap implementations for testing.
func NewRepositories(db *gorm.DB) *Repositories {
	return &Repositories{
		Auth:   NewUserRepository(db),
		Token:  NewTokenRepository(db),
		Folder: NewFolderRepository(db),
		File:   NewFileRepository(db),
		Design: NewDesignRepository(db),
		Report: NewReportRepository(db),
		Blog:   NewBlogRepository(db),
	}
}
