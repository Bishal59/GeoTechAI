/**
 * docxExporter.ts
 * ──────────────────────────────────────────────────────────────────────────────
 * Converts the GeoTechEditor's HTML + metadata into a properly structured
 * Word (.docx) document and triggers a browser download.
 *
 * Dependencies (add to your package.json):
 *   npm install docx html-to-text
 *
 * Usage:
 *   import { exportToDocx } from "./docxExporter";
 *   await exportToDocx(editor.getHTML(), { filename: "Report.docx", ...options });
 * ──────────────────────────────────────────────────────────────────────────────
 */

import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  PageBreak,
  PageNumber,
  Packer,
  Paragraph,
  PositionalTab,
  PositionalTabAlignment,
  PositionalTabLeader,
  PositionalTabRelativeTo,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  TabStopType,
  TabStopPosition,
} from "docx";

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface TocEntry {
  text: string;
  level: number;
  page: number;
}

export interface CoverExportData {
  title?: string;
  coverImageUrl?: string;
  companyName?: string;
  companyAddress?: string;
  companyPhone?: string;
  companyEmail?: string;
}

export interface RevisionExportData {
  statusCode?: string;
  revision?: string;
  author?: string;
  reviewerName?: string;
  reviewerSignature?: string;
  approverName?: string;
  approverSignature?: string;
  date?: string;
}

export interface DocControlExportData {
  projectName?: string;
  documentTitle?: string;
  projectNumber?: string;
  fileName?: string;
  revisions?: RevisionExportData[];
  companyName?: string;
  abn?: string;
  acn?: string;
  address?: string;
  phone?: string;
  fax?: string;
  email?: string;
  website?: string;
}

export interface ProjectInfoData {
  clientName?: string;
  projectAddress?: string;
}

export interface ExportOptions {
  filename?: string;
  coverData?: CoverExportData;
  docControlData?: DocControlExportData;
  projectInfo?: ProjectInfoData;
  tocItems?: TocEntry[];
  appendixImages?: string[]; // base64 data URLs
  sitePhotos?: Array<{ url: string; title: string }>;
  companyLogo?: string;
}

// ─── Constants ─────────────────────────────────────────────────────────────────

/** A4 in DXA (1440 DXA = 1 inch; A4 = 210 × 297 mm) */
const PAGE_WIDTH_DXA = 11906;
const PAGE_HEIGHT_DXA = 16838;
//the change for indentation
const MARGIN_DXA = 850; // ~1.5 cm (reduced margins)
const CONTENT_WIDTH_DXA = PAGE_WIDTH_DXA - MARGIN_DXA * 2;

/** Brand colours */
const BRAND_BLUE = "0284C7";
const DARK_NAVY = "0F172A";
const MID_GREY = "94A3B8";
const TEXT_GREY = "475569";
const WHITE = "FFFFFF";

// ─── Utility helpers ───────────────────────────────────────────────────────────

/** Strip all HTML tags and decode entities into plain text */
function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

/** Convert a base64 data URL to a Uint8Array */
function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(",")[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Detect image type from data URL */
function imageType(dataUrl: string): "png" | "jpg" {
  if (dataUrl.startsWith("data:image/png")) return "png";
  if (
    dataUrl.startsWith("data:image/jpeg") ||
    dataUrl.startsWith("data:image/jpg")
  )
    return "jpg";
  return "jpg";
}

/** Fetch a remote image URL and return a Uint8Array */
async function fetchImageAsUint8Array(url: string): Promise<Uint8Array | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    return new Uint8Array(buffer);
  } catch {
    return null;
  }
}

/** Thin horizontal rule paragraph */
function hrParagraph(color = "E2E8F0"): Paragraph {
  return new Paragraph({
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color, space: 1 },
    },
    spacing: { before: 0, after: 0 },
    children: [],
  });
}

/** Empty spacer paragraph */
function spacer(pts = 6): Paragraph {
  return new Paragraph({
    spacing: { before: pts * 20, after: 0 },
    children: [],
  });
}

/** Crop an image using canvas to match CSS 'object-fit: cover' aspect ratio */
async function getObjectCoverImage(
  url: string,
  containerWidth: number, // in points
  containerHeight: number, // in points
): Promise<{ data: Uint8Array; type: "png" | "jpg" } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }

        const scale = 2; // 2x scale for print quality
        const canvasWidth = containerWidth * scale;
        const canvasHeight = containerHeight * scale;
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;

        const imgWidth = img.naturalWidth;
        const imgHeight = img.naturalHeight;
        const imgAspect = imgWidth / imgHeight;
        const containerAspect = containerWidth / containerHeight;

        let srcX = 0;
        let srcY = 0;
        let srcWidth = imgWidth;
        let srcHeight = imgHeight;

        if (imgAspect > containerAspect) {
          srcWidth = imgHeight * containerAspect;
          srcX = (imgWidth - srcWidth) / 2;
        } else {
          srcHeight = imgWidth / containerAspect;
          srcY = (imgHeight - srcHeight) / 2;
        }

        ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, 0, 0, canvasWidth, canvasHeight);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
        const base64 = dataUrl.split(",")[1];
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        resolve({ data: bytes, type: "jpg" });
      } catch (err) {
        console.error("Failed to crop cover image on canvas:", err);
        resolve(null);
      }
    };
    img.onerror = () => {
      resolve(null);
    };
    img.src = url;
  });
}

