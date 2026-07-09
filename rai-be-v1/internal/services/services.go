// Package services provides the business logic layer.
// Services implement core application logic, coordinate between repositories and external APIs,
// and handle cross-cutting concerns like transactions, validation, and error handling.
// Services depend on repositories for data access and external clients (gRPC, Stripe, etc.)
// for third-party integrations.
package services

import (
	"os"

	grpcclient "github.com/Swetraj/golang-base/cmd/grpc_client"
	"github.com/Swetraj/golang-base/internal/repository"
	"github.com/Swetraj/golang-base/internal/ws"
)

// Services holds all service implementations for dependency injection.
// Each service encapsulates business logic for a specific domain area
// and coordinates database operations, external API calls, and cross-domain workflows.
type Services struct {
	Auth     UserService
	Token    VerificationService
	Folder   FolderService
	File     FileService
	Design   DesignService
	Report   ReportService
	Blog     BlogService
	Location LocationIQService
	Payment  PaymentService
}

// NewServices creates and returns a new Services instance with all implementations initialized.
// It wires up all dependencies: repositories, gRPC client, and WebSocket manager.
// This factory function is called during server startup in SetupApp().
func NewServices(repos *repository.Repositories, g *grpcclient.Client, ws *ws.Manager) *Services {
	return &Services{
		Auth:     NewUserService(repos.Auth, repos.Token),
		Token:    NewTokenService(repos.Token),
		Folder:   NewFolderService(repos.Folder, repos.Auth),
		File:     NewFileService(repos.File, repos.Auth, repos.Folder, g, ws),
		Design:   NewDesignService(repos.Design, g),
		Report:   NewReportService(repos.Report, repos.Auth, g, ws),
		Blog:     NewBlogService(repos.Blog),
		Location: NewLocationIQService(os.Getenv("LOCATIONIQ_API_KEY")),
		Payment:  NewPaymentService(repos.Auth),
	}
}
