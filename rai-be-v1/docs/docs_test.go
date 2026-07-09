package docs

import (
	"encoding/json"
	"testing"
)

func TestSwaggerDocumentIsValidJSON(t *testing.T) {
	var document map[string]any
	if err := json.Unmarshal([]byte(swaggerDoc{}.ReadDoc()), &document); err != nil {
		t.Fatalf("swagger document is invalid JSON: %v", err)
	}

	if document["swagger"] != "2.0" {
		t.Fatalf("expected swagger version 2.0, got %v", document["swagger"])
	}
}
