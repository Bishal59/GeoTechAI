package tests

import (
	"log"

	"github.com/Swetraj/golang-base/db/initializers"
	"github.com/Swetraj/golang-base/db/migrations"
	"github.com/golang-migrate/migrate/v4"
	"github.com/golang-migrate/migrate/v4/database/postgres"
	"github.com/golang-migrate/migrate/v4/source/iofs"
	"github.com/joho/godotenv"
)

// DatabaseRefresh runs fresh migration
func DatabaseRefresh() {
	// Load env
	err := godotenv.Load("../.env")
	if err != nil {
		log.Fatal("Error loading .env file")
	}

	// Connect DB
	initializers.ConnectDB()

	sqlDB, err := initializers.DB.DB()
	if err != nil {
		log.Fatalf("Failed to get DB instance: %v", err)
	}

	driver, err := postgres.WithInstance(sqlDB, &postgres.Config{})
	if err != nil {
		log.Fatalf("Could not create postgres driver: %v", err)
	}

	d, err := iofs.New(migrations.FS, ".")
	if err != nil {
		log.Fatalf("Could not create iofs driver: %v", err)
	}

	m, err := migrate.NewWithInstance(
		"iofs", d,
		"postgres", driver)
	if err != nil {
		log.Fatalf("Could not create migrate instance: %v", err)
	}

	// Drop all tables
	if err := m.Down(); err != nil && err != migrate.ErrNoChange {
		log.Printf("Down migration returned: %v", err)
	}

	// Migrate again
	if err := m.Up(); err != nil && err != migrate.ErrNoChange {
		log.Fatal("Migration failed:", err)
	}
}
