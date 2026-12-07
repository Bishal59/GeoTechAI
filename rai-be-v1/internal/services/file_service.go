package services

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"mime"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"text/template"
	"time"

	chatgptpb "github.com/Swetraj/golang-base/api/proto"
	"github.com/Swetraj/golang-base/api/v1/dto"
	grpcclient "github.com/Swetraj/golang-base/cmd/grpc_client"
	"github.com/Swetraj/golang-base/config"
	"github.com/Swetraj/golang-base/internal/domain/constants"
	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/helpers"
	"github.com/Swetraj/golang-base/internal/pkg/pagination"
	"github.com/Swetraj/golang-base/internal/pkg/prompts"
	"github.com/Swetraj/golang-base/internal/repository"
	"github.com/Swetraj/golang-base/internal/ws"
	"github.com/gin-gonic/gin"
	openai "github.com/openai/openai-go/v2"
	"google.golang.org/protobuf/encoding/protojson"
)

type fileService struct {
	repo       repository.FileRepository
	userRepo   repository.UserRepository
	folderRepo repository.FolderRepository
	grpc       *grpcclient.Client
	ws         *ws.Manager
}
type FileService interface {
	CreateFile(ctx context.Context, fileRequest dto.FileRequest, userId uint, sessionID string) (*model.File, error)
	GetFilesByUser(ctx context.Context, userId uint) ([]*model.File, error)
	GetSingleFile(ctx context.Context, fileId uint) (*model.File, error)
	GetSingleFileByPath(ctx context.Context, path string) (*model.File, error)
	GetPaginatedFileByUser(ctx context.Context, userId uint, page, limit int) (
		pagination.PaginateResult, error,
	)
	GetPaginatedFileByFolder(ctx context.Context, folderID uint, page, limit int) (
		pagination.PaginateResult, error,
	)
	Update(ctx context.Context, folder *model.File) error
	GeneratePrompt(fileType, domain, system, asset, discipline string) (string, error)
	CollectStandards(targetDomain, targetSystem, targetAsset string) ([]string, []string, error)
	SaveUploadedPDF(ctx context.Context, fileReq dto.FileRequest, fileID uint) error
}

func NewFileService(
	repo repository.FileRepository,
	userRepo repository.UserRepository,
	folderRepo repository.FolderRepository,
	g *grpcclient.Client,
	ws *ws.Manager,
) FileService {
	return &fileService{
		repo,
		userRepo,
		folderRepo,
		g,
		ws,
	}
}

func (f *fileService) SaveUploadedPDF(
	ctx context.Context,
	fileReq dto.FileRequest,
	fileID uint,
) error {
	src, err := fileReq.File.Open()
	if err != nil {
		return err
	}
	defer src.Close()

	mediaDir := "media"
	if err := os.MkdirAll(mediaDir, 0755); err != nil {
		return err
	}

	// Clean and format filename
	pdfFileName := strings.TrimSpace(fileReq.Name)
	pdfFileName = regexp.MustCompile(`\s+`).ReplaceAllString(pdfFileName, "_")

	timestamp := time.Now().Format("20060102_150405")
	pdfFileName = fmt.Sprintf("%s_%s", pdfFileName, timestamp)

	if !strings.HasSuffix(strings.ToLower(pdfFileName), ".pdf") {
		pdfFileName += ".pdf"
	}

	pdfPath := filepath.Join(mediaDir, pdfFileName)

	dst, err := os.Create(pdfPath)
	if err != nil {
		return err
	}
	defer dst.Close()

	if _, err := io.Copy(dst, src); err != nil {
		return err
	}

	// Update file path in DB
	if err := f.repo.UpdatePath(ctx, fileID, pdfPath); err != nil {
		return err
	}

	return nil
}

