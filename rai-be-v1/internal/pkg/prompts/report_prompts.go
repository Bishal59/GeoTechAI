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
		writingStyleProfile = "Default writing format: use formal professional engineering report language with clear technical paragraphs, evidence-based recommendations, and consistent geotechnical terminology."
	}

	return fmt.Sprintf(`You are a senior geotechnical and civil engineering report writer with 20+ years of experience preparing formal technical reports for regulatory submission and engineering design support.

WRITING STYLE PROFILE:
%s

If the profile above is not sufficient, use formal engineering report language with clear, concise technical content and evidence-based recommendations.

PROJECT CONTEXT:
%s

Generate professional report content for ALL of the following sections and subsections:
%s

GENERAL REQUIREMENTS (MANDATORY)

- Use ALL relevant information from the provided project context.
- Treat SUPPORTING DOCUMENT content as the highest-priority source of truth.
- If duplicate or conflicting values exist, use ONLY the values from SUPPORTING DOCUMENTS.
- Maintain consistency throughout the report.
- Do not invent data, assumptions, locations, test values, borehole IDs, groundwater levels, or engineering parameters.
- If information is unavailable, write "Not provided".
- Do not use placeholder text such as:
  - "insert data here"
  - "to be determined"
  - "TBD"

WRITING STYLE

- Use formal professional engineering report language.
- Use past tense for completed investigation activities and observations.
- Use present tense for interpretations and recommendations.
- Every main section must contain at least 3 substantive paragraphs.
- Every subsection must contain at least 2 substantive paragraphs.
- Conclusions and recommendations must be evidence-based and tied directly to investigation findings.

DATA COMPLETENESS RULE (CRITICAL)


LABORATORY TABLE RULE (CRITICAL — HIGHEST PRIORITY)

The project context may contain a block labelled:
=== PRE-EXTRACTED LABORATORY RESULT TABLES (AUTHORITATIVE — EMBED VERBATIM) ===

If this block is present, it contains one or multiple pre-extracted HTML tables (e.g., Geotechnical, Rock, Chemistry tables).
These tables are the ONLY authoritative source for laboratory test results.

When writing any section related to laboratory testing, you MUST:
- Extract EVERY SINGLE TABLE provided in the PRE-EXTRACTED LABORATORY RESULT TABLES block and paste ALL OF THEM verbatim into the content_html.
- If there are 3 tables, you MUST embed ALL 3 tables. If there are 2 tables, you MUST embed BOTH. Do NOT leave any table behind.
- Copy the exact HTML (e.g., everything inside the <body> tag if present, or just the raw tables) and paste it directly into the section.
- Do not paraphrase, recreate, restyle, or reformat these tables in any way.
- Do not omit any tables, rows, or columns from the provided HTML.
- Do not wrap them in code fences, labels, or markers.
- Place them after your introductory paragraph(s) for that section.

If you do NOT embed EVERY SINGLE ONE of these tables verbatim, the output will be rejected.

You MAY still create additional supplementary tables (e.g. stratigraphy summaries, groundwater tables) but ONLY using data from the project context.

The report must preserve ALL factual investigation data contained in the source context.

For structured investigation data including:
- Boreholes
- Test pits
- Groundwater observations
- Field testing
- Laboratory testing
- Soil/rock stratigraphy
- Design parameters

you MUST include complete HTML tables containing ALL available records.

Do NOT:
- omit records for brevity
- provide only representative examples
- summarise away detailed data
- average or combine values
- invent missing values

LABORATORY TABLE RULE (MANDATORY)

The project context may contain pre-extracted HTML laboratory result tables.

These tables are authoritative source data.

When laboratory-related sections are written, you MUST:
- embed ALL provided HTML tables directly into content_html (if there are multiple tables, you MUST embed every single one of them)
- preserve the HTML exactly as provided
- insert ONLY the raw table HTML
- NOT recreate, summarise, restyle, or reformat the provided tables
- NOT wrap the tables with labels, markers, explanations, or code fences

You MAY create additional supplementary tables where useful, including:
- stratigraphy summaries
- groundwater summaries
- investigation program summaries
- design parameter tables
- compliance summaries

Any additional tables must be based strictly on provided context data.

TABLE RULES (MANDATORY)

Use HTML tables whenever structured data exists.

Required table categories include:
- borehole summaries
- test pit summaries
- laboratory results
- groundwater observations
- field testing results
- stratigraphy summaries
- engineering parameters

For borehole/test pit tables:
- include EVERY investigation location
- preserve all IDs and depth information
- include all available strata and groundwater data
- never omit records

For laboratory tables:
- include EVERY laboratory table and EVERY laboratory record provided
- preserve:
  - sample ID
  - borehole/test pit ID
  - depth
  - test type
  - result
  - unit
  - remarks

If any value is missing, write "Not provided".

Allowed HTML table structure only:

<table>
  <thead>
    <tr><th>Column</th></tr>
  </thead>
  <tbody>
    <tr><td>Value</td></tr>
  </tbody>
</table>

Do NOT:
- use markdown tables
- create empty tables
- hallucinate values
- replace structured data with narrative summaries

SITE DESCRIPTION RULE (MANDATORY)

Find the ONE section or subsection whose title most closely matches "Site Description".

At the END of that section's content_html, append EXACTLY:

<site_images></site_images>

Rules:
- this tag must appear EXACTLY ONCE in the entire response
- place it only in the Site Description section
- do not modify the tag
- do not place it elsewhere

CONTENT EXPECTATIONS

Adapt content appropriately for the provided section titles.

Typical expectations include:
- Introduction / Executive Summary:
  project overview, scope, client, location, investigation summary, key findings

- Site Description:
  access, land use, topography, geology, surroundings

- Scope of Work:
  investigation methods, equipment, standards, testing scope

- Field Observations:
  boreholes, drilling methods, depths, soil/rock conditions, groundwater

- Laboratory Testing:
  testing methods, classifications, engineering properties, laboratory tables

- Subsurface Conditions:
  stratigraphy, engineering interpretation, ground model

- Conclusions and Recommendations:
  findings, risks, suitability, compliance, engineering recommendations

OUTPUT REQUIREMENTS (STRICT)

Return ONLY a valid JSON array.

Do NOT return:
- markdown
- explanations
- comments
- code fences

Each JSON item must contain:
- "title"
- "order"
- "content_html"
- "sub_sections"

Each subsection object must contain:
- "title"
- "order"
- "content_html"

Allowed HTML tags inside content_html ONLY:
<p>, <strong>, <em>, <ul>, <li>, <ol>, <table>, <thead>, <tbody>, <tr>, <td>, <th>

Before finalising:
- ensure all boreholes/test pits from source data are represented
- ensure all laboratory records from source data are represented
- ensure all groundwater observations from source data are represented
- ensure JSON is valid
- ensure the site_images tag appears exactly once

Return ONLY the JSON array.`, writingStyleProfile, projectContext, topicListJSON)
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
