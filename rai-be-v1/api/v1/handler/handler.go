// Package handler provides HTTP request handlers and route definitions.
// Handlers bind incoming HTTP requests to DTOs, validate them, call service methods,
// and return JSON responses. All handlers depend on services for business logic.
package handler

import (
	"github.com/Swetraj/golang-base/api/middleware"
	"github.com/Swetraj/golang-base/api/v1/session"
	"github.com/Swetraj/golang-base/internal/services"
	"github.com/Swetraj/golang-base/internal/ws"
	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
)

// BaseHandler provides common functionality for all handlers (e.g., validation).
type BaseHandler struct {
	validator *validator.Validate
}

// NewBaseHandler creates and returns a new BaseHandler with an initialized validator.
func NewBaseHandler() *BaseHandler {
	return &BaseHandler{
		validator: validator.New(),
	}
}

// RoutesHandler embeds BaseHandler and holds all service dependencies for HTTP handlers.
// It coordinates between HTTP layer and business logic services,
// and manages real-time communication via WebSocket and session store.
type RoutesHandler struct {
	*BaseHandler
	userService     services.UserService
	tokenService    services.VerificationService
	folderService   services.FolderService
	fileService     services.FileService
	designService   services.DesignService
	reportService   services.ReportService
	blogService     services.BlogService
	wsManager       *ws.Manager
	sessionStore    *session.SessionStore
	locationService services.LocationIQService
	paymentService  services.PaymentService
}

// NewHandler creates and returns a new RoutesHandler with all service dependencies.
func NewHandler(services *services.Services, wsManager *ws.Manager, sessionStore *session.SessionStore) *RoutesHandler {
	return &RoutesHandler{
		BaseHandler:     NewBaseHandler(),
		userService:     services.Auth,
		tokenService:    services.Token,
		folderService:   services.Folder,
		fileService:     services.File,
		designService:   services.Design,
		reportService:   services.Report,
		blogService:     services.Blog,
		wsManager:       wsManager,
		sessionStore:    sessionStore,
		locationService: services.Location,
		paymentService:  services.Payment,
	}
}

