package dto

import "github.com/Swetraj/golang-base/internal/domain/model"

type RegisterRequest struct {
	CompanyName   string `json:"company_name" requrired:"true"`
	Email         string `json:"email" required:"true"`
	FullName      string `json:"full_name" required:"true"`
	Password      string `json:"password" required:"true"`
	PhoneNumber   string `json:"phone_number" required:"true"`
	AcceptedTerms bool   `json:"accepted_terms"`
	GeotechReport bool   `json:"geotech_report"`
	PdfAnnotator  bool   `json:"pdf_annotator"`
}

type ResetPasswordRequest struct {
	Password string `json:"password" required:"true"`
}

type LoginRequest struct {
	Email    string `json:"email" required:"true"`
	Password string `json:"password" required:"true"`
}

type ForgotPasswordRequest struct {
	Email string `json:"email" required:"true"`
}

type ChangePasswordRequest struct {
	CurrentPassword string `json:"current_password" required:"true"`
	NewPassword     string `json:"new_password" required:"true"`
}

type LoginResponse struct {
	ID       uint   `json:"id"`
	Email    string `json:"email"`
	IsActive bool   `json:"is_active"`
}

func LoginResponseDTO(user *model.User) *LoginResponse {
	return &LoginResponse{
		ID:       user.ID,
		Email:    user.Email,
		IsActive: user.IsActive,
	}
}
