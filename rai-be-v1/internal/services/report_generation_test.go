package services

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/Swetraj/golang-base/internal/domain/model"
	"github.com/Swetraj/golang-base/internal/repository"
	"gorm.io/gorm"
)

type generationRepo struct {
	repository.ReportRepository
	existing                *model.Report
	topics                  []model.ReportTopic
	created, saved, claimed int
	status                  model.ReportStatus
	done                    chan struct{}
	doneOnce                sync.Once
}

func TestBuildProjectContextPreservesCompleteLabTables(t *testing.T) {
	table := "<table><tr><td>first sample</td></tr><tr><td>last sample</td></tr></table>"
	got := buildProjectContext(&model.Project{}, table, strings.Repeat("source text ", maxProjectContextChars))
	if !strings.Contains(got, "[TRUNCATED:") || !strings.Contains(got, table) || !strings.HasSuffix(got, "=== END PRE-EXTRACTED LABORATORY RESULT TABLES ===\n") {
		t.Fatal("source text should be bounded while the entire laboratory table is preserved")
	}
}

func TestGenerateAllSectionsFromAIChunksAndValidatesTopics(t *testing.T) {
	requests := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		requests++
		var payload struct {
			Messages []struct {
				Content string `json:"content"`
			} `json:"messages"`
		}
		if err := json.NewDecoder(req.Body).Decode(&payload); err != nil {
			t.Error(err)
			return
		}
		var requested []sectionPromptTopic
		const topicMarker = "Requested topic and subtopics:\n"
		prompt := payload.Messages[0].Content
		start := strings.Index(prompt, topicMarker)
		end := strings.Index(prompt, "\n\nREQUIREMENTS")
		if start < 0 || end < start {
			t.Error("could not locate requested topics in prompt")
			return
		}
		topicJSON := strings.TrimSpace(prompt[start+len(topicMarker) : end])
		if err := json.Unmarshal([]byte(topicJSON), &requested); err != nil {
			t.Error(err)
			return
		}
		if len(requested) != 1 {
			t.Errorf("expected exactly one topic per request, got %d", len(requested))
			return
		}
		section := sectionResult{Title: "Changed title", ContentHTML: "<p>Evidence based content.</p>"}
		for range requested[0].SubTopics {
			section.SubSections = append(section.SubSections, subSectionResult{Title: "Changed subsection", ContentHTML: "<p>Evidence.</p>"})
		}
		var body []byte
		if requested[0].Title == "Site Description" {
			body, _ = json.Marshal(section)
		} else {
			body, _ = json.Marshal([]sectionResult{section})
		}
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, "data: {\"type\":\"message_start\",\"message\":{}}\n\n")
		delta, _ := json.Marshal(map[string]any{"type": "content_block_delta", "delta": map[string]string{"type": "text_delta", "text": string(body)}})
		fmt.Fprintf(w, "data: %s\n\ndata: {\"type\":\"message_stop\"}\n\n", delta)
	}))
	defer server.Close()
	t.Setenv("CLAUDE_API_KEY", "test-key")
	t.Setenv("CLAUDE_API_BASE_URL", server.URL)

	topics := []sectionPromptTopic{
		{Title: "Introduction", Order: 2, SubTopics: []sectionPromptSubTopic{{Title: "Project Scope", Order: 1}}},
		{Title: "Site Description", Order: 3},
	}
	encoded, _ := json.Marshal(topics)
	saved := 0
	sections, err := generateAllSectionsFromAI("source", string(encoded), "", nil, func(sectionResult) error { saved++; return nil })
	if err != nil {
		t.Fatal(err)
	}
	if requests != 2 || saved != 2 || len(sections) != 2 || sections[0].Title != "Introduction" || sections[0].Order != 2 || len(sections[0].SubSections) != 1 || sections[0].SubSections[0].Title != "Project Scope" {
		t.Fatalf("topic calls were not split, parsed, and mapped to requested titles: requests=%d saved=%d sections=%+v", requests, saved, sections)
	}
	ensureSiteImagesPlaceholder(sections)
	count := strings.Count(sections[1].ContentHTML, "<site_images></site_images>")
	if count != 1 || strings.Contains(sections[0].ContentHTML, "<site_images>") {
		t.Fatal("site image placeholder must appear only in the Site Description section")
	}
}