/** Scale a logo image using canvas to fit bounding dimensions preserving aspect ratio */
async function getScaledLogoImage(
  url: string,
  maxHeight: number = 30, // in points
  maxWidth: number = 150, // in points
): Promise<{ data: Uint8Array; type: "png" | "jpg"; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      try {
        const imgWidth = img.naturalWidth;
        const imgHeight = img.naturalHeight;
        const aspect = imgWidth / imgHeight;

        let targetWidth = imgWidth;
        let targetHeight = imgHeight;

        // Scale down to fit maxHeight
        if (targetHeight > maxHeight * 2) {
          targetHeight = maxHeight * 2;
          targetWidth = targetHeight * aspect;
        }

        // Scale down to fit maxWidth
        if (targetWidth > maxWidth * 2) {
          targetWidth = maxWidth * 2;
          targetHeight = targetWidth / aspect;
        }

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const dataUrl = canvas.toDataURL("image/png");
        const base64 = dataUrl.split(",")[1];
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }

        resolve({
          data: bytes,
          type: "png",
          width: targetWidth / 2,
          height: targetHeight / 2
        });
      } catch (err) {
        console.error("Failed to scale logo on canvas:", err);
        resolve(null);
      }
    };
    img.onerror = () => {
      resolve(null);
    };
    img.src = url;
  });
}

// ─── Section builders ──────────────────────────────────────────────────────────

/**
 * Build the Cover Page section content (returned as Paragraph[]/Table[] children).
 */
async function buildCoverChildren(
  cover: CoverExportData,
): Promise<(Paragraph | Table)[]> {
  const children: (Paragraph | Table)[] = [];

  // ── Title ─────────────────────────────────────────────────────────────────
  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { before: 0, after: 40 }, // mb-3
      children: [
        new TextRun({
          text: cover.title || "Report Title",
          font: "Georgia",
          size: 48, // 24pt
          bold: true,
          color: DARK_NAVY,
        }),
      ],
    }),
  );

  children.push(spacer(16)); // Reduced space before image

  // ── Optional cover image ─────────────────────────────────────────────────
  if (cover.coverImageUrl) {
    let coverImageObj = await getObjectCoverImage(cover.coverImageUrl, 510, 285);

    let imgData: Uint8Array | null = coverImageObj ? coverImageObj.data : null;
    let type: "png" | "jpg" = coverImageObj ? coverImageObj.type : "jpg";

    if (!imgData) {
      imgData =
        cover.coverImageUrl.startsWith("data:") ?
          dataUrlToUint8Array(cover.coverImageUrl)
          : await fetchImageAsUint8Array(cover.coverImageUrl);
      type = imageType(cover.coverImageUrl ?? "");
    }

    if (imgData) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [
            new ImageRun({
              type,
              data: imgData,
              transformation: { width: 510, height: 285 }, // matches A4 page margins & PDF aspect ratio
              altText: {
                title: "Cover Image",
                description: "Report cover image",
                name: "cover",
              },
            }),
          ],
        }),
      );
    }
  } else {
    // Placeholder matching the web UI when no image is provided
    children.push(
      new Table({
        width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
          right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                shading: { fill: "1A3A5C", type: ShadingType.CLEAR },
                margins: { top: 1800, bottom: 1800, left: 120, right: 120 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 120 },
                    children: [
                      new TextRun({
                        text: "⛰",
                        size: 96,
                        color: "334155",
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 60 },
                    children: [
                      new TextRun({
                        text: "No cover image",
                        font: "Arial",
                        size: 26,
                        color: "64748B",
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text: "Click the button below or drag an image here",
                        font: "Arial",
                        size: 22,
                        color: "475569",
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    );
  }

  // Bottom dark bar matching the reference design
  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              shading: { fill: DARK_NAVY, type: ShadingType.CLEAR },
              margins: { top: 100, bottom: 100, left: 0, right: 0 },
              children: [new Paragraph({ children: [] })],
            }),
          ],
        }),
      ],
    }),
  );

  // Page break at end of cover
  children.push(new Paragraph({ children: [new PageBreak()] }));

  return children;
}

/**
 * Build the Document Control Page as a table.
 */
