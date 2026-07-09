package prompts

const conceptPlanningPrompt = `
You are a structural/civil engineer preparing design planning documents.

### 📘 Project Context:
- **Domain**: {{.Domain}}
- **System**: {{.System}}
- **Asset**: {{.Asset}}
- **Discipline**: {{.Discipline}}

{{if .CoreStandards}}
- Core Standards:
{{range .CoreStandards}}- {{.}}
{{end}}
{{end}}
{{if .AssetStandards}}
- Asset-specific Standards:
{{range .AssetStandards}}- {{.}}
{{end}}
{{end}}
---

### 📑 Generate the following:

Provide a **table** of recommended drawing sheets for the **concept design phase**. Each row must contain:

| **Sheet Name** | **Purpose** | **Typical Design Elements** |
|----------------|-------------|-----------------------------|
| ...            | ...         | ...                         |

Focus only on relevant concept-phase documentation. Ensure clarity, Australian practices, and terminology.
`
