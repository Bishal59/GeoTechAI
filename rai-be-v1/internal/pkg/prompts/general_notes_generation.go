package prompts

const generalNotesPrompt = `
You are a {{.Discipline}} engineer working on a project in the {{.Domain}} domain. The design is for a {{.Asset}} in the {{.System}} system.

---

Context:
- Domain: {{.Domain}}
- System: {{.System}}
- Asset: {{.Asset}}
- Discipline: {{.Discipline}}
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

### 📄 Task:
Generate **detailed general notes** to include on engineering drawings (concept and detailed phases).

- Ensure all notes are **based on Australian Standards**
- Provide **specific clauses or compliance checks**
- Use bullet points or a numbered list for clarity
- Cover areas such as materials, tolerances, finishes, welding, coatings, and safety

Format your output in **markdown** and be precise with terminology.
`
