package model

import "gorm.io/gorm"

type DesignReview struct {
	*gorm.Model
	OwnerID  uint `gorm:"not null"`
	Path     string
	Output   string
	IsPublic bool `gorm:"default:false"`
	User     User `gorm:"foreignKey:OwnerID"`
}
