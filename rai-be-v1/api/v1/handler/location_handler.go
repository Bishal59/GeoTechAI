package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
)

// SearchLocations handles GET /api/location/search?q=kathmandu
// Called by the frontend as the user types — frontend must debounce by 300-400ms.
func (h *RoutesHandler) SearchLocations(c *gin.Context) {
	query := c.Query("q")
	if query == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "query parameter 'q' is required"})
		return
	}
	// skip single characters to avoid burning rate limit
	if len(query) < 2 {
		c.JSON(http.StatusOK, gin.H{"results": []interface{}{}})
		return
	}

	results, err := h.locationService.Autocomplete(query)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"results": results})
}

// ReverseGeocode handles GET /api/location/reverse?lat=27.717&lng=85.324
// Optional — use if user drops a pin on a map and you need the address back.
func (h *RoutesHandler) ReverseGeocode(c *gin.Context) {
	latStr := c.Query("lat")
	lngStr := c.Query("lng")

	if latStr == "" || lngStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "both 'lat' and 'lng' query parameters are required"})
		return
	}

	lat, err := strconv.ParseFloat(latStr, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid lat value"})
		return
	}

	lng, err := strconv.ParseFloat(lngStr, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid lng value"})
		return
	}

	result, err := h.locationService.ReverseGeocode(lat, lng)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"result": result})
}
