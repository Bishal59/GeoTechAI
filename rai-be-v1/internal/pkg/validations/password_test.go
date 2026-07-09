package validations

import "testing"

func TestValidatePassword(t *testing.T) {
	tests := []struct {
		name     string
		password string
		wantErr  bool
	}{
		{name: "valid password", password: "Str0ng!Pass", wantErr: false},
		{name: "too short", password: "S1!a", wantErr: true},
		{name: "missing uppercase", password: "weak!pass1", wantErr: true},
		{name: "missing lowercase", password: "WEAK!PASS1", wantErr: true},
		{name: "missing digit", password: "Weak!Pass", wantErr: true},
		{name: "missing special", password: "WeakPass1", wantErr: true},
		{name: "common weak password", password: "password123", wantErr: true},
		{name: "trim spaces before validation", password: "  Strong1! ", wantErr: false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := ValidatePassword(tt.password)
			if (err != nil) != tt.wantErr {
				t.Fatalf("ValidatePassword(%q) error = %v, wantErr %v", tt.password, err, tt.wantErr)
			}
		})
	}
}
