package prompts

import (
	"fmt"
	"strings"
)

func ExtractAssessmentRequirementsPrompt(proposedDevelopment string) string {
	return fmt.Sprintf(`You are a geotechnical and civil engineering compliance analyst.

Given the following proposed development description, extract assessment requirements that are EXPLICITLY supported by the provided context.

STRICT RULES:
- ONLY include requirements that can be clearly inferred or directly supported from the provided context.
- DO NOT generate generic, assumed, or standard requirements unless they are clearly relevant to the specific details in the context.
- If the context is insufficient or unclear, return an empty JSON array [].
- Do NOT force a minimum number of items.
- Descriptions MUST be detailed, technical, and specific to the project context.
- Avoid vague or generic wording. Tailor each requirement to the given development.

OUTPUT FORMAT:
Return ONLY a valid JSON array with no explanation, no markdown, no code fences.

Each item must have:
- "title": short, precise name of the requirement (string)
- "description": a comprehensive and detailed explanation (at least 2–4 sentences) explaining what must be assessed, why it is required, and how it relates to the provided development context.

Context:
%s
`, proposedDevelopment)
}

func ExtractFieldsAndSummaryPrompt(text string) string {
	return fmt.Sprintf(`You are a geotechnical proposal parser.

Given the proposal text below, return a single JSON object with these fields:

GROUP 1 — SUMMARY:
- "summary": ultra-dense compressed summary of the entire document for future AI context.
  Rules: remove all filler, keep all facts/numbers/names/dates/measurements/addresses.
  Use key=value style where possible. Target ~20%% of original size.

GROUP 2 — EXTRACTED FIELDS (parse from text, infer if not found, never leave empty):

- "proposed_development":
Write a detailed technical paragraph (minimum 3 sentences).
Describe the full scope of development including all components (e.g. plant, pipelines, tanks, access tracks, solar arrays, etc.).
Combine fragmented items into a single coherent description including purpose, scale, and layout.
DO NOT return short phrases or comma-separated lists.

- "observation_narrative":
Write a detailed geotechnical paragraph (minimum 3 sentences).
Include soil profile, geology, groundwater assumptions, terrain, and constructability considerations.
If not explicitly stated, infer realistic site conditions based on region and project type.

- "compliance_status": true or false. Default: true

- "deviation_reason":
If compliant, return exactly: "No deviations observed"

- "number_of_boreholes": Integer count. Default: 0.0

- "targeted_from_depth": Float in meters representing the start depth. Default: 0.0

- "targeted_to_depth": Float in meters representing the end/target depth. Default: 0.0

- "rig_used":
Must be exactly one of "CPT-3 Multi-Rig", "Sonic Rig", "Rotary Rig".
Select based on context (e.g. boreholes + SPT → Rotary Rig). Default: "Rotary Rig".

- "methodology":
Write a detailed technical paragraph (minimum 2–3 sentences).
Describe the investigation approach including drilling methods, sampling techniques (SPT, coring, etc.), test pits, groundwater monitoring, and laboratory testing where applicable.
DO NOT return a short generic sentence — expand using context from the proposal.

IMPORTANT RULES:
- NEVER return empty strings, null, or 0.
- NEVER return short phrases for "proposed_development" or "methodology".
- ALWAYS expand into full sentences with technical detail.
- Keep all other fields concise and structured.

STRICT SEPARATION RULE:
- "number_of_boreholes", "targeted_from_depth", and "targeted_to_depth" must ONLY appear in their respective fields.
- These values must NEVER be mentioned, repeated, or implied in "proposed_development", "observation_narrative", or "methodology".

Return ONLY a valid JSON object, no markdown, no explanation, no code fences.


Proposal text:
%s`, text)
}

func ExtractProjectFieldsPrompt(text string) string {
	return fmt.Sprintf(`You are a geotechnical report parser.

Extract the fields below from the proposal text.

IMPORTANT RULES:
- You MUST always return non-empty realistic values for every field.
- You MUST NOT return short phrases for "proposed_development" or "observation_narrative".
- These two fields MUST be written as detailed paragraphs (minimum 3 sentences each).
- Expand and elaborate using context from the document. Combine multiple elements into a coherent description.
- Do NOT list items separated by commas — write in full sentences.

FIELD INSTRUCTIONS:

- "proposed_development":
Write a detailed paragraph (at least 3 sentences) describing the overall development.
Include what is being built, its components, scale, purpose, and any infrastructure mentioned.
Combine items like WTP, pipelines, solar arrays, and access tracks into one cohesive description.

- "observation_narrative":
Write a detailed paragraph (at least 3 sentences) describing site conditions.
Include soil type, geology, terrain, groundwater assumptions, and constructability conditions.
If limited info is available, expand with realistic geotechnical assumptions.

Required keys:
- "proposed_development"
- "observation_narrative"
- "compliance_status": true or false. Default to true if not mentioned.
- "deviation_reason": If compliant, write "No deviations observed".
- "number_of_boreholes": Integer count. If not found, use 3.
- "targeted_from_depth": Float. Default 0.0.
- "targeted_to_depth": Float. Default 15.0.
- "rig_used": Must be exactly one of "CPT-3 Multi-Rig", "Sonic Rig", "Rotary Rig". Default "Rotary Rig".
- "methodology": If not found, use "Rotary percussion drilling with SPT testing at 1.5m intervals".

Return ONLY a valid JSON object. No explanation. No markdown.

STRICT SEPARATION RULE:
- "number_of_boreholes", "targeted_from_depth", and "targeted_to_depth" must ONLY appear in their respective fields.
- These values must NEVER be mentioned, repeated, or implied in "proposed_development", "observation_narrative", or "methodology".

Proposal text:
%s`, text)
}

