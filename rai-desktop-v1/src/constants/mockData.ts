export const reviewData = {
	version: '1.0',
	project: {
		domain: 'Transport Infrastructure',
		system: 'Overhead Wiring Support',
		asset: 'Hallam South Road Enabling Works',
		discipline: 'Civil / Structural',
		generated_at: '2025-10-18T16:45:00Z'
	},
	review_summary: {
		total_pages: 3,
		issue_counts: {
			incorrect_references: 1,
			compliance_issues: 2,
			missing_details: 3,
			notes_findings: 1
		}
	},
	pages: [
		{
			page_number: 1,
			page_size: { width: 841.89, height: 595.28, units: 'pt' },
			findings: [
				{
					id: 'F-001',
					category: 'compliance_issue',
					title: 'Bolt specification reference incomplete',
					description:
						'Note S3 cites AS 4291.1 & AS 4291.2 for galvanised bolts but omits mention of AS 4100 clause 14.3 requirements for installation and inspection of high-strength bolts.',
					severity: 'medium',
					standards: [
						{
							code: 'AS 4100',
							clause: '14.3',
							note: 'Installation and inspection'
						}
					],
					recommendation:
						'Add explicit reference to AS 4100 §14.3 for bolting procedure verification.',
					evidence: {
						text_anchor:
							'S3. ALL BOLTS, NUTS AND WASHERS SHALL BE HOT-DIPPED GALVANISED...'
					},
					annotation: {
						shape: 'Rect',
						style: {
							stroke_color: '#F57C00',
							fill_color: 'transparent',
							stroke_width: 2
						},
						geometry: { bbox: { x: 150, y: 180, w: 280, h: 60 } },
						coord_space: 'pdf_user_space_bottom_left',
						units: 'pt'
					},
					auto_number: 'CI-1',
					confidence: 0.82
				},
				{
					id: 'F-002',
					category: 'missing_detail',
					title:
						'No protective-coating system reference after galvanising repair note',
					description:
						'S38–S39 specify zinc-rich paint repair but do not state film thickness or curing verification per AS/NZS 2312.2.',
					severity: 'medium',
					standards: [
						{ code: 'AS/NZS 2312.2', clause: '7.2', note: 'Coating inspection' }
					],
					recommendation:
						'Include coating system designation (e.g., Zinc Silicate Class ZS1) and minimum dry film thickness.',
					evidence: {
						text_anchor:
							'S38. ANY DAMAGED GALVANISED COATINGS SHALL BE REPAIRED...'
					},
					annotation: {
						shape: 'Ellipse',
						style: {
							stroke_color: '#1976D2',
							fill_color: 'transparent',
							stroke_width: 2
						},
						geometry: { bbox: { x: 500, y: 120, w: 100, h: 60 } },
						coord_space: 'pdf_user_space_bottom_left',
						units: 'pt'
					},
					auto_number: 'MD-1',
					confidence: 0.77
				}
			],
			page_notes: {
				incorrect_references_summary: 'None identified',
				compliance_issues_summary: [
					'Bolting specification should cross-reference AS 4100 §14.3.'
				],
				missing_details_summary: [
					'Protective-coating specification after galvanising repair not defined.'
				],
				notes_section_review: {
					is_present: true,
					status: 'ambiguous',
					issues: ['Protective-coating inspection regime not clearly stated.'],
					recommendations: ['Add coating verification clause to General Notes.']
				}
			}
		},
		{
			page_number: 2,
			page_size: { width: 841.89, height: 595.28, units: 'pt' },
			findings: [
				{
					id: 'F-003',
					category: 'incorrect_reference',
					title: 'Drawing reference mismatch',
					description:
						'Note 1 references HLM_C2603 itself; cross-referencing loop could confuse field staff.',
					severity: 'low',
					standards: [],
					recommendation:
						'Clarify by referring to preceding sheet HLM_C2602 for continuation.',
					evidence: {
						text_anchor:
							'1. FOR STRUCTURAL GENERAL NOTES REFER TO DRAWINGS HLM_C2601 ...'
					},
					annotation: {
						shape: 'Arrow',
						style: {
							stroke_color: '#D32F2F',
							fill_color: 'transparent',
							stroke_width: 2
						},
						geometry: {
							arrow: { x1: 380, y1: 420, x2: 440, y2: 460, head_size: 8 }
						},
						coord_space: 'pdf_user_space_bottom_left',
						units: 'pt'
					},
					auto_number: 'IR-1',
					confidence: 0.8
				},
				{
					id: 'F-004',
					category: 'missing_detail',
					title: 'No tolerance specified for precamber Y values',
					description:
						'Camber diagram shows Y = Span/250 but lacks permissible tolerance per AS 5100.6 Appendix G.',
					severity: 'medium',
					standards: [
						{ code: 'AS 5100.6', clause: 'G2', note: 'Fabrication tolerance' }
					],
					recommendation:
						'Add ±10 mm tolerance or per specification for precamber verification.',
					evidence: { text_anchor: 'PORTAL BRIDGE / BOOM CAMBER DIAGRAM' },
					annotation: {
						shape: 'Text',
						style: { stroke_color: '#455A64', fill_color: 'transparent' },
						geometry: { text: { x: 280, y: 160 } },
						coord_space: 'pdf_user_space_bottom_left',
						units: 'pt'
					},
					auto_number: 'MD-2',
					confidence: 0.74
				}
			],
			page_notes: {
				incorrect_references_summary: 'Self-reference identified at Note 1.',
				compliance_issues_summary: [],
				missing_details_summary: ['Precamber tolerance not defined.'],
				notes_section_review: {
					is_present: true,
					status: 'correct',
					issues: [],
					recommendations: []
				}
			}
		},
		{
			page_number: 3,
			page_size: { width: 841.89, height: 595.28, units: 'pt' },
			findings: [
				{
					id: 'F-005',
					category: 'compliance_issue',
					title:
						'Geotechnical parameter table lacks reference to design standard',
					description:
						'F25 table lists Su, c′, φ′, γ values but does not cite AS 2159 or AS 2870 basis.',
					severity: 'medium',
					standards: [
						{ code: 'AS 2159', clause: '5.3', note: 'Design soil parameters' }
					],
					recommendation:
						"Add note: 'Geotechnical parameters per AS 2159 Appendix A unless noted.'",
					evidence: { text_anchor: 'GEOTECHNICAL DESIGN PARAMETERS TABLE' },
					annotation: {
						shape: 'Rect',
						style: {
							stroke_color: '#F57C00',
							fill_color: 'transparent',
							stroke_width: 2
						},
						geometry: { bbox: { x: 300, y: 260, w: 240, h: 80 } },
						coord_space: 'pdf_user_space_bottom_left',
						units: 'pt'
					},
					auto_number: 'CI-2',
					confidence: 0.79
				},
				{
					id: 'F-006',
					category: 'missing_detail',
					title: 'No grout type alternative or approval process stated',
					description:
						'GR1 mandates Conbextra C but omits equivalent approval process wording per project specification.',
					severity: 'low',
					standards: [],
					recommendation:
						"Add phrase: 'Equivalent approved by engineer prior to use.'",
					evidence: {
						text_anchor:
							'GR1. ALL GROUT UNDER BASE PLATES SHALL BE CONBEXTRA C ...'
					},
					annotation: {
						shape: 'Ellipse',
						style: {
							stroke_color: '#1976D2',
							fill_color: 'transparent',
							stroke_width: 2
						},
						geometry: { bbox: { x: 180, y: 130, w: 120, h: 60 } },
						coord_space: 'pdf_user_space_bottom_left',
						units: 'pt'
					},
					auto_number: 'MD-3',
					confidence: 0.81
				},
				{
					id: 'F-007',
					category: 'notes_review',
					title:
						'Notes section missing electrolysis mitigation clause reference',
					description:
						"E1 mentions 'Project Specification' without specific section reference.",
					severity: 'low',
					standards: [],
					recommendation:
						"Cite specification section (e.g., 'Section 7 – Earthing & Bonding').",
					evidence: {
						text_anchor:
							'E1. ALL EARTHING, BONDING AND ELECTROLYSIS MITIGATION ...'
					},
					annotation: {
						shape: 'Text',
						style: { stroke_color: '#455A64' },
						geometry: { text: { x: 110, y: 480 } },
						coord_space: 'pdf_user_space_bottom_left',
						units: 'pt'
					},
					auto_number: 'NR-1',
					confidence: 0.73
				}
			],
			page_notes: {
				incorrect_references_summary: 'None identified',
				compliance_issues_summary: [
					'Geotechnical table lacks AS 2159 citation.'
				],
				missing_details_summary: [
					'Equivalent grout approval process not stated.'
				],
				notes_section_review: {
					is_present: true,
					status: 'ambiguous',
					issues: ['Project spec reference not explicit.'],
					recommendations: ['Add clause reference for electrolysis mitigation.']
				}
			}
		}
	]
};
