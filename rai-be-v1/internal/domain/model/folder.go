package model

import "gorm.io/gorm"

type Folder struct {
	*gorm.Model
	Name       string `gorm:"not null"`
	OwnerID    uint
	Domain     string
	Discipline string
	IsPublic   bool  `gorm:"default:false"`
	User       *User `gorm:"foreignKey:OwnerID"`
	File       []File
}