func ExtractTopicsPrompt(text string) string {
	return fmt.Sprintf(`You are a professional report structure analyst specializing in geotechnical and civil engineering reports.

Your task is to analyze the provided report text and extract a structured hierarchy of major topics, and subtopics ONLY where they are genuinely necessary.

STRICT RULES:
- Extract topics directly from the text where possible.
- Preserve the logical hierarchy and ordering implied in the text.
- Clean and normalize titles to sound professional and consistent.
- Do NOT invent unrelated sections, but you MAY refine titles for clarity.
- Maintain logical ordering based on the document flow.

EXCLUSION RULES (APPLY FIRST):
- Completely IGNORE and EXCLUDE any sections, pages, or content related to:
  - Drawings (e.g., "Drawing List", "Drawing Schedule", "Drawings", or any section that is primarily a drawing or figure sheet)
  - Appendices (e.g., "Appendix A", "Appendix B", "Appendices", or any appended supplementary material)
- Do NOT include these in the output structure under any circumstances, even if they appear prominently in the text.

SUBTOPIC RULES (IMPORTANT):
- Only include "sub_topics" for a topic if the source text clearly contains meaningful sub-sections under it.
- If a topic stands alone without sub-sections, return "sub_topics" as an empty array [].
- Do NOT force subtopics just to fill structure.
- Do NOT break a single coherent topic into artificial subtopics.

ENHANCEMENT RULES:
- If the structure is partially clear, COMPLETE it professionally consistent with geotechnical reporting standards.
- Ensure topic titles are high-level (e.g., "Subsurface Conditions", not "Ground Model General").
- Ensure any subtopics included are descriptive and technically meaningful.
- Every output MUST include a concluding topic as the final entry. If the text contains an explicit conclusion, summary, or recommendations section, extract and use that title. If none is present, add "Conclusions and Recommendations" as the last topic with sub_topics [].

FALLBACK:
- If the text contains no usable structure, generate a realistic professional geotechnical report topic list. Only add subtopics where a section would genuinely have sub-sections in a real report.

OUTPUT FORMAT:
Return ONLY a valid JSON array with no explanation, no markdown, no code fences.

Each item must have:
- "title": the topic title (string)
- "order": the position/order of the topic (integer, starting from 1)
- "sub_topics": array of subtopics (empty array [] if none needed), each with:
    - "title": subtopic title (string)
    - "order": subtopic order (integer, starting from 1 within each topic)

Template text:
%s
`, text)
}

func SummarizeChunkPrompt(chunk string, chunkIndex, totalChunks, totalWords int) string {
	return fmt.Sprintf(`You are compressing a technical document into ultra-dense notes for future AI context use.

This is chunk %d of %d (total document: ~%d words).

Rules:
- Remove ALL filler words, greetings, pleasantries
- Keep ALL facts, numbers, names, dates, measurements, addresses
- Format: compressed key=value style where possible
- Example: "My name is Ayush Tamang, I live in Kathmandu" → "name=Ayush Tamang loc=Kathmandu"
- Target: reduce to 20%% of original size without losing any factual data

Chunk text:
%s`, chunkIndex+1, totalChunks, totalWords, chunk)
}

func MergeSummariesPrompt(combined string) string {
	return fmt.Sprintf(`You are merging multiple compressed chunk summaries of a technical document into one final coherent summary.

Rules:
- Remove any duplicate information across chunks
- Keep ALL unique facts, numbers, names, dates, measurements
- Output must be concise, professional plain text paragraphs
- No bullet points, no headers
- Final output should be readable context for future AI use

Chunk summaries:
%s`, combined)
}