func TestGenerateAllSectionsSplitsTopicAfterMaxTokens(t *testing.T) {
	requests := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		requests++
		var payload struct {
			Messages []struct {
				Content string `json:"content"`
			} `json:"messages"`
		}
		if err := json.NewDecoder(req.Body).Decode(&payload); err != nil {
			t.Error(err)
			return
		}
		const topicMarker = "Requested topic and subtopics:\n"
		prompt := payload.Messages[0].Content
		start := strings.Index(prompt, topicMarker)
		end := strings.Index(prompt, "\n\nREQUIREMENTS")
		if start < 0 || end < start {
			t.Error("could not locate requested topics in prompt")
			return
		}
		var requested []sectionPromptTopic
		if err := json.Unmarshal([]byte(strings.TrimSpace(prompt[start+len(topicMarker):end])), &requested); err != nil {
			t.Error(err)
			return
		}
		if len(requested) != 1 {
			t.Errorf("expected one requested topic, got %d", len(requested))
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, "data: {\"type\":\"message_start\",\"message\":{}}\n\n")
		if len(requested[0].SubTopics) > 2 {
			fmt.Fprint(w, "data: {\"type\":\"message_delta\",\"delta\":{\"stop_reason\":\"max_tokens\"}}\n\n")
			fmt.Fprint(w, "data: {\"type\":\"message_stop\"}\n\n")
			return
		}
		section := sectionResult{Title: "Generated title", ContentHTML: "<p>Parent content.</p>"}
		for range requested[0].SubTopics {
			section.SubSections = append(section.SubSections, subSectionResult{Title: "Generated subsection", ContentHTML: "<p>Evidence.</p>"})
		}
		body, _ := json.Marshal([]sectionResult{section})
		delta, _ := json.Marshal(map[string]any{"type": "content_block_delta", "delta": map[string]string{"type": "text_delta", "text": string(body)}})
		fmt.Fprintf(w, "data: %s\n\ndata: {\"type\":\"message_stop\"}\n\n", delta)
	}))
	defer server.Close()
	t.Setenv("CLAUDE_API_KEY", "test-key")
	t.Setenv("CLAUDE_API_BASE_URL", server.URL)

	topic := sectionPromptTopic{Title: "Evaluation", Order: 8, SubTopics: []sectionPromptSubTopic{
		{Title: "Strength", Order: 1}, {Title: "Settlement", Order: 2}, {Title: "Excavation", Order: 3},
	}}
	encoded, _ := json.Marshal([]sectionPromptTopic{topic})
	saved := 0
	sections, err := generateAllSectionsFromAI("source", string(encoded), "", nil, func(sectionResult) error { saved++; return nil })
	if err != nil {
		t.Fatal(err)
	}
	if requests != 3 || saved != 1 || len(sections) != 1 || len(sections[0].SubSections) != 3 {
		t.Fatalf("oversized topic was not split and saved once: requests=%d saved=%d sections=%+v", requests, saved, sections)
	}
	for i, sub := range sections[0].SubSections {
		if sub.Title != topic.SubTopics[i].Title || sub.Order != topic.SubTopics[i].Order {
			t.Errorf("subsection %d did not retain selected title/order: %+v", i, sub)
		}
	}
}

func (r *generationRepo) GetProjectByID(context.Context, uint) (*model.Project, error) {
	return &model.Project{Model: gorm.Model{ID: 10}}, nil
}
func (r *generationRepo) GetReportByProjectID(context.Context, uint) (*model.Report, error) {
	if r.existing == nil {
		return nil, gorm.ErrRecordNotFound
	}
	return r.existing, nil
}
func (r *generationRepo) GetSelectedTopicsWithSubTopics(context.Context, uint) ([]model.ReportTopic, error) {
	return r.topics, nil
}
func (r *generationRepo) CreateReport(_ context.Context, report *model.Report) error {
	r.created++
	report.ID = 6
	return nil
}
func (r *generationRepo) ClaimReportGeneration(context.Context, uint) error {
	r.claimed++
	r.status = model.ReportStatusProcessing
	return nil
}
func (r *generationRepo) UpdateReportStatus(_ context.Context, _ uint, status model.ReportStatus) error {
	r.status = status
	if status == model.ReportStatusFailed {
		r.doneOnce.Do(func() { close(r.done) })
	}
	return nil
}
func (r *generationRepo) GetSupportingFilesByProjectID(context.Context, uint) ([]model.SupportingFile, error) {
	return nil, nil
}
func (r *generationRepo) CreateReportSection(context.Context, *model.ReportSection) error {
	r.saved++
	return nil
}
func (r *generationRepo) CreateReportSectionWithSubSections(_ context.Context, section *model.ReportSection, subSections []model.ReportSubSection) error {
	r.saved++
	section.ID = uint(r.saved)
	section.SubSections = subSections
	return nil
}