// RegisterRoutes registers all HTTP routes for the API with appropriate middleware.
// Route structure and middleware flow:
// 1. Public routes: WebSocket, Auth (login/register), Blog (read), Payment webhook
// 2. Protected routes: Auth change password, Admin, Project management (requires JWT)
// 3. Credit-restricted: Report generation and related operations (requires credits deduction)
//
// Middleware stack:
// - CORS: Applied globally at server level
// - RequireAuth: JWT validation and authentication (applied to most routes)
// - RequireAdmin: Authorization check for admin-only endpoints
// - RequireCredits: Checks user has available credits for expensive operations
//
// Authentication flow: JWT token in Authorization header (Bearer token)
// Token claims include: userId, email, isAdmin, feature flags (geotechReport, pdfAnnotator)
func (handler *RoutesHandler) RegisterRoutes(rg *gin.RouterGroup) {
	// WebSocket endpoint for real-time file review progress
	rg.GET("/ws", handler.InitSessionWS)

	// Authentication routes (public - no auth required)
	hg := rg.Group("/auth")
	{
		hg.POST("/login", handler.Login)
		hg.POST("/register", handler.RegisterUser)
		hg.POST("/forgot", handler.ForgotPassword)
		hg.POST("/reset", handler.ResetPwd)
		hg.POST("/verify", handler.VerifyUser)
		hg.GET("/me", handler.Me)
	}

	// Stripe webhook for payment notifications (no auth - Stripe calls this directly)
	// Important: Must NOT require authentication so Stripe can post notifications
	rg.POST("/payments/webhook", handler.HandleStripeWebhook)

	// Blog routes (public - readable by anyone)
	blogRoutes := rg.Group("/blog")
	{
		blogRoutes.GET("/media/:name", handler.ServeBlogImage)
		blogRoutes.GET("", handler.ListBlogs)
		blogRoutes.GET("/:id", handler.GetBlogByID)
	}

	// All subsequent routes require JWT authentication
	rg.Use(middleware.RequireAuth)

	// Password change requires authenticated user
	rg.POST("/auth/change", handler.ChangePassword)

	// Admin-only routes
	handler.RegisterAdminRoutes(rg)

	// Blog admin routes (admin-only - create/delete blogs)
	blogAdminRoutes := rg.Group("/blog")
	blogAdminRoutes.Use(middleware.RequireAdmin)
	{
		blogAdminRoutes.POST("", handler.CreateBlog)
		blogAdminRoutes.PATCH("/:id", handler.UpdateBlog)
		blogAdminRoutes.DELETE("/:id", handler.DeleteBlog)
	}

	// Payment routes (authenticated users only)
	paymentRoutes := rg.Group("/payments")
	paymentRoutes.Use(middleware.RequireAuth)
	{
		paymentRoutes.POST("/create-checkout", handler.CreateCheckoutSession)
	}

	// Project/Folder management routes (authenticated users)
	folderRoutes := rg.Group("/project")
	{
		folderRoutes.GET("", handler.GetAllFolders)
		folderRoutes.POST("", handler.CreateFolder)
		folderRoutes.GET("/:id", handler.GetFolderByID)
		folderRoutes.GET("/list/:id", handler.GetFilesByFolder)
	}

	// File upload and retrieval routes (authenticated users)
	fileRoutes := rg.Group("/file")
	{
		fileRoutes.POST("", handler.CreateFile)
		fileRoutes.GET("", handler.GetAllFiles)
		fileRoutes.GET("/:id", handler.GetFileByID)
	}

	// Design review routes (authenticated users)
	designRoutes := rg.Group("/design")
	{
		designRoutes.GET("", handler.ListDesignReview)
		designRoutes.POST("", handler.CreateDesignReview)
	}

	// Media serving routes for uploaded files
	media := rg.Group("/media")
	{
		media.GET("/:name", handler.ServeMediaFile)
	}
	reportRoutes := rg.Group("/report")
	reportRoutes.Use(middleware.RequireCredits)
	{
		reportRoutes.POST("/project", handler.CreateProject)
		reportRoutes.PATCH("/project/:id", handler.UpdateProject)
		reportRoutes.POST("/project/:id/topics", handler.CreateCustomTopic)
		reportRoutes.PUT("/project/:id/topics", handler.BulkUpdateTopics)
		reportRoutes.POST("/subtopic", handler.CreateSubTopic)
		reportRoutes.DELETE("/subtopic/:id", handler.DeleteSubTopic)
		reportRoutes.POST("/project/:id/generate-report", handler.GenerateReport)
		reportRoutes.PUT("/topic/:id/subtopics", handler.BulkUpdateSubTopics)
		reportRoutes.POST("/topic/:id/bulk-subtopics", handler.BulkReplaceSubTopics)
		reportRoutes.DELETE("/topic/:id", handler.DeleteTopic)
		reportRoutes.POST("/project/:id/assessment-requirements", handler.CreateAssessmentRequirement)
		reportRoutes.PATCH("/assessment-requirement/:id", handler.UpdateAssessmentRequirement)
		reportRoutes.DELETE("/assessment-requirement/:id", handler.DeleteAssessmentRequirement)
		reportRoutes.POST("/settings", handler.UpsertReportSettings)
		reportRoutes.POST("/project/:id/assessment-requirements/bulk", handler.BulkCreateAssessmentRequirements)
		reportRoutes.POST("/project/:id/topics/create-with-subtopics", handler.CreateTopicWithSubTopics)
		reportRoutes.POST("/writing-style", handler.GenerateWritingStyle)
	}

	reportRoutesWithNoCredits := rg.Group("/report")
	reportRoutesWithNoCredits.Use(middleware.RequireAuth)
	{
		reportRoutesWithNoCredits.GET("/project", handler.ListProjects)
		reportRoutesWithNoCredits.GET("/project/:id", handler.GetProject)
		reportRoutesWithNoCredits.GET("/project/:id/topics", handler.ListTopics)
		reportRoutesWithNoCredits.GET("/project/:id/report", handler.GetReport)
		reportRoutesWithNoCredits.GET("/project/:id/assessment-requirements", handler.GetAssessmentRequirements)
		reportRoutesWithNoCredits.GET("/uploads/:filename", handler.ServeProjectFile)
		reportRoutesWithNoCredits.GET("/settings", handler.GetReportSettings)
		reportRoutesWithNoCredits.GET("/report-settings/logo", handler.ServeReportLogo)
	}

	locationRoutes := rg.Group("/location")
	{
		locationRoutes.GET("/search", handler.SearchLocations) // GET /api/location/search?q=kathmandu
		locationRoutes.GET("/reverse", handler.ReverseGeocode) // GET /api/location/reverse?lat=27.7&lng=85.3
	}

}
