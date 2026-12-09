package config

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"strings"
)

// readClaudeStream never returns partial output as a successful completion.
func readClaudeStream(reader io.Reader) (string, error) {
	scanner := bufio.NewScanner(reader)
	scanner.Buffer(make([]byte, 4096), 2*1024*1024)
	var output strings.Builder
	var data []string
	inputTokens, outputTokens := 0, 0
	stopReason := ""
	started, stopped := false, false

	handleEvent := func() error {
		if len(data) == 0 {
			return nil
		}
		raw := strings.Join(data, "\n")
		data = nil
		var event struct {
			Type         string         `json:"type"`
			Message      claudeResponse `json:"message"`
			ContentBlock struct {
				Type string `json:"type"`
				Text string `json:"text"`
			} `json:"content_block"`
			Delta struct {
				Type       string `json:"type"`
				Text       string `json:"text"`
				StopReason string `json:"stop_reason"`
			} `json:"delta"`
			Usage struct {
				InputTokens  *int `json:"input_tokens"`
				OutputTokens *int `json:"output_tokens"`
			} `json:"usage"`
			Error struct {
				Type    string `json:"type"`
				Message string `json:"message"`
			} `json:"error"`
		}
		if err := json.Unmarshal([]byte(raw), &event); err != nil {
			return fmt.Errorf("decode claude stream event: %w", err)
		}
		switch event.Type {
		case "message_start":
			started = true
			inputTokens = event.Message.Usage.InputTokens
			outputTokens = event.Message.Usage.OutputTokens
		case "content_block_start":
			if event.ContentBlock.Type == "text" {
				output.WriteString(event.ContentBlock.Text)
			}
		case "content_block_delta":
			if event.Delta.Type == "text_delta" {
				output.WriteString(event.Delta.Text)
			}
		case "message_delta":
			if event.Delta.StopReason != "" {
				stopReason = event.Delta.StopReason
			}
			if event.Usage.InputTokens != nil {
				inputTokens = *event.Usage.InputTokens
			}
			if event.Usage.OutputTokens != nil {
				outputTokens = *event.Usage.OutputTokens
			}
		case "message_stop":
			stopped = true
		case "error":
			return fmt.Errorf("claude stream error (%s): %s", event.Error.Type, event.Error.Message)
		}
		return nil
	}

	for scanner.Scan() {
		line := scanner.Text()
		if line == "" {
			if err := handleEvent(); err != nil {
				return "", err
			}
			if stopped {
				break
			}
		} else if strings.HasPrefix(line, "data:") {
			data = append(data, strings.TrimPrefix(strings.TrimPrefix(line, "data:"), " "))
		}
	}
	if err := scanner.Err(); err != nil {
		return "", fmt.Errorf("read claude stream: %w", err)
	}
	if err := handleEvent(); err != nil {
		return "", err
	}
	if !started || !stopped {
		return "", fmt.Errorf("claude stream ended before message_stop; refusing incomplete output")
	}
	if stopReason == "max_tokens" {
		return "", fmt.Errorf("claude response exceeded max_tokens; refusing incomplete output")
	}
	if strings.TrimSpace(output.String()) == "" {
		return "", fmt.Errorf("claude stream returned no text")
	}
	log.Printf("[CLAUDE] streamed tokens used input=%d output=%d total=%d", inputTokens, outputTokens, inputTokens+outputTokens)
	return strings.TrimSpace(output.String()), nil
}
