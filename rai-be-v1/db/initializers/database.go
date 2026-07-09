package initializers

// !For Postgres Database
import (
	"os"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var DB *gorm.DB

func ConnectDB() {
	dsn := os.Getenv("DNS")
	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		panic("Failed to connect to PostgreSQL database!")
	}

	DB = db
}

// ! For SqlLite

// package initializers

// import (
// 	"gorm.io/driver/sqlite"
// 	"gorm.io/gorm"
// )

// var DB *gorm.DB

// func ConnectDB() {
// 	var err error
// 	DB, err = gorm.Open(sqlite.Open("file:data/gorm.db?mode=rwc&_journal_mode=WAL"), &gorm.Config{})
// 	if err != nil {
// 		panic("Database connection failed!")
// 	}
// }
