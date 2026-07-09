package main

import (
	"context"
	"time"

	"github.com/Swetraj/golang-base/db/initializers"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/repository"
	"golang.org/x/crypto/bcrypt"
)

func SeedUsers() {
	repositories := repository.NewRepositories(initializers.DB)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	hashPassword, _ := bcrypt.GenerateFromPassword([]byte("admin@123"), 10)

	repositories.Auth.CreateWithTX(ctx, &model.User{
		FullName:     "Admin User",
		Email:        "admin@admin.com",
		PasswordHash: string(hashPassword),
		IsVerified:   true,
		IsActive:     true,
		IsAdmin:      true,
		Role:         "admin",
	},
		"Admin Company",
		true,
		true,
	)

}
