// Package main contains the server startup and configuration logic.
package main

import (
	"log"
	"os"

	"github.com/Swetraj/golang-base/api/middleware"
	handler2 "github.com/Swetraj/golang-base/api/v1/handler"
	"github.com/Swetraj/golang-base/api/v1/session"
	grpcclient "github.com/Swetraj/golang-base/cmd/grpc_client"
	"github.com/Swetraj/golang-base/db/initializers"
	_ "github.com/Swetraj/golang-base/docs"
	"github.com/Swetraj/golang-base/internal/repository"
	services2 "github.com/Swetraj/golang-base/internal/services"
	"github.com/Swetraj/golang-base/internal/ws"
	"github.com/gin-gonic/gin"
	swaggerFiles "github.com/swaggo/files"
	ginSwagger "github.com/swaggo/gin-swagger"
)

// SetupApp initializes and configures the Gin HTTP server with all dependencies.
// It performs the following setup steps:
// 1. Initializes repositories for data access (User, File, Folder, etc.)
// 2. Creates service layer with business logic and external API integrations
// 3. Sets up gRPC client for document processing (OpenAI/Claude)
// 4. Configures WebSocket manager for real-time updates during file review
// 5. Registers all HTTP routes with appropriate middleware (CORS, auth, credits)
// 6. Enables Swagger API documentation
// Returns a configured Gin engine ready to accept HTTP requests.
func SetupApp() *gin.Engine {
	db := initializers.DB

	// Initialize gRPC client for AI document processing
	// Connects to local gRPC server (e.g., ChatGPT service) on port 50051
	log.Println("[DEBUG] Initializing GRPCC")
	// g, err := grpcclient.NewGRPCClient("localhost:50051")
	grpcAddr := os.Getenv("GRPC_ADDR")
	if grpcAddr == "" {
		grpcAddr = "localhost:50051"
	}

	g, err := grpcclient.NewGRPCClient(grpcAddr)
	if err != nil {
		log.Fatal("unable to create grpc client")
	}
	// Initialize WebSocket manager for real-time file review progress updates
	log.Println("[DEBUG] Initializing WS")
	wsManager := ws.NewManager()
	// Session store maintains WebSocket session state for long-running operations
	sessionStore := session.NewSessionStore()

	// Initialize all repository implementations (User, File, Folder, Design, Report, Blog)
	repositories := repository.NewRepositories(db)
	// Initialize all service implementations with repositories and external clients
	services := services2.NewServices(repositories, g, wsManager)
	// Create handler that binds services to HTTP routes
	handler := handler2.NewHandler(services, wsManager, sessionStore)

	// Configure Gin server
	r := gin.Default()
	// Apply CORS middleware to allow cross-origin requests from frontend
	r.Use(middleware.CORSMiddleware())
	// Set max upload file size to 100MB
	r.MaxMultipartMemory = 100 << 20
	// Mount Swagger UI for API documentation (available at /swagger/index.html)
	r.GET("/swagger/*any", ginSwagger.WrapHandler(swaggerFiles.Handler))
	// Register all routes under /api prefix
	api := r.Group("/api")
	handler.RegisterRoutes(api)
	return r
}