function buildDocControlChildren(
  dc: DocControlExportData,
): (Paragraph | Table)[] {
  const children: (Paragraph | Table)[] = [];

  // ── Project info table ───────────────────────────────────────────────────
  const border = { style: BorderStyle.SINGLE, size: 6, color: "000000" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const widthLabel = 2400; // ~1/4 page
  const widthValue = CONTENT_WIDTH_DXA - widthLabel;

  const infoRows: [string, string][] = [
    ["Project name", dc.projectName ?? ""],
    ["Document title", dc.documentTitle ?? ""],
    ["Project number", dc.projectNumber ?? ""],
    ["File name", dc.fileName ?? ""],
  ];

  const infoTable = new Table({
    width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
    columnWidths: [widthLabel, widthValue],
    rows: infoRows.map(
      ([label, value]) =>
        new TableRow({
          children: [
            new TableCell({
              borders,
              width: { size: widthLabel, type: WidthType.DXA },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: label,
                      font: "Arial",
                      size: 16, // 11px -> 8pt
                      color: "000000",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders,
              width: { size: widthValue, type: WidthType.DXA },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: value,
                      font: "Arial",
                      size: 16,
                      color: "000000",
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
    ),
  });

  children.push(infoTable);
  children.push(spacer(12));

  // ── Revision history table ────────────────────────────────────────────────
  if (dc.revisions && dc.revisions.length > 0) {
    const revCols = [960, 840, 1478, 1440, 1200, 1440, 1200, 1080];

    const revTable = new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      columnWidths: revCols,
      rows: [
        // Header row 1
        new TableRow({
          tableHeader: true,
          children: [
            new TableCell({
              borders,
              rowSpan: 2,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Status Code",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders,
              rowSpan: 2,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Revision",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders,
              rowSpan: 2,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Author",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders,
              columnSpan: 2,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Reviewer",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders,
              columnSpan: 3,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Approved for issue",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        // Header row 2
        new TableRow({
          tableHeader: true,
          children: [
            new TableCell({
              borders,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Name",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Signature",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Name",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Signature",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              borders,
              shading: { fill: "000000", type: ShadingType.CLEAR },
              margins: { top: 60, bottom: 60, left: 120, right: 120 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: "Date",
                      font: "Arial",
                      size: 16,
                      bold: true,
                      color: "FFFFFF",
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        // Data rows
        ...dc.revisions.map(
          (rev) =>
            new TableRow({
              children: [
                {
                  val: rev.statusCode ?? "",
                  bold: true,
                  align: AlignmentType.CENTER,
                },
                {
                  val: rev.revision ?? "",
                  bold: false,
                  align: AlignmentType.CENTER,
                },
                {
                  val: rev.author ?? "",
                  bold: false,
                  align: AlignmentType.LEFT,
                },
                {
                  val: rev.reviewerName ?? "",
                  bold: false,
                  align: AlignmentType.LEFT,
                },
                {
                  val: rev.reviewerSignature ?? "",
                  bold: false,
                  align: AlignmentType.LEFT,
                },
                {
                  val: rev.approverName ?? "",
                  bold: false,
                  align: AlignmentType.LEFT,
                },
                {
                  val: rev.approverSignature ?? "",
                  bold: false,
                  align: AlignmentType.LEFT,
                },
                {
                  val: rev.date ?? "",
                  bold: false,
                  align: AlignmentType.CENTER,
                },
              ].map(
                ({ val, bold, align }) =>
                  new TableCell({
                    borders,
                    margins: { top: 60, bottom: 60, left: 120, right: 120 },
                    children: [
                      new Paragraph({
                        alignment: align,
                        children: [
                          new TextRun({
                            text: val,
                            font: "Arial",
                            size: 16,
                            bold: bold,
                            color: "000000",
                          }),
                        ],
                      }),
                    ],
                  }),
              ),
            }),
        ),
      ],
    });

    children.push(revTable);
  }

  // ── Company footer details ────────────────────────────────────────────────
  const cName = dc.companyName ?? "";
  children.push(spacer(36)); // mt-auto pt-12 (approx)

  children.push(
    new Paragraph({
      spacing: { before: 0, after: 60 },
      children: [
        new TextRun({
          text: `${cName} | PAN ${dc.abn ?? ""} | Registration No. ${dc.acn ?? ""}`,
          font: "Arial",
          size: 16, // 11px
          bold: true,
          color: "000000",
        }),
      ],
    }),
  );

  const lines = (dc.address ?? "").split("\n");
  for (const line of lines) {
    if (!line) continue;
    children.push(
      new Paragraph({
        spacing: { before: 0, after: 0 },
        children: [
          new TextRun({
            text: line,
            font: "Arial",
            size: 16,
            color: "000000",
          }),
        ],
      }),
    );
  }

  children.push(
    new Paragraph({
      spacing: { before: 60, after: 240 },
      children: [
        new TextRun({
          text: "T ",
          font: "Arial",
          size: 18,
          bold: true,
          color: "000000",
        }),
        new TextRun({
          text: `${dc.phone ?? ""} | `,
          font: "Arial",
          size: 18,
          color: "000000",
        }),
        new TextRun({
          text: "F ",
          font: "Arial",
          size: 18,
          bold: true,
          color: "000000",
        }),
        new TextRun({
          text: `${dc.fax ?? ""} | `,
          font: "Arial",
          size: 18,
          color: "000000",
        }),
        new TextRun({
          text: "E ",
          font: "Arial",
          size: 18,
          bold: true,
          color: "000000",
        }),
        new TextRun({
          text: `${dc.email ?? ""} | `,
          font: "Arial",
          size: 18,
          color: "000000",
        }),
        new TextRun({
          text: dc.website ?? "",
          font: "Arial",
          size: 18,
          bold: true,
          color: "000000",
        }),
      ],
    }),
  );

  children.push(
    new Paragraph({
      spacing: { before: 240, after: 240 },
      children: [
        new TextRun({
          text: `© ${cName.split(" ")[0]} ${new Date().getFullYear()}`,
          font: "Arial",
          size: 16,
          italics: true,
          color: "000000",
        }),
      ],
    }),
  );

  children.push(
    new Paragraph({
      spacing: { before: 240, after: 0 },
      children: [
        new TextRun({
          text: `This document is and shall remain the property of ${cName}. The document may only be used for the purpose for which it was commissioned and in accordance with the Terms of Engagement for the commission. Unauthorised use of this document in any form whatsoever is prohibited.`,
          font: "Arial",
          size: 16,
          color: "4B5563",
        }),
      ],
    }),
  );

  // Page break at end of doc control
  children.push(new Paragraph({ children: [new PageBreak()] }));

  return children;
}

/**
 * Build the Table of Contents section.
 */
function buildTocChildren(tocItems: TocEntry[]): (Paragraph | Table)[] {
  if (!tocItems.length) return [];

  const children: (Paragraph | Table)[] = [];

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 0, after: 360 }, // mb-6
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 12,
          color: "E2E8F0",
          space: 12,
        },
      },
      children: [
        new TextRun({
          text: "TABLE OF CONTENTS",
          font: "Arial",
          size: 36, // 24px (18pt) -> 36 half-points
          bold: true,
          color: DARK_NAVY,
        }),
      ],
    }),
  );

  for (const item of tocItems) {
    const indent = (item.level - 1) * 360; // 0.25 inch per level
    children.push(
      new Paragraph({
        spacing: { before: 0, after: 120 }, // gap-2 (8px = 120 twips)
        indent: { left: indent },
        children: [
          new TextRun({
            text: item.text,
            font: "Arial",
            size: 22,
            color: DARK_NAVY,
          }),
          new TextRun({
            children: [
              new PositionalTab({
                alignment: PositionalTabAlignment.RIGHT,
                relativeTo: PositionalTabRelativeTo.MARGIN,
                leader: PositionalTabLeader.DOT,
              }),
            ],
          }),
          new TextRun({
            text: `${item.page}`,
            font: "Arial",
            size: 22,
            bold: true,
            color: DARK_NAVY,
          }),
        ],
      }),
    );
  }

  children.push(new Paragraph({ children: [new PageBreak()] }));

  return children;
}

// ─── HTML → docx paragraph parser ─────────────────────────────────────────────

/**
 * Parse raw inline HTML inside a node into TextRun array.
 * Handles: <strong>, <em>, <u>, <s>, <a>, <code>, <sub>, <sup>, colour spans.
 */
function parseInlineHtml(
  html: string,
  baseColor = TEXT_GREY,
  baseSizeHalfPts = 22,
): (TextRun | ExternalHyperlink)[] {
  const runs: (TextRun | ExternalHyperlink)[] = [];

  // Simple recursive inline parser using regex passes
  // We process one tag at a time, building runs
  const sizeHalfPts = baseSizeHalfPts;

  // Replace tags with sentinel placeholders and build run list
  function walk(
    fragment: string,
    bold = false,
    italic = false,
    underline = false,
    strike = false,
    color = baseColor,
    size = sizeHalfPts,
    code = false,
    superScript = false,
    subScript = false,
    link: string | null = null,
  ) {
    // Match the first tag encountered
    const tagRe =
      /<(strong|b|em|i|u|s|del|a|code|sub|sup|span)[^>]*>([\s\S]*?)<\/\1>|([^<]+)/gi;
    let m: RegExpExecArray | null;

    while ((m = tagRe.exec(fragment)) !== null) {
      if (m[3] !== undefined) {
        // Plain text node
        const text = m[3]
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'");
        if (!text) continue;

        const run = new TextRun({
          text,
          font: code ? "Courier New" : "Arial",
          size,
          bold,
          italics: italic,
          underline: underline ? {} : undefined,
          strike,
          color: code ? "BE185D" : color,
          superScript,
          subScript,
        });

        if (link) {
          runs.push(
            new ExternalHyperlink({
              link,
              children: [
                new TextRun({
                  text,
                  font: "Arial",
                  size,
                  color: "2563EB",
                  underline: {},
                }),
              ],
            }),
          );
        } else {
          runs.push(run);
        }
      } else {
        // Tagged content
        const tag = m[1].toLowerCase();
        const inner = m[2];
        const attrs = m[0];

        if (tag === "strong" || tag === "b") {
          walk(
            inner,
            true,
            italic,
            underline,
            strike,
            color,
            size,
            code,
            superScript,
            subScript,
            link,
          );
        } else if (tag === "em" || tag === "i") {
          walk(
            inner,
            bold,
            true,
            underline,
            strike,
            color,
            size,
            code,
            superScript,
            subScript,
            link,
          );
        } else if (tag === "u") {
          walk(
            inner,
            bold,
            italic,
            true,
            strike,
            color,
            size,
            code,
            superScript,
            subScript,
            link,
          );
        } else if (tag === "s" || tag === "del") {
          walk(
            inner,
            bold,
            italic,
            underline,
            true,
            color,
            size,
            code,
            superScript,
            subScript,
            link,
          );
        } else if (tag === "code") {
          walk(
            inner,
            bold,
            italic,
            underline,
            strike,
            color,
            size,
            true,
            superScript,
            subScript,
            link,
          );
        } else if (tag === "sup") {
          walk(
            inner,
            bold,
            italic,
            underline,
            strike,
            color,
            size - 4,
            code,
            true,
            false,
            link,
          );
        } else if (tag === "sub") {
          walk(
            inner,
            bold,
            italic,
            underline,
            strike,
            color,
            size - 4,
            code,
            false,
            true,
            link,
          );
        } else if (tag === "a") {
          const hrefMatch = /href="([^"]+)"/.exec(attrs);
          const href = hrefMatch ? hrefMatch[1] : null;
          walk(
            inner,
            bold,
            italic,
            underline,
            strike,
            color,
            size,
            code,
            superScript,
            subScript,
            href,
          );
        } else if (tag === "span") {
          // Colour spans: style="color: #RRGGBB"
          let newColor = color;
          const colorMatch = /color:\s*#?([0-9a-fA-F]{6})/.exec(attrs);
          if (colorMatch) newColor = colorMatch[1].toUpperCase();
          walk(
            inner,
            bold,
            italic,
            underline,
            strike,
            newColor,
            size,
            code,
            superScript,
            subScript,
            link,
          );
        } else {
          walk(
            inner,
            bold,
            italic,
            underline,
            strike,
            color,
            size,
            code,
            superScript,
            subScript,
            link,
          );
        }
      }
    }
  }

  walk(html);
  return runs;
}

/**
 * Extract alignment from inline style, or fallback to a default.
 */
function getNodeAlignment(node: Element, defaultAlignment: any): any {
  const style = node.getAttribute("style") || "";
  if (style.includes("text-align: right")) return AlignmentType.RIGHT;
  if (style.includes("text-align: center")) return AlignmentType.CENTER;
  if (style.includes("text-align: left")) return AlignmentType.LEFT;
  if (style.includes("text-align: justify")) return AlignmentType.JUSTIFIED;
  return defaultAlignment;
}

/**
 * Convert a single HTML block element into docx Paragraph(s) / Table(s).
 * Handles: h1-h6, p, ul, ol, li, blockquote, hr, table, tr, th, td, img
 */
async function htmlNodeToDocx(
  node: Element,
  sitePhotos: Array<{ url: string; title: string }> = [],
): Promise<(Paragraph | Table)[]> {
  const tag = node.tagName.toLowerCase();
  const innerHTML = node.innerHTML ?? "";

  if (tag === "site_images") {
    return buildSitePhotosChildren(sitePhotos);
  }

  // ── Headings ──────────────────────────────────────────────────────────────
  if (tag === "h1") {
    return [
      new Paragraph({
        alignment: getNodeAlignment(node, AlignmentType.LEFT),
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 0, after: 120 },
        children: [
          new TextRun({
            text: stripHtml(innerHTML),
            font: "Arial",
            size: 48,
            bold: true,
            color: DARK_NAVY,
          }),
        ],
      }),
    ];
  }
  if (tag === "h2") {
    return [
      new Paragraph({
        alignment: getNodeAlignment(node, AlignmentType.LEFT),
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 600, after: 240 },
        children: [
          new TextRun({
            text: stripHtml(innerHTML).toUpperCase(),
            font: "Arial",
            size: 24,
            bold: true,
            color: BRAND_BLUE,
          }),
        ],
      }),
    ];
  }
  if (tag === "h3") {
    return [
      new Paragraph({
        alignment: getNodeAlignment(node, AlignmentType.LEFT),
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 360, after: 180 },
        children: [
          new TextRun({
            text: stripHtml(innerHTML),
            font: "Arial",
            size: 22,
            bold: true,
            color: DARK_NAVY,
          }),
        ],
      }),
    ];
  }
  if (tag === "h4" || tag === "h5" || tag === "h6") {
    return [
      new Paragraph({
        alignment: getNodeAlignment(node, AlignmentType.LEFT),
        heading: HeadingLevel.HEADING_4,
        spacing: { before: 240, after: 120 },
        children: [
          new TextRun({
            text: stripHtml(innerHTML),
            font: "Arial",
            size: 22,
            bold: true,
            color: TEXT_GREY,
          }),
        ],
      }),
    ];
  }

  // ── Paragraph ─────────────────────────────────────────────────────────────
  if (tag === "p") {
    const runs = parseInlineHtml(innerHTML);
    if (!runs.length) return [spacer(12)];
    return [
      new Paragraph({
        alignment: getNodeAlignment(node, AlignmentType.JUSTIFIED),
        spacing: { before: 0, after: 300, line: 408, lineRule: "auto" },
        children: runs as TextRun[],
      }),
    ];
  }

  // ── Blockquote ────────────────────────────────────────────────────────────
  if (tag === "blockquote") {
    return [
      new Paragraph({
        spacing: { before: 0, after: 360 },
        indent: { left: 240 },
        border: {
          left: {
            style: BorderStyle.SINGLE,
            size: 24,
            color: "CBD5E1",
            space: 16,
          },
        },
        children: [
          new TextRun({
            text: stripHtml(innerHTML),
            font: "Arial",
            size: 22,
            italics: true,
            color: "64748B",
          }),
        ],
      }),
    ];
  }

  // ── Horizontal rule ───────────────────────────────────────────────────────
  if (tag === "hr") {
    return [spacer(8), hrParagraph("1E293B"), spacer(8)];
  }

  // ── Lists ─────────────────────────────────────────────────────────────────
  if (tag === "ul" || tag === "ol") {
    const items = Array.from(node.querySelectorAll(":scope > li"));
    const reference = tag === "ul" ? "bullet-list" : "number-list";
    const paragraphs: (Paragraph | Table)[] = items.map(
      (li) =>
        new Paragraph({
          alignment: getNodeAlignment(li, AlignmentType.JUSTIFIED),
          numbering: { reference, level: 0 },
          spacing: { before: 0, after: 60, line: 408, lineRule: "auto" },
          children: parseInlineHtml(li.innerHTML) as TextRun[],
        }),
    );
    paragraphs.push(spacer(12));
    return paragraphs;
  }

  // ── Images ────────────────────────────────────────────────────────────────
  if (tag === "img") {
    const src =
      (node as HTMLImageElement).src ??
      (node as HTMLImageElement).getAttribute("src") ??
      "";
    if (!src) return [];

    let imgData: Uint8Array | null = null;
    let type: "png" | "jpg" = "jpg";

    if (src.startsWith("data:")) {
      imgData = dataUrlToUint8Array(src);
      type = imageType(src);
    } else {
      imgData = await fetchImageAsUint8Array(src);
      type = src.endsWith(".png") ? "png" : "jpg";
    }

    if (!imgData) return [];

    return [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 120 },
        children: [
          new ImageRun({
            type,
            data: imgData,
            transformation: { width: 500, height: 300 },
            altText: {
              title: (node as HTMLImageElement).alt ?? "Image",
              description: (node as HTMLImageElement).alt ?? "Image",
              name: "img",
            },
          }),
        ],
      }),
    ];
  }

  // ── Tables ────────────────────────────────────────────────────────────────
  if (tag === "table") {
    const rowEls = Array.from(node.querySelectorAll("tr"));
    if (!rowEls.length) return [];

    // Determine column count from the widest row
    const colCount = Math.max(
      ...rowEls.map((r) => r.querySelectorAll("td, th").length),
    );
    if (colCount === 0) return [];

    const colWidth = Math.floor(CONTENT_WIDTH_DXA / colCount);
    const colWidths = Array(colCount).fill(colWidth);

    const rows = rowEls.map((row) => {
      const cellEls = Array.from(row.querySelectorAll("td, th"));
      const isHeader = cellEls.some((c) => c.tagName.toLowerCase() === "th");

      return new TableRow({
        tableHeader: isHeader,
        children: cellEls.map(
          (cell) =>
            new TableCell({
              borders: {
                bottom: {
                  style: BorderStyle.SINGLE,
                  size: isHeader ? 12 : 6,
                  color: "F1F5F9",
                },
                top: { style: BorderStyle.NIL, size: 0, color: "FFFFFF" },
                left: { style: BorderStyle.NIL, size: 0, color: "FFFFFF" },
                right: { style: BorderStyle.NIL, size: 0, color: "FFFFFF" },
              },
              width: { size: colWidth, type: WidthType.DXA },
              shading:
                isHeader ?
                  { fill: "F8FAFC", type: ShadingType.CLEAR }
                  : { fill: WHITE, type: ShadingType.CLEAR },
              margins: { top: 240, bottom: 240, left: 240, right: 240 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text:
                        isHeader ?
                          stripHtml(cell.innerHTML).toUpperCase()
                          : stripHtml(cell.innerHTML),
                      font: "Arial",
                      size: isHeader ? 18 : 21,
                      bold: isHeader,
                      color: isHeader ? "94A3B8" : "334155",
                    }),
                  ],
                }),
              ],
            }),
        ),
      });
    });

    return [
      spacer(24),
      new Table({
        width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
        columnWidths: colWidths,
        rows,
      }),
      spacer(24),
    ];
  }

  // ── Fallback: strip tags and emit as normal paragraph ────────────────────
  const text = stripHtml(innerHTML);
  if (!text) return [];
  return [
    new Paragraph({
      spacing: { before: 0, after: 120 },
      children: [
        new TextRun({ text, font: "Arial", size: 22, color: TEXT_GREY }),
      ],
    }),
  ];
}