func (f *fileService) UploadFilesParallel(
	ctx context.Context,
	fileReq dto.FileRequest,
	sessionID string,
	fileID uint) ([]model.Findings, error) {

	ws, ok := f.ws.Get(sessionID)
	if !ok {
		return nil, errors.New("websocket not connected")
	}

	client := config.NewChatGPTClient()
	src, err := fileReq.File.Open()
	if err != nil {
		return nil, err
	}
	defer src.Close()
	const MaxFileSize = 25 << 20
	if fileReq.File.Size > MaxFileSize {
		return nil, errors.New("file size exceeds 25MB limit")
	}

	if err := f.SaveUploadedPDF(ctx, fileReq, fileID); err != nil {
		return nil, err
	}

	imagePaths, err := helpers.ConvertPdfToImages(src)
	if err != nil {
		return nil, err
	}
	type result struct {
		index    int
		findings model.Findings
		err      error
	}
	folder, _ := f.folderRepo.GetById(ctx, fileReq.FolderID)
	prompt, err := f.GeneratePrompt(
		constants.TaskDesignReview,
		folder.Domain,
		fileReq.System,
		fileReq.Asset,
		folder.Discipline,
	)
	if err != nil {
		return nil, err
	}
	if len(imagePaths) == 0 {
		log.Println("Len 0")
		return nil, errors.New("no pages found in PDF")
	}

	results := make(chan result, len(imagePaths))
	fileIDs := make([]model.Findings, len(imagePaths))

	for i, img := range imagePaths {
		go func(index int, imagePath string) {
			imgFile, err := os.Open(imagePath)
			if err != nil {
				results <- result{index: index, err: err}
				return
			}
			defer imgFile.Close()

			params := openai.FileNewParams{
				File:    openai.File(imgFile, filepath.Base(img), mime.TypeByExtension(strings.ToLower(filepath.Ext(img)))),
				Purpose: openai.FilePurposeVision,
			}

			uploaded, err := client.Files.New(ctx, params)
			if err != nil {
				results <- result{index: index, err: err}
				return
			}
			ws.Send(gin.H{
				"type":   "finding",
				"fileId": uploaded.ID,
				"index":  index,
			})
			res, err := f.grpc.SVC.GetResponse(context.Background(), &chatgptpb.ChatGPTRequest{
				FileId: uploaded.ID,
				Prompt: prompt,
			})
			if err != nil {
				log.Println("ERR", err, index)
				results <- result{index: index, err: err}
				return
			}

			log.Println("Loading File", uploaded.ID)
			b, err := protojson.MarshalOptions{
				EmitUnpopulated: true, // if you want fields even when "empty"
			}.Marshal(res) // or marshal res.Findings[i]
			if err != nil { /* handle */
			}

			ws.Send(gin.H{
				"page":    uint(index + 1),
				"content": json.RawMessage(b),
				"event":   "processing",
			})

			client.Files.Delete(context.Background(), uploaded.ID)
			// out := res.Findings
			results <- result{index: index, findings: model.Findings{
				PageNumber: uint(index),
				Content:    string(b),
			}}
		}(i, img)
	}

	for i := 0; i < len(imagePaths); i++ {
		r := <-results
		if r.err != nil {
			return nil, r.err
		}
		fileIDs[r.index] = r.findings
	}
	ws.Send(gin.H{
		"content": fileIDs,
		"event":   "completed",
	})
	return fileIDs, nil
}

func (f *fileService) CreateFile(
	ctx context.Context,
	fileReq dto.FileRequest,
	userId uint,
	sessionID string,
) (*model.File, error) {
	user, err := f.userRepo.GetById(ctx, userId)
	if err != nil {
		return nil, err
	}
	if user.ID == 0 {
		return nil, errors.New("user not found")
	}

	folder, err := f.folderRepo.GetById(ctx, fileReq.FolderID)
	if err != nil {
		return nil, err
	}
	if folder.ID == 0 {
		return nil, errors.New("folder not found")
	}
	if folder.OwnerID != user.ID {
		return nil, errors.New("unauthorized to add file to this folder")
	}

	standardsJSON := "[]"
	if assetStandards, coreStandards, stdErr := f.CollectStandards(folder.Domain, fileReq.System, fileReq.Asset); stdErr == nil {
		combined := append([]string{}, coreStandards...)
		combined = append(combined, assetStandards...)
		if b, marshalErr := json.Marshal(dedupeStrings(combined)); marshalErr == nil {
			standardsJSON = string(b)
		}
	} else {
		log.Println("failed to collect standards:", stdErr)
	}

	file := &model.File{
		Name:      fileReq.Name,
		System:    fileReq.System,
		Asset:     fileReq.Asset,
		Path:      fileReq.Path,
		Type:      constants.TaskDesignReview,
		FolderID:  folder.ID,
		Standards: standardsJSON,
	}

	err = f.repo.Create(ctx, file)
	if err != nil {
		return nil, err
	}
	bgCtx := context.WithoutCancel(ctx)

	go func(fileID uint, req dto.FileRequest, sess string) {
		// Don’t let a panic crash the process.
		defer func() { _ = recover() }()

		res, err := f.UploadFilesParallel(bgCtx, req, sess, fileID)
		if err != nil {
			return
		}

		ff, err := f.repo.GetById(bgCtx, fileID)
		if err != nil || ff.ID == 0 {
			return
		}

		ff.Findings = res
		_ = f.repo.Update(bgCtx, ff)
	}(file.ID, fileReq, sessionID)

	return file, nil
}

