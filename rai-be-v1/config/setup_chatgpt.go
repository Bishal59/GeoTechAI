package config

import (
	"os"

	openai "github.com/openai/openai-go/v2"
	"github.com/openai/openai-go/v2/option"
)

func NewChatGPTClient() *openai.Client {
	OPENAI_API_KEY := os.Getenv("OPENAI_API_KEY")
	c := openai.NewClient(option.WithAPIKey(OPENAI_API_KEY))
	return &c
}