/**
 * Parse the full editor HTML string into an ordered array of docx block elements.
 */
async function parseHtmlToDocx(
  html: string,
  sitePhotos: Array<{ url: string; title: string }> = [],
): Promise<(Paragraph | Table)[]> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild!;
  const result: (Paragraph | Table)[] = [];

  for (const child of Array.from(root.children)) {
    const blocks = await htmlNodeToDocx(child as Element, sitePhotos);
    result.push(...blocks);
  }

  return result;
}

// ─── Appendix builder ──────────────────────────────────────────────────────────

async function buildAppendixChildren(
  images: string[],
): Promise<(Paragraph | Table)[]> {
  if (!images.length) return [];

  const children: (Paragraph | Table)[] = [];

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      pageBreakBefore: true,
      spacing: { before: 0, after: 240 },
      children: [
        new TextRun({
          text: "Appendix",
          font: "Arial",
          size: 56,
          bold: true,
          color: DARK_NAVY,
        }),
      ],
    }),
  );

  for (let i = 0; i < images.length; i++) {
    const src = images[i];
    const imgData = dataUrlToUint8Array(src);
    const type = imageType(src);

    children.push(
      new Paragraph({
        pageBreakBefore: i > 0,
        alignment: AlignmentType.CENTER,
        children: [
          new ImageRun({
            type,
            data: imgData,
            transformation: { width: 595, height: 842 },
            altText: {
              title: `Appendix page ${i + 1}`,
              description: `Appendix page ${i + 1}`,
              name: `appendix-${i}`,
            },
          }),
        ],
      }),
    );
  }

  return children;
}

