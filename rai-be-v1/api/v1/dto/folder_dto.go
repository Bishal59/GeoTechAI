package dto

import "github.com/Swetraj/golang-base/internal/domain/model"

type FolderRequest struct {
	Name   string `json:"name"`
	Domain string `json:"domain"`
}

type FolderResponse struct {
	ID     uint   `json:"id"`
	Name   string `json:"name"`
	Domain string `json:"domain"`
}

func FolderResponseDTO(folder *model.Folder) *FolderResponse {
	return &FolderResponse{
		ID:     folder.ID,
		Name:   folder.Name,
		Domain: folder.Domain,
	}
}
func MapFolderToResponse(folders []*model.Folder) []FolderResponse {
	result := make([]FolderResponse, len(folders))
	for i, f := range folders {
		result[i] = FolderResponse{
			ID:     f.ID,
			Name:   f.Name,
			Domain: f.Domain,
		}
	}
	return result
}