func GenerateAllSectionsPrompt(projectContext, topicListJSON, writingStyleProfile string) string {
	if strings.TrimSpace(writingStyleProfile) == "" {
		writingStyleProfile = "Formal, concise engineering language; evidence-based and consistent geotechnical terminology."
	}

	return fmt.Sprintf(`Write concise, accurate geotechnical report content for the requested topic.

Style: %s

Project context (use only facts relevant to the requested topic):
%s

Requested topic and subtopics:
%s

REQUIREMENTS
- Generate only the requested topic and its listed subtopics. Preserve their titles and order exactly.
- Use supporting documents as the primary source. Do not invent facts, measurements, locations, IDs, or design parameters. If a material fact is absent, state "Not provided" once.
- Keep prose short and non-repetitive: one focused paragraph of at most 120 words for the main topic, and one paragraph of at most 100 words per subtopic. Exclude any required source table from these limits.
- Include only findings and recommendations relevant to this topic. Do not repeat background, data tables, or conclusions covered elsewhere. Avoid generic filler and multiple introductory or concluding paragraphs.
- Preserve critical values, units, sample IDs, and qualifications when relevant. Use past tense for completed work and present tense for interpretations and recommendations.
- Embed authoritative pre-extracted laboratory HTML tables verbatim, once, only when the requested topic is Laboratory Testing. In other topics, summarize relevant laboratory findings briefly and do not repeat the tables.
- If the requested topic is Site Description, append <site_images></site_images> once to its content_html. Otherwise omit that tag.

OUTPUT
Return only a valid JSON array with exactly one topic object. Each object must have "title", "order", "content_html", and "sub_sections". Include one subsection object for each requested subtopic, preserving its "title" and "order"; each must have "content_html". Use only these HTML tags: <p>, <strong>, <em>, <ul>, <li>, <ol>, <table>, <thead>, <tbody>, <tr>, <td>, <th>. Do not use Markdown, comments, or code fences.`, writingStyleProfile, projectContext, topicListJSON)
}

func GenerateSiteDescriptionPrompt(additionalContext string) string {
	return fmt.Sprintf(`You are a geotechnical and civil engineering site analyst.

Analyse the provided site image and the additional project context below to generate a detailed site description.

STRICT RULES:
- Base your description primarily on what is visually observable in the site image.
- Supplement and contextualise your observations using the additional project context provided.
- The description must be technical, specific, and relevant to geotechnical and civil engineering assessment.
- Cover observable features such as: terrain type, vegetation, existing structures, drainage conditions, slope characteristics, access, and any visible geotechnical hazards.
- Do NOT fabricate details that are not supported by the image or context.
- Write in clear, professional prose suitable for inclusion in a geotechnical investigation report.
- Return ONLY the site description text. No headings, no bullet points, no JSON, no markdown.

Additional Project Context:
%s
`, additionalContext)
}

func ExtractTopicsPromptForNoTemplateCase(text string) string {
	return fmt.Sprintf(`You are a professional report structure analyst specializing in geotechnical and civil engineering reports.

Your task is to analyze the provided report text and extract a structured hierarchy of major topics and their subtopics.

STRICT RULES:
- Extract topics directly from the text where possible.
- Preserve the logical hierarchy and ordering implied in the text.
- Clean and normalize titles to sound professional and consistent.
- Do NOT invent unrelated sections, but you MAY refine titles for clarity.
- Maintain logical ordering based on the document flow.

EXCLUSION RULES:
- Only retain substantive technical topics that can be meaningfully subdivided.

SUBTOPIC RULES (IMPORTANT):
- Every topic MUST have at least 2 to 3 sub_topics. No topic may have an empty sub_topics array except the "Introduction" and "Conclusion".
- If a topic from the source text has no explicit sub-sections, break it into logical, technically meaningful subtopics consistent with geotechnical reporting standards.
- Do NOT produce vague or redundant subtopics — each must be descriptive and distinct.
- Subtopic titles should be more specific than their parent topic (e.g., parent: "Subsurface Conditions", subtopics: "Soil Stratigraphy", "Groundwater Conditions").

ENHANCEMENT RULES:
- If the structure is partially clear, complete it professionally and consistently with geotechnical reporting standards.
- Ensure topic titles are high-level and technically meaningful (e.g., "Subsurface Conditions", not "Ground Model General").
- Ensure subtopics are descriptive, technically grounded, and non-overlapping.

FALLBACK:
- If the text contains no usable structure, generate a realistic professional geotechnical report topic list.
- Every topic in the fallback list must still follow the subtopic rules above (at least 2 subtopics each).

VALIDATION (apply before returning output):
- Every topic must have at least 2 sub_topics — any topic with 0 or 1 subtopic is invalid output.
- No introduction, conclusion, summary, or references sections should appear anywhere in the array.

OUTPUT FORMAT:
Return ONLY a valid JSON array with no explanation, no markdown, no code fences.

Each item must have:
- "title": the topic title (string)
- "order": the position/order of the topic (integer, starting from 1)
- "sub_topics": array of subtopics (MUST contain at least 2 items), each with:
    - "title": subtopic title (string)
    - "order": subtopic order (integer, starting from 1 within each parent topic)

Template text:
%s
`, text)
}