func (f *fileService) GetFilesByUser(ctx context.Context, userId uint) ([]*model.File, error) {
	user, err := f.userRepo.GetById(ctx, userId)
	if err != nil {
		return nil, err
	}

	files, err := f.repo.GetByUser(ctx, user.ID)

	if err != nil {
		return nil, err
	}

	return files, nil
}

func (f *fileService) GetSingleFile(ctx context.Context, fileId uint) (*model.File, error) {
	return f.repo.GetById(ctx, fileId)
}
func (f *fileService) GetSingleFileByPath(ctx context.Context, path string) (*model.File, error) {
	return f.repo.GetByPath(ctx, path)
}
func (f *fileService) Update(ctx context.Context, file *model.File) error {
	return f.repo.Update(ctx, file)
}

func (f *fileService) GeneratePrompt(fileType, domain, system, asset, discipline string) (string, error) {
	assetStandards, coreStandards, err := f.CollectStandards(domain, system, asset)
	if err != nil {
		return "", err
	}
	promptReq := dto.TemplateContext{
		PromptInput: dto.PromptInput{
			Domain:     domain,
			System:     system,
			Asset:      asset,
			Discipline: discipline,
		},
		AssetStandards: assetStandards,
		CoreStandards:  coreStandards,
	}

	rawPrompt := prompts.RawPrompt(fileType)
	if rawPrompt == "Invalid fileType" {
		return "", errors.New("invalid fileType")
	}
	tmpl, err := template.New("prompt").Parse(rawPrompt)
	if err != nil {
		return "", err
	}
	var rendered bytes.Buffer
	err = tmpl.Execute(&rendered, promptReq)
	if err != nil {
		return "", err
	}
	return rendered.String(), nil
}

func (f *fileService) GetPaginatedFileByFolder(
	ctx context.Context, folderId uint, page, limit int,
) (pagination.PaginateResult, error) {
	return f.repo.GetPaginatedByFolder(ctx, folderId, page, limit)
}

func (f *fileService) GetPaginatedFileByUser(
	ctx context.Context, userId uint, page, limit int,
) (pagination.PaginateResult, error) {
	return f.repo.GetPaginatedByUser(ctx, userId, page, limit)
}

// dedupeStrings returns s with duplicate entries removed, preserving first-seen order.
func dedupeStrings(s []string) []string {
	seen := make(map[string]struct{}, len(s))
	out := make([]string, 0, len(s))
	for _, v := range s {
		if _, ok := seen[v]; ok {
			continue
		}
		seen[v] = struct{}{}
		out = append(out, v)
	}
	return out
}

func (f *fileService) CollectStandards(targetDomain, targetSystem, targetAsset string) ([]string, []string, error) {
	content, err := os.ReadFile("data.json")
	if err != nil {
		return nil, nil, err
	}

	var data struct {
		Domains []struct {
			Name    string `json:"name"`
			Systems []struct {
				Name          string   `json:"name"`
				CoreStandards []string `json:"core_standards"` // Tag 1
				Assets        []struct {
					Name           string   `json:"name"`
					AssetStandards []string `json:"asset_standards"` // Tag 2
				} `json:"assets"`
			} `json:"systems"`
		} `json:"domains"`
	}
	/*
		Note: Adding tag is necessary to differentiate between core standards and
		asset-specific standards when unmarshalling the JSON data. This allows us to correctly identify and collect the relevant standards based on the domain,
		system, and asset criteria.
	*/

	if err := json.Unmarshal(content, &data); err != nil {
		return nil, nil, err
	}
	assetStandards := []string{}
	coreStandards := []string{}
	for _, d := range data.Domains {
		if strings.EqualFold(strings.TrimSpace(d.Name), strings.TrimSpace(targetDomain)) {
			for _, s := range d.Systems {
				if strings.EqualFold(strings.TrimSpace(s.Name), strings.TrimSpace(targetSystem)) {
					coreStandards = append(coreStandards, s.CoreStandards...)
					for _, a := range s.Assets {
						if strings.EqualFold(strings.TrimSpace(a.Name), strings.TrimSpace(targetAsset)) {
							assetStandards = append(assetStandards, a.AssetStandards...)
						}
					}
				}
			}
		}
	}
	return assetStandards, coreStandards, nil
}
