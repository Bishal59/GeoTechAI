package config

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

const streamStart = "data: {\"type\":\"message_start\",\"message\":{\"usage\":{\"input_tokens\":12,\"output_tokens\":1}}}\n\n"
const streamText = "data: {\"type\":\"content_block_delta\",\"delta\":{\"type\":\"text_delta\",\"text\":\"OK\"}}\n\n"
const streamEnd = "data: {\"type\":\"message_delta\",\"delta\":{\"stop_reason\":\"end_turn\"},\"usage\":{\"output_tokens\":2}}\n\ndata: {\"type\":\"message_stop\"}\n\n"

func TestReadClaudeStream(t *testing.T) {
	tests := []struct {
		name, body, want, wantError string
	}{
		{"complete", streamStart + streamText + streamEnd, "OK", ""},
		{"events and comments", streamStart + ": keepalive\r\nevent: ping\r\ndata: {\"type\":\"ping\"}\r\n\r\ndata: {\"type\":\"future_event\"}\n\n" + streamText + streamEnd, "OK", ""},
		{"multiline event", streamStart + "data: {\"type\":\"content_block_delta\",\n" + "data: \"delta\":{\"type\":\"text_delta\",\"text\":\"OK\"}}\n\n" + streamEnd, "OK", ""},
		{"thinking ignored", streamStart + "data: {\"type\":\"content_block_delta\",\"delta\":{\"type\":\"thinking_delta\",\"thinking\":\"private\"}}\n\n" + streamText + streamEnd, "OK", ""},
		{"no final newline", streamStart + streamText + strings.TrimSpace(streamEnd), "OK", ""},
		{"connection interrupted", streamStart + streamText, "", "before message_stop"},
		{"provider error after text", streamStart + streamText + "data: {\"type\":\"error\",\"error\":{\"type\":\"overloaded_error\",\"message\":\"Busy\"}}\n\n", "", "overloaded_error"},
		{"token limit", streamStart + streamText + strings.ReplaceAll(streamEnd, "end_turn", "max_tokens"), "", "max_tokens"},
		{"malformed event", streamStart + "data: {broken}\n\n", "", "decode claude stream"},
		{"empty output", streamStart + streamEnd, "", "no text"},
		{"missing start", streamText + streamEnd, "", "before message_stop"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := readClaudeStream(strings.NewReader(tt.body))
			if tt.wantError != "" {
				if err == nil || !strings.Contains(err.Error(), tt.wantError) || got != "" {
					t.Fatalf("got %q, %v; want no output and error containing %q", got, err, tt.wantError)
				}
			} else if err != nil || got != tt.want {
				t.Fatalf("got %q, %v; want %q", got, err, tt.want)
			}
		})
	}
}

func TestClaudeStreamingRequest(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var payload claudeRequest
		if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
			t.Error(err)
		}
		if !payload.Stream || r.Header.Get("x-api-key") != "test-key" || r.Header.Get("anthropic-version") != "2023-06-01" {
			t.Error("missing stream flag or authentication headers")
		}
		w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
		fmt.Fprint(w, streamStart)
		w.(http.Flusher).Flush()
		fmt.Fprint(w, streamText+streamEnd)
	}))
	defer server.Close()
	t.Setenv("CLAUDE_API_KEY", "test-key")
	t.Setenv("CLAUDE_API_BASE_URL", server.URL)
	got, err := ClaudeTextCompletionStreaming("test")
	if err != nil || got != "OK" {
		t.Fatalf("got %q, %v", got, err)
	}
}

func TestClaudeHTTPResponses(t *testing.T) {
	for _, tt := range []struct {
		name, body, wantError string
		status                int
	}{
		{"gateway timeout", "error code: 524", "status 524", 524},
		{"JSON compatible gateway", `{"content":[{"type":"text","text":"OK"}],"stop_reason":"end_turn"}`, "", 200},
		{"JSON token limit", `{"content":[{"type":"text","text":"partial"}],"stop_reason":"max_tokens"}`, "max_tokens", 200},
	} {
		t.Run(tt.name, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(tt.status)
				fmt.Fprint(w, tt.body)
			}))
			defer server.Close()
			got, err := sendClaudeRequest("test-key", server.URL, claudeRequest{Stream: true}, nil, time.Second)
			if tt.wantError != "" {
				if err == nil || !strings.Contains(err.Error(), tt.wantError) || got != "" {
					t.Fatalf("got %q, %v", got, err)
				}
			} else if err != nil || got != "OK" {
				t.Fatalf("got %q, %v", got, err)
			}
		})
	}
}