/**
 * Build the Site Photos section content.
 */
function buildSitePhotosChildren(
  photos: Array<{ url: string; title: string }>,
): (Paragraph | Table)[] {
  const validPhotos = photos.filter((p) => p.url);
  if (!validPhotos.length) return [];

  const children: (Paragraph | Table)[] = [];

  const tableRows: TableRow[] = [];
  const colWidth = CONTENT_WIDTH_DXA / 2;

  for (let i = 0; i < validPhotos.length; i += 2) {
    const photo1 = validPhotos[i];
    const photo2 = validPhotos[i + 1];

    const cells: TableCell[] = [];

    for (const photo of [photo1, photo2]) {
      if (photo) {
        const imgData = dataUrlToUint8Array(photo.url);
        const type = imageType(photo.url);

        cells.push(
          new TableCell({
            width: { size: colWidth, type: WidthType.DXA },
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            },
            margins: { top: 120, bottom: 240, left: 120, right: 120 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    type,
                    data: imgData,
                    transformation: { width: 260, height: 346 },
                    altText: {
                      title: photo.title,
                      description: photo.title,
                      name: `site-photo-${i}`,
                    },
                  }),
                ],
              }),
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 120, after: 0 },
                children: [
                  new TextRun({
                    text: photo.title,
                    font: "Arial",
                    size: 20, // 10pt
                    italics: true,
                    bold: true,
                    color: "475569", // TEXT_GREY
                  }),
                ],
              }),
            ],
          }),
        );
      } else {
        // Empty cell for odd number of photos
        cells.push(
          new TableCell({
            width: { size: colWidth, type: WidthType.DXA },
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
              right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
            },
            children: [new Paragraph({ children: [] })],
          }),
        );
      }
    }

    tableRows.push(new TableRow({ children: cells }));
  }

  children.push(
    new Table({
      width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
      borders: {
        top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        insideHorizontal: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      },
      rows: tableRows,
    }),
  );

  return children;
}

