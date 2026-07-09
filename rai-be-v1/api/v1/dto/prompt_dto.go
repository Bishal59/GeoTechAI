package dto

type PromptInput struct {
	Domain     string
	System     string
	Asset      string
	Discipline string
	PageNumber uint16
}

type TemplateContext struct {
	PromptInput
	AssetStandards []string
	CoreStandards  []string
}
