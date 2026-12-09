package config

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

const (
	defaultClaudeAPIBaseURL = "https://api.anthropic.com/v1/messages"
	defaultClaudeModel      = "claude-sonnet-4-6"
	defaultClaudeMaxTokens  = 32000
)

type claudeRequest struct {
	Model     string          `json:"model"`
	MaxTokens int             `json:"max_tokens"`
	Stream    bool            `json:"stream,omitempty"`
	Messages  []claudeMessage `json:"messages"`
}

type claudeMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type claudeResponse struct {
	StopReason string `json:"stop_reason"`
	Content    []struct {
		Type string `json:"type"`
		Text string `json:"text"`
	} `json:"content"`
	Usage struct {
		InputTokens  int `json:"input_tokens"`
		OutputTokens int `json:"output_tokens"`
	} `json:"usage"`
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

type claudeContentMedia struct {
	Type   string             `json:"type"`
	Source claudeSourceBase64 `json:"source"`
}

type claudeSourceBase64 struct {
	Type      string `json:"type"`
	MediaType string `json:"media_type"`
	Data      string `json:"data"`
}

func claudeConfig() (apiKey, baseURL, model string, err error) {
	apiKey = strings.TrimSpace(os.Getenv("CLAUDE_API_KEY"))
	if apiKey == "" {
		apiKey = strings.TrimSpace(os.Getenv("ANTHROPIC_API_KEY"))
	}
	if apiKey == "" || apiKey == "YOUR_ANTHROPIC_API_KEY" || apiKey == "You api key here" {
		return "", "", "", fmt.Errorf("CLAUDE_API_KEY / ANTHROPIC_API_KEY is not set")
	}

	baseURL = strings.TrimSpace(os.Getenv("CLAUDE_API_BASE_URL"))
	if baseURL == "" {
		baseURL = defaultClaudeAPIBaseURL
	}

	model = strings.TrimSpace(os.Getenv("CLAUDE_MODEL"))
	if model == "" {
		model = defaultClaudeModel
	}
	return apiKey, baseURL, model, nil
}

func sendClaudeRequest(apiKey, baseURL string, payload interface{}, extraHeaders map[string]string, timeout time.Duration) (string, error) {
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
	for k, v := range extraHeaders {
		req.Header.Set(k, v)
	}

	client := &http.Client{Timeout: timeout}
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("claude request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 200 && resp.StatusCode < 300 && strings.HasPrefix(strings.ToLower(resp.Header.Get("Content-Type")), "text/event-stream") {
		return readClaudeStream(resp.Body)
	}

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
	if result.StopReason == "max_tokens" {
		return "", fmt.Errorf("claude response exceeded max_tokens; refusing incomplete output")
	}

	log.Printf("[CLAUDE] tokens used input=%d output=%d total=%d",
		result.Usage.InputTokens,
		result.Usage.OutputTokens,
		result.Usage.InputTokens+result.Usage.OutputTokens,
	)

	var output strings.Builder
	for _, block := range result.Content {
		if block.Type == "text" {
			output.WriteString(block.Text)
		}
	}

	return strings.TrimSpace(output.String()), nil
}

// ClaudeTextCompletion sends a text prompt to Claude Messages API.
func ClaudeTextCompletion(prompt string) (string, error) {
	return claudeTextCompletion(prompt, false)
}

// ClaudeTextCompletionStreaming collects a complete response while receiving SSE
// events, so long generations do not leave the provider's proxy idle.
func ClaudeTextCompletionStreaming(prompt string) (string, error) {
	return claudeTextCompletion(prompt, true)
}

func claudeTextCompletion(prompt string, stream bool) (string, error) {
	apiKey, baseURL, model, err := claudeConfig()
	if err != nil {
		return "", err
	}

	payload := claudeRequest{
		Model:     model,
		MaxTokens: defaultClaudeMaxTokens,
		Stream:    stream,
		Messages: []claudeMessage{{
			Role:    "user",
			Content: prompt,
		}},
	}

	timeout := 5 * time.Minute
	if stream {
		timeout = 8 * time.Minute
	}
	return sendClaudeRequest(apiKey, baseURL, payload, nil, timeout)
}

// ClaudeDocumentCompletion sends PDF files and a text prompt to Claude Messages API.
func ClaudeDocumentCompletion(prompt string, pdfPaths []string) (string, error) {
	apiKey, baseURL, model, err := claudeConfig()
	if err != nil {
		return "", err
	}

	var contentBlocks []interface{}
	for _, path := range pdfPaths {
		fileBytes, err := os.ReadFile(path)
		if err != nil {
			return "", fmt.Errorf("read pdf file %s: %w", path, err)
		}
		contentBlocks = append(contentBlocks, claudeContentMedia{
			Type: "document",
			Source: claudeSourceBase64{
				Type:      "base64",
				MediaType: "application/pdf",
				Data:      base64.StdEncoding.EncodeToString(fileBytes),
			},
		})
	}

	contentBlocks = append(contentBlocks, claudeContentText{
		Type: "text",
		Text: prompt,
	})

	payload := claudeRequestComplex{
		Model:     model,
		MaxTokens: defaultClaudeMaxTokens,
		Messages: []claudeMessageComplex{{
			Role:    "user",
			Content: contentBlocks,
		}},
	}

	return sendClaudeRequest(apiKey, baseURL, payload, map[string]string{
		"anthropic-beta": "pdfs-2024-09-25",
	}, 5*time.Minute)
}

// ClaudeImageCompletion sends an image file and a text prompt to Claude Messages API.
func ClaudeImageCompletion(prompt string, imagePath string, mimeType string) (string, error) {
	apiKey, baseURL, model, err := claudeConfig()
	if err != nil {
		return "", err
	}

	imageBytes, err := os.ReadFile(imagePath)
	if err != nil {
		return "", fmt.Errorf("failed to read site image: %w", err)
	}

	payload := claudeRequestComplex{
		Model:     model,
		MaxTokens: defaultClaudeMaxTokens,
		Messages: []claudeMessageComplex{{
			Role: "user",
			Content: []interface{}{
				claudeContentMedia{
					Type: "image",
					Source: claudeSourceBase64{
						Type:      "base64",
						MediaType: mimeType,
						Data:      base64.StdEncoding.EncodeToString(imageBytes),
					},
				},
				claudeContentText{
					Type: "text",
					Text: prompt,
				},
			},
		}},
	}

	return sendClaudeRequest(apiKey, baseURL, payload, nil, 2*time.Minute)
}
