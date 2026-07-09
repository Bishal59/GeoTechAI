package model

import "gorm.io/gorm"

type Blog struct {
	gorm.Model
	Title       string      `gorm:"not null"`
	Slug        string      `gorm:"not null;uniqueIndex"`
	Description string      `gorm:"type:text;not null"`
	Images      []BlogImage `gorm:"foreignKey:BlogID"`
	Tags        []Tag       `gorm:"many2many:blog_tags"`
}

type BlogImage struct {
	gorm.Model
	BlogID   uint   `gorm:"index;not null"`
	Blog     *Blog  `gorm:"foreignKey:BlogID" json:"-"`
	FileName string `gorm:"type:text"`
	Path     string `gorm:"type:text;not null"`
}

type Tag struct {
	gorm.Model
	Title string `gorm:"size:255;not null;uniqueIndex"`
	Blogs []Blog `gorm:"many2many:blog_tags" json:"-"`
}
