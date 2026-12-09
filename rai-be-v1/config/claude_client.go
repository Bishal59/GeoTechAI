package config

/*
// Claude client is commented out because report generation now uses OpenAI exclusively.
import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

const (
	defaultClaudeAPIBaseURL = "https://api.anthropic.com/v1/messages"
	defaultClaudeModel      = "claude-sonnet-4-6"
)

type claudeRequest struct {
	Model     string          `json:"model"`
	MaxTokens int             `json:"max_tokens"`
	Messages  []claudeMessage `json:"messages"`
}

type claudeMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type claudeResponse struct {
	Content []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	} `json:"content"`
	Error struct {
		Type    string `json:"type"`
		Message string `json:"message"`
	} `json:"error"`
}

type claudeRequestComplex struct {
	Model     string                 `json:"model"`
	MaxTokens int                    `json:"max_tokens"`
	Messages  []claudeMessageComplex `json:"messages"`
}

type claudeMessageComplex struct {
	Role    string        `json:"role"`
	Content []interface{} `json:"content"`
}

type claudeContentText struct {
	Type string `json:"type"`
	Text string `json:"text"`
}

type claudeContentDocument struct {
	Type   string             `json:"type"`
	Source claudeSourceBase64 `json:"source"`
}

type claudeSourceBase64 struct {
	Type      string `json:"type"`
	MediaType string `json:"media_type"`
	Data      string `json:"data"`
}

func ClaudeTextCompletion(prompt string) (string, error) {
	apiKey := strings.TrimSpace(os.Getenv("CLAUDE_API_KEY"))
	if apiKey == "" {
		return "", fmt.Errorf("CLAUDE_API_KEY is not set")
	}

	baseURL := strings.TrimSpace(os.Getenv("CLAUDE_API_BASE_URL"))
	if baseURL == "" {
		baseURL = defaultClaudeAPIBaseURL
	}

	payload := claudeRequest{
		Model:     defaultClaudeModel,
		MaxTokens: 15000,
		Messages: []claudeMessage{{
			Role:    "user",
			Content: prompt,
		}},
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return "", fmt.Errorf("marshal claude request: %w", err)
	}

	req, err := http.NewRequest(http.MethodPost, baseURL, bytes.NewReader(body))
	if err != nil {
		return "", fmt.Errorf("create claude request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", apiKey)
	req.Header.Set("anthropic-version", "2023-06-01")

	client := &http.Client{Timeout: 2 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("claude request failed: %w", err)
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", fmt.Errorf("read claude response: %w", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("claude request returned status %d: %s", resp.StatusCode, strings.TrimSpace(string(bodyBytes)))
	}

	var result claudeResponse
	if err := json.Unmarshal(bodyBytes, &result); err != nil {
		return "", fmt.Errorf("decode claude response: %w", err)
	}

	if result.Error.Type != "" {
		return "", fmt.Errorf("claude api error: %s", result.Error.Message)
	}

	var output strings.Builder
	for _, block := range result.Content {
		if block.Type == "text" {
			output.WriteString(block.Text)
		}
	}

	return strings.TrimSpace(output.String()), nil
}

func ClaudeDocumentCompletion(prompt string, pdfPaths []string) (string, error) {
	apiKey := strings.TrimSpace(os.Getenv("CLAUDE_API_KEY"))
	if apiKey == "" {
		return "", fmt.Errorf("CLAUDE_API_KEY is not set")
	}

	baseURL := strings.TrimSpace(os.Getenv("CLAUDE_API_BASE_URL"))
	if baseURL == "" {
		baseURL = defaultClaudeAPIBaseURL
	}

	var contentBlocks []interface{}

	for _, path := range pdfPaths {
		fileBytes, err := os.ReadFile(path)
		if err != nil {
			return "", fmt.Errorf("read pf file %s: %w", path, err)
		}
		encoded := base64.StdEncoding.EncodeToString(fileBytes)
		contentBlocks = append(contentBlocks, claudeContentDocument{
			Type: "document",
			Source: claudeSourceBase64{
				Type:      "base64",
				MediaType: "application/pdf",
				Data:      encoded,
			},
		})
	}

	contentBlocks = append(contentBlocks, claudeContentText{
		Type: "text",
		Text: prompt,
	})

	payload := claudeRequestComplex{
		Model:     defaultClaudeModel,
		MaxTokens: 15000,
		Messages: []claudeMessageComplex{{
			Role:    "user",
			Content: contentBlocks,
		}},
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return "", fmt.Errorf("marshal claude request: %w", err)
	}

	req, err := http.NewRequest(http.MethodPost, baseURL, bytes.NewReader(body))
	if err != nil {
		return "", fmt.Errorf("create claude request: %w", err)
	}

	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("x-api-key", apiKey)
	req.Header.Set("anthropic-version", "2023-06-01")
	req.Header.Set("anthropic-beta", "pdfs-2024-09-25") // Required for PDF support

	client := &http.Client{Timeout: 5 * time.Minute}
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("claude request failed: %w", err)
	}
	defer resp.Body.Close()

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", fmt.Errorf("read claude response: %w", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return "", fmt.Errorf("claude request returned status %d: %s", resp.StatusCode, strings.TrimSpace(string(bodyBytes)))
	}

	var result claudeResponse
	if err := json.Unmarshal(bodyBytes, &result); err != nil {
		return "", fmt.Errorf("decode claude response: %w", err)
	}

	if result.Error.Type != "" {
		return "", fmt.Errorf("claude api error: %s", result.Error.Message)
	}

	var output strings.Builder
	for _, block := range result.Content {
		if block.Type == "text" {
			output.WriteString(block.Text)
		}
	}

	return strings.TrimSpace(output.String()), nil
}
*/
