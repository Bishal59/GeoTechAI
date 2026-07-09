package middleware

import "github.com/gin-gonic/gin"

// CORSMiddleware configures Cross-Origin Resource Sharing (CORS) for the API.
// CORS allows frontend applications from different origins to make requests to this backend.
//
// Current configuration:
// - Allowed origins: localhost:3000 (development and testing)
// - Credentials: Enabled (allows cookies and auth headers)
// - Allowed methods: GET, POST, PUT, DELETE, PATCH, OPTIONS
// - Allowed headers: Standard HTTP headers plus Authorization for JWT tokens
//
// Security notes:
// - Whitelist only trusted origins in production
// - Use environment variables for origin configuration in different environments
// - Credentials=true with wildcard origins (*) is a security risk
//
// IMPORTANT: This middleware only processes CORS for whitelisted origins.
// Requests from non-whitelisted origins receive no CORS headers and fail at browser level.
func CORSMiddleware() gin.HandlerFunc {
	// Map of allowed origins for quick lookup (O(1) access)
	allowedOrigins := map[string]bool{
		"http://localhost:3000": true,
		"http://127.0.0.1:3000": true,
	}

	return func(c *gin.Context) {
		// Get the Origin header from the request
		origin := c.Request.Header.Get("Origin")

		// Only set CORS headers if origin is in whitelist
		if allowedOrigins[origin] {
			// Echo back the requesting origin (security: only whitelisted origins reach here)
			c.Writer.Header().Set("Access-Control-Allow-Origin", origin)
			// Allow credentials (cookies, auth headers) in cross-origin requests
			c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
			// List all headers that can be sent in actual requests
			c.Writer.Header().Set(
				"Access-Control-Allow-Headers",
				"Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With",
			)
			// List all HTTP methods allowed from other origins
			c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE, PATCH")
		}

		// Handle preflight requests (OPTIONS method)
		// Browsers send OPTIONS before actual requests that modify data (POST, PUT, DELETE)
		if c.Request.Method == "OPTIONS" {
			// Return 204 No Content for successful preflight
			c.AbortWithStatus(204)
			return
		}

		// Continue to next handler
		c.Next()
	}
}