// ─── Header / Footer factories ─────────────────────────────────────────────────

function buildHeader(projectInfo: ProjectInfoData, logoRun: ImageRun | null): Header {
  const children: (TextRun | ImageRun)[] = [
    new TextRun({
      text: `Client: ${projectInfo.clientName || "N/A"}`,
      font: "Arial",
      size: 16,
      color: MID_GREY,
    }),
  ];

  if (logoRun) {
    children.push(
      new TextRun({
        text: "\t",
      }),
      logoRun,
    );
  }

  return new Header({
    children: [
      new Paragraph({
        border: {
          bottom: {
            style: BorderStyle.SINGLE,
            size: 4,
            color: "E2E8F0",
            space: 6,
          },
        },
        tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
        spacing: { before: 0, after: 120 },
        children,
      }),
    ],
  });
}

function buildFooter(): Footer {
  return new Footer({
    children: [
      new Paragraph({
        border: {
          top: {
            style: BorderStyle.SINGLE,
            size: 4,
            color: "E2E8F0",
            space: 6,
          },
        },
        tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
        spacing: { before: 120, after: 0 },
        children: [
          new TextRun({
            text: "GeoTech Report",
            font: "Arial",
            size: 16,
            color: MID_GREY,
          }),
          new TextRun({
            text: "\tConfidential  |  Page ",
            font: "Arial",
            size: 16,
            color: MID_GREY,
          }),
          new TextRun({
            children: [PageNumber.CURRENT],
            font: "Arial",
            size: 16,
            color: MID_GREY,
          }),
        ],
      }),
    ],
  });
}