type generationUserRepo struct {
	repository.UserRepository
	charged  int
	done     chan struct{}
	doneOnce sync.Once
}

func (r *generationUserRepo) GetById(context.Context, uint) (*model.User, error) {
	return &model.User{}, nil
}
func (r *generationUserRepo) DeductCredits(_ context.Context, _ uint, amount int) error {
	r.charged += amount
	r.doneOnce.Do(func() { close(r.done) })
	return nil
}

func TestGenerateReportHandlesFailuresAndRetries(t *testing.T) {
	for _, tt := range []struct {
		name          string
		gatewayStatus int
		sections      string
		retry         bool
		wantError     bool
	}{
		{"gateway timeout", 524, "", false, true},
		{"missing sections", 200, "[]", false, true},
		{"complete", 200, `[{"title":"Introduction","order":1,"content_html":"<p>Evidence.</p>","sub_sections":[]}]`, false, false},
		{"retry empty failed report", 200, `[{"title":"Introduction","order":1,"content_html":"<p>Evidence.</p>","sub_sections":[]}]`, true, false},
	} {
		t.Run(tt.name, func(t *testing.T) {
			server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
				var payload struct {
					Stream bool `json:"stream"`
				}
				if err := json.NewDecoder(req.Body).Decode(&payload); err != nil || !payload.Stream {
					t.Error("report request must stream")
				}
				if tt.gatewayStatus != 200 {
					w.WriteHeader(tt.gatewayStatus)
					fmt.Fprint(w, "gateway timeout")
					return
				}
				w.Header().Set("Content-Type", "text/event-stream")
				fmt.Fprint(w, "data: {\"type\":\"message_start\",\"message\":{}}\n\n")
				delta, _ := json.Marshal(map[string]any{"type": "content_block_delta", "delta": map[string]string{"type": "text_delta", "text": tt.sections}})
				fmt.Fprintf(w, "data: %s\n\ndata: {\"type\":\"message_stop\"}\n\n", delta)
			}))
			defer server.Close()
			t.Setenv("CLAUDE_API_KEY", "test-key")
			t.Setenv("CLAUDE_API_BASE_URL", server.URL)
			repo := &generationRepo{topics: []model.ReportTopic{{Title: "Introduction", Order: 1}}, done: make(chan struct{})}
			if tt.retry {
				repo.existing = &model.Report{Model: gorm.Model{ID: 6}, Status: model.ReportStatusFailed}
			}
			users := &generationUserRepo{done: repo.done}
			service := &reportService{repo: repo, userRepo: users}
			report, err := service.GenerateReport(context.Background(), 10, "Report", 1)
			if err != nil {
				t.Fatalf("generation should start in the background: %v", err)
			}
			select {
			case <-repo.done:
			case <-time.After(10 * time.Second):
				t.Fatal("background report generation did not finish")
			}
			if tt.wantError {
				if report == nil || report.Status != model.ReportStatusProcessing || repo.status != model.ReportStatusFailed || users.charged != 0 || repo.saved != 0 {
					t.Fatalf("worker failure should be recorded without charging/saving: report=%v status=%s charged=%d saved=%d", report, repo.status, users.charged, repo.saved)
				}
			} else if report.Status != model.ReportStatusProcessing || repo.status != model.ReportStatusCompleted || repo.saved != 1 || users.charged != 9 {
				t.Fatalf("unexpected completion: report=%v status=%s saved=%d charged=%d", report, repo.status, repo.saved, users.charged)
			}
			if tt.retry && repo.created != 0 {
				t.Fatal("retry created a duplicate report")
			}
			if repo.claimed != 1 {
				t.Fatal("generation was not claimed")
			}
		})
	}
}

func TestGenerateReportDoesNotOverwriteOrCreateWithoutTopics(t *testing.T) {
	for _, existing := range []*model.Report{
		nil,
		{Status: model.ReportStatusCompleted},
		{Status: model.ReportStatusProcessing},
		{Status: model.ReportStatusFailed, Sections: []model.ReportSection{{Title: "Existing content"}}},
	} {
		repo := &generationRepo{existing: existing}
		service := &reportService{repo: repo, userRepo: &generationUserRepo{}}
		if _, err := service.GenerateReport(context.Background(), 10, "Report", 1); err == nil {
			t.Fatal("expected validation error")
		}
		if repo.created != 0 || repo.claimed != 0 {
			t.Fatal("validation failure modified the report")
		}
	}
}
