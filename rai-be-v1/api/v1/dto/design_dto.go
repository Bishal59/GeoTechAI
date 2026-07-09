package dto

import "mime/multipart"

type DesignRequest struct {
	Path string                `form:"path"`
	File *multipart.FileHeader `form:"file,omitempty"`
}