// ─── Main export function ──────────────────────────────────────────────────────

/**
 * Convert the editor HTML + metadata to a .docx and trigger a browser download.
 *
 * @param html       - Raw HTML from `editor.getHTML()`
 * @param options    - Cover, doc-control, TOC, project info, appendix images
 */
export async function exportToDocx(
  html: string,
  options: ExportOptions = {},
): Promise<void> {
  const {
    filename = "GeoTech_Report.docx",
    coverData = {},
    docControlData = {},
    projectInfo = {},
    tocItems = [],
    appendixImages = [],
    sitePhotos = [],
    companyLogo,
  } = options;

  // ── Prepare company logo for header ─────────────────────────────────────
  let logoRun: ImageRun | null = null;
  if (companyLogo) {
    const scaledLogo = await getScaledLogoImage(companyLogo, 30, 150);
    if (scaledLogo) {
      logoRun = new ImageRun({
        type: scaledLogo.type,
        data: scaledLogo.data,
        transformation: {
          width: scaledLogo.width,
          height: scaledLogo.height,
        },
        altText: {
          title: "Company Logo",
          description: "Company Logo",
          name: "logo",
        },
      });
    }
  }

  // ── Build all content sections ───────────────────────────────────────────
  const coverChildren = await buildCoverChildren(coverData);
  const docControlChildren = buildDocControlChildren(docControlData);
  const tocChildren = buildTocChildren(tocItems);
  const bodyChildren = await parseHtmlToDocx(html, sitePhotos);
  const sitePhotosChildren =
    html.includes("<site_images") ? [] : buildSitePhotosChildren(sitePhotos);
  const appendixChildren = await buildAppendixChildren(appendixImages);

  const allBodyChildren: (Paragraph | Table)[] = [
    ...tocChildren,
    ...bodyChildren,
    ...sitePhotosChildren,
    ...appendixChildren,
  ];

  // ── Assemble the document ────────────────────────────────────────────────
  const doc = new Document({
    // ── Global styles ──────────────────────────────────────────────────────
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: 22, color: TEXT_GREY },
          paragraph: { spacing: { line: 408, lineRule: "auto" } },
        },
      },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 48, bold: true, font: "Arial", color: DARK_NAVY },
          paragraph: { spacing: { before: 0, after: 120 }, outlineLevel: 0 },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 24, bold: true, font: "Arial", color: BRAND_BLUE },
          paragraph: { spacing: { before: 600, after: 240 }, outlineLevel: 1 },
        },
        {
          id: "Heading3",
          name: "Heading 3",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 22, bold: true, font: "Arial", color: DARK_NAVY },
          paragraph: { spacing: { before: 360, after: 180 }, outlineLevel: 2 },
        },
        {
          id: "Heading4",
          name: "Heading 4",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 22, bold: true, font: "Arial", color: TEXT_GREY },
          paragraph: { spacing: { before: 240, after: 120 }, outlineLevel: 3 },
        },
      ],
    },

    // ── Bullet / numbered list config ──────────────────────────────────────
    numbering: {
      config: [
        {
          reference: "bullet-list",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "•",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: 720, hanging: 360 },
                  spacing: { line: 408, lineRule: "auto" },
                },
                run: { font: "Arial", size: 22, color: TEXT_GREY },
              },
            },
            {
              level: 1,
              format: LevelFormat.BULLET,
              text: "◦",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: 1080, hanging: 360 },
                  spacing: { line: 408, lineRule: "auto" },
                },
                run: { font: "Arial", size: 22, color: MID_GREY },
              },
            },
          ],
        },
        {
          reference: "number-list",
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: "%1.",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: 720, hanging: 360 },
                  spacing: { line: 408, lineRule: "auto" },
                },
                run: { font: "Arial", size: 22, color: TEXT_GREY },
              },
            },
          ],
        },
      ],
    },

    // ── Sections ───────────────────────────────────────────────────────────

    // Section 1: Cover page — no header/footer
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH_DXA, height: PAGE_HEIGHT_DXA },
            margin: {
              top: MARGIN_DXA,
              right: MARGIN_DXA,
              bottom: MARGIN_DXA,
              left: MARGIN_DXA,
            },
          },
        },
        children: coverChildren,
      },

      // Section 2: Document Control — no header/footer
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH_DXA, height: PAGE_HEIGHT_DXA },
            margin: {
              top: MARGIN_DXA,
              right: MARGIN_DXA,
              bottom: MARGIN_DXA,
              left: MARGIN_DXA,
            },
          },
        },
        children: docControlChildren,
      },

      // Section 3: Main body — with header + footer + page numbers
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH_DXA, height: PAGE_HEIGHT_DXA },
            margin: {
              top: MARGIN_DXA + 720, // extra space for header
              right: MARGIN_DXA,
              bottom: MARGIN_DXA + 720,
              left: MARGIN_DXA,
            },
          },
        },
        headers: { default: buildHeader(projectInfo, logoRun) },
        footers: { default: buildFooter() },
        children: allBodyChildren,
      },
    ],
  });

  // ── Pack to blob and trigger download ───────────────────────────────────
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
