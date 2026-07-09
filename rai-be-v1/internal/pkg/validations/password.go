package validations

import (
	"errors"
	"strings"
	"unicode"
)

var commonWeakPasswords = map[string]struct{}{
	"password123": {},
	"12345678":    {},
	"qwerty123":   {},
	"password":    {},
	"123456789":   {},
	"1234567890":  {},
}

func ValidatePassword(password string) error {
	trimmed := strings.TrimSpace(password)

	if len(trimmed) < 8 {
		return errors.New("Password must be at least 8 characters long and include uppercase, lowercase, number, and special character.")
	}

	if _, found := commonWeakPasswords[strings.ToLower(trimmed)]; found {
		return errors.New("Password must be at least 8 characters long and include uppercase, lowercase, number, and special character.")
	}

	var hasUpper, hasLower, hasDigit, hasSpecial bool

	for _, r := range trimmed {
		switch {
		case unicode.IsUpper(r):
			hasUpper = true
		case unicode.IsLower(r):
			hasLower = true
		case unicode.IsDigit(r):
			hasDigit = true
		case unicode.IsPunct(r) || unicode.IsSymbol(r):
			hasSpecial = true
		}
	}

	if !hasUpper || !hasLower || !hasDigit || !hasSpecial {
		return errors.New("Password must be at least 8 characters long and include uppercase, lowercase, number, and special character.")
	}

	return nil
}
