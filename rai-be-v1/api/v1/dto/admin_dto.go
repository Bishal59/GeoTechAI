package dto

type CreditAdjustmentRequest struct {
	Amount int    `json:"amount" required:"true"`
	Reason string `json:"reason"`
}

type AdminUserResponse struct {
	ID          uint   `json:"id"`
	Email       string `json:"email"`
	FullName    string `json:"full_name"`
	PhoneNumber string `json:"phone_number"`
	IsActive    bool   `json:"is_active"`
	Role        string `json:"role"`
	IsAdmin     bool   `json:"is_admin"`
	Credits     int    `json:"credits"`
	CompanyID   uint   `json:"company_id"`
	CompanyName string `json:"company_name"`
	CreatedAt   string `json:"created_at"`
	ProjectIDs  []uint `json:"project_ids"`
}
