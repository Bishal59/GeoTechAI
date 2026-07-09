package helpers

import "github.com/Swetraj/golang-base/internal/domain/model"

func IsValidRigType(r model.RigType) bool {
	switch r {
	case model.RigTypeCPT3MultiRig, model.RigTypeSonicRig, model.RigTypeRotaryRig:
		return true
	}
	return false
}
