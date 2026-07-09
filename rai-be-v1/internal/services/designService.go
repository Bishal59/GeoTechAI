package services

import (
	"context"
	"errors"
	"fmt"
	"log"
	"mime"
	"path/filepath"
	"strings"

	"github.com/Swetraj/golang-base/api/middleware"
	// chatgptpb "github.com/Swetraj/golang-base/api/proto"
	"github.com/Swetraj/golang-base/api/v1/dto"
	grpcclient "github.com/Swetraj/golang-base/cmd/grpc_client"
	"github.com/Swetraj/golang-base/config"
	"github.com/Swetraj/golang-base/internal/domain/constants"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/pkg/pagination"
	"github.com/Swetraj/golang-base/internal/pkg/prompts"
	"github.com/Swetraj/golang-base/internal/repository"
	openai "github.com/openai/openai-go/v2"
	"github.com/openai/openai-go/v2/responses"
)

type designService struct {
	repo repository.DesignRepository
	grpc *grpcclient.Client
}
type DesignService interface {
	Create(ctx context.Context, file *dto.DesignRequest, userID uint) (*model.DesignReview, error)
	GetByUser(ctx context.Context, user middleware.AuthUser, page, limit int) (pagination.PaginateResult, error)
	GetSingleDesign(ctx context.Context, user middleware.AuthUser, path string) (*model.DesignReview, error)
}

// Create implements services.DesignService.
func (d *designService) Create(ctx context.Context, file *dto.DesignRequest, userID uint) (*model.DesignReview, error) {
	client := config.NewChatGPTClient()
	src, err := file.File.Open()
	if err != nil {
		return nil, errors.New("cannot open file")
	}
	defer src.Close()

	const MaxFileSize = 25 << 20
	if file.File.Size > MaxFileSize {
		return nil, errors.New("file size exceeds 25MB limit")
	}

	params := openai.FileNewParams{
		File:    openai.File(src, file.File.Filename, "application/pdf"),
		Purpose: openai.FilePurposeAssistants,
	}
	ext := strings.ToLower(filepath.Ext(file.File.Filename))
	fmt.Printf("Uploading file: %s, size: %d bytes, mime: %s\n", file.File.Filename, file.File.Size, mime.TypeByExtension(ext))

	up, err := client.Files.New(ctx, params)
	if err != nil {
		return nil, err
	}

	log.Println("File Uploaded")
	out, err := CallLLMWithFile(up.ID)
	log.Println("LLM called")
	if err != nil {
		log.Printf("CallLLMWithFile failed: %v", err)
		return nil, err
	}

	// log.Println("LLM output received", chatgptOutput)
	// res, err := d.grpc.SVC.GetResponse(ctx, &chatgptpb.ChatGPTRequest{
	// 	FileId: up.ID,
	// 	Prompt: prompts.RawPrompt(constants.TaskDesignReview),
	// })
	// log.Println(res)
	// if err != nil {
	// 	log.Printf("GetResponse failed: %v", err)
	// 	return nil, err
	// }

	// out := res.GetResponse()

	log.Println(out)

	design := &model.DesignReview{
		OwnerID:  userID,
		Output:   out,
		IsPublic: false,
	}
	return design, nil
}

// GetByUser implements services.DesignService.
func (d *designService) GetByUser(ctx context.Context, user middleware.AuthUser, page, limit int) (pagination.PaginateResult, error) {
	return d.repo.GetPaginatedByUser(ctx, user.ID, page, limit)
}

// GetSingleDesign implements services.DesignService.
func (d *designService) GetSingleDesign(ctx context.Context, user middleware.AuthUser, path string) (*model.DesignReview, error) {
	return d.repo.GetByPath(ctx, path)
}

func NewDesignService(
	repo repository.DesignRepository, g *grpcclient.Client,
) DesignService {
	return &designService{
		repo,
		g,
	}
}

func CallLLMWithFile(fileId string) (string, error) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	client := config.NewChatGPTClient()

	params := responses.ResponseNewParamsInputUnion{
		OfInputItemList: responses.ResponseInputParam{
			responses.ResponseInputItemParamOfMessage(
				responses.ResponseInputMessageContentListParam{
					responses.ResponseInputContentUnionParam{
						OfInputFile: &responses.ResponseInputFileParam{
							FileID: openai.String(fileId),
							Type:   "input_file",
						},
					},
					responses.ResponseInputContentUnionParam{
						OfInputText: &responses.ResponseInputTextParam{
							Text: prompts.RawPrompt(constants.TaskDesignReview),
							Type: "input_text",
						},
					},
				},
				"user",
			),
		},
	}

	resp, err := client.Responses.New(ctx, responses.ResponseNewParams{
		Model:           "gpt-4o",
		Input:           params,
		Temperature:     openai.Float(0.2),
		MaxOutputTokens: openai.Int(3000),
		Text: responses.ResponseTextConfigParam{
			Format: responses.ResponseFormatTextConfigUnionParam{
				OfJSONObject: &responses.ResponseFormatJSONObjectParam{},
			},
		},
	})
	if err != nil {
		return "", err
	}

	return resp.OutputText(), nil
}
