// Package main is the entry point for the Geotech AI Backend server.
// This application provides a REST API for document management, AI-powered analysis,
// geotechnical report generation, and user authentication with credit-based billing.
// It integrates with PostgreSQL, OpenAI, Claude, Stripe, and other external services.
package main

import (
	"github.com/Swetraj/golang-base/config"
	"github.com/Swetraj/golang-base/db/initializers"
)

func init() {
	// LoadEnvVariables reads configuration from .env file
	config.LoadEnvVariables()
	// ConnectDB initializes the PostgreSQL database connection
	initializers.ConnectDB()
}

func main() {
	// SetupApp initializes all dependencies (repositories, services, handlers)
	// and configures the Gin HTTP server with routes, middleware, and WebSocket handlers
	r := SetupApp()
	// Run starts the Gin server on the port configured in environment (default: 4000)
	err := r.Run()
	if err != nil {
		return
	}
}
