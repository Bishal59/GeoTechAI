package validations

import (
	"errors"
	"mime"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/gin-gonic/gin/binding"
	"github.com/go-playground/validator/v10"
)

func BindAndValidate(c *gin.Context, obj any) bool {
	// Choose binder by Content-Type
	ct := c.GetHeader("Content-Type")
	mediaType, _, _ := mime.ParseMediaType(ct)

	var err error
	switch {
	case strings.HasPrefix(mediaType, "multipart/"):
		// Ensure you also set router.MaxMultipartMemory in setup (e.g., 32 << 20)
		err = c.ShouldBindWith(obj, binding.FormMultipart)

	case mediaType == "application/json":
		err = c.ShouldBindJSON(obj)

	case mediaType == "application/x-www-form-urlencoded":
		err = c.ShouldBindWith(obj, binding.Form)

	default:
		// Auto—covers query + form for GET/DELETE or when Content-Type missing
		err = c.ShouldBind(obj)
	}

	if err != nil {
		var ve validator.ValidationErrors
		if errors.As(err, &ve) {
			c.JSON(http.StatusUnprocessableEntity, gin.H{
				"validations": FormatValidationErrors(ve),
			})
			return false
		}
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return false
	}

	return true
}
