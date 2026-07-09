import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { Annot, CropRect } from "../types/types";
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";

interface ExportableLayer {
  id: string;
  visible: boolean;
}

interface ExportablePageState {
  annots: Annot[];
  layers: ExportableLayer[];
}

const isTauri = (): boolean => {
  return (
    typeof window !== "undefined" &&
    (window as any).__TAURI_INTERNALS__ !== undefined
  );
};

const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ?
      rgb(
        parseInt(result[1], 16) / 255,
        parseInt(result[2], 16) / 255,
        parseInt(result[3], 16) / 255,
      )
    : rgb(0, 0, 0);
};

const getConstrainedTextX = (
  x: number,
  textLength: number,
  fontSize: number,
  pageWidth: number,
): number => {
  const estimatedWidth = textLength * fontSize * 0.5;
  const maxX = pageWidth - estimatedWidth - 10;
  return Math.max(10, Math.min(x, maxX));
};

export async function cropPdfForAnalysis(
  fileData: Uint8Array,
  cropRect: CropRect,
): Promise<Uint8Array> {
  try {
    const pdfDoc = await PDFDocument.load(fileData);
    const pages = pdfDoc.getPages();

    // Create a new PDF document for the cropped pages
    const newPdfDoc = await PDFDocument.create();

    for (const page of pages) {
      const { width, height } = page.getSize();

      // Ensure cropRect is within page bounds
      const safeCropRect = {
        x: Math.max(0, Math.min(cropRect.x, width)),
        y: Math.max(0, Math.min(cropRect.y, height)),
        w: Math.max(0, Math.min(cropRect.w, width - cropRect.x)),
        h: Math.max(0, Math.min(cropRect.h, height - cropRect.y)),
      };

      // If crop rect is invalid or empty, skip cropping for this page
      if (safeCropRect.w <= 0 || safeCropRect.h <= 0) {
        // Copy the full page
        const [copiedPage] = await newPdfDoc.copyPages(pdfDoc, [
          pages.indexOf(page),
        ]);
        newPdfDoc.addPage(copiedPage);
        continue;
      }

      // Crop the page
      page.setCropBox(
        safeCropRect.x,
        safeCropRect.y,
        safeCropRect.w,
        safeCropRect.h,
      );

      // Copy the cropped page to the new document
      const [copiedPage] = await newPdfDoc.copyPages(pdfDoc, [
        pages.indexOf(page),
      ]);
      newPdfDoc.addPage(copiedPage);
    }

    const croppedPdfBytes = await newPdfDoc.save();
    return new Uint8Array(croppedPdfBytes);
  } catch (error) {
    console.error("Error cropping PDF:", error);
    // Return original PDF if cropping fails
    return fileData;
  }
}

export async function exportPdfWithAnnotations(
  fileData: Uint8Array,
  pagesState: Map<number, ExportablePageState>,
) {
  try {
    const pdfDoc = await PDFDocument.load(fileData);
    const pages = pdfDoc.getPages();
    const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const helveticaBoldFont = await pdfDoc.embedFont(
      StandardFonts.HelveticaBold,
    );

    for (const [pageNumber, pageState] of pagesState.entries()) {
      const pageIndex = pageNumber - 1;
      if (pageIndex < 0 || pageIndex >= pages.length) continue;

      const page = pages[pageIndex];
      const { width: pageWidth } = page.getSize();

      const visibleAnnots = pageState.annots.filter((a) => {
        const layer = pageState.layers.find((l) => l.id === a.layerId);
        return layer ? layer.visible : true;
      });

      for (const annot of visibleAnnots) {
        const color = hexToRgb(annot.style?.stroke_color || "#000000");
        const thickness = annot.style?.stroke_width || 2;
        const opacity = annot.style?.opacity || 1;

        switch (annot.type) {
          case "rect": {
            page.drawRectangle({
              x: annot.x,
              y: annot.y,
              width: annot.w,
              height: annot.h,
              borderColor: color,
              borderWidth: thickness,
              opacity: opacity,
            });

            if (annot.text_anchor) {
              const textY = annot.y - 12;
              const centerX =
                annot.x + annot.w / 2 - (annot.text_anchor.length * 4) / 2;
              const constrainedX = getConstrainedTextX(
                centerX,
                annot.text_anchor.length,
                8,
                pageWidth,
              );
              page.drawText(annot.text_anchor, {
                x: constrainedX,
                y: textY,
                size: 8,
                font: helveticaBoldFont,
                color: color,
                opacity: 1,
              });
            }
            break;
          }
          case "ellipse": {
            const cx = annot.x + annot.w / 2;
            const cy = annot.y + annot.h / 2;
            page.drawEllipse({
              x: cx,
              y: cy,
              xScale: annot.w / 2,
              yScale: annot.h / 2,
              borderColor: color,
              borderWidth: thickness,
              opacity: opacity,
            });

            if (annot.text_anchor) {
              const textY = annot.y - 12;
              const centerX = cx - (annot.text_anchor.length * 5.5) / 2;
              const constrainedX = getConstrainedTextX(
                centerX,
                annot.text_anchor.length,
                11,
                pageWidth,
              );
              page.drawText(annot.text_anchor, {
                x: constrainedX,
                y: textY,
                size: 11,
                font: helveticaBoldFont,
                color: color,
                opacity: 1,
              });
            }
            break;
          }
          case "line": {
            page.drawLine({
              start: { x: annot.x1, y: annot.y1 },
              end: { x: annot.x2, y: annot.y2 },
              color: color,
              thickness: thickness,
              opacity: opacity,
            });

            if (annot.text_anchor) {
              const midX = (annot.x1 + annot.x2) / 2;
              const textY = Math.min(annot.y1, annot.y2) - 12;
              const centerX = midX - (annot.text_anchor.length * 5.5) / 2;
              const constrainedX = getConstrainedTextX(
                centerX,
                annot.text_anchor.length,
                11,
                pageWidth,
              );
              page.drawText(annot.text_anchor, {
                x: constrainedX,
                y: textY,
                size: 11,
                font: helveticaBoldFont,
                color: color,
                opacity: 1,
              });
            }
            break;
          }
          case "arrow": {
            page.drawLine({
              start: { x: annot.x1, y: annot.y1 },
              end: { x: annot.x2, y: annot.y2 },
              color: color,
              thickness: thickness,
              opacity: opacity,
            });

            const dx = annot.x2 - annot.x1;
            const dy = annot.y2 - annot.y1;
            const angle = Math.atan2(dy, dx);
            const headSize = annot.head_size || 10;

            const x3 = annot.x2 - headSize * Math.cos(angle - Math.PI / 6);
            const y3 = annot.y2 - headSize * Math.sin(angle - Math.PI / 6);
            const x4 = annot.x2 - headSize * Math.cos(angle + Math.PI / 6);
            const y4 = annot.y2 - headSize * Math.sin(angle + Math.PI / 6);

            page.drawLine({
              start: { x: annot.x2, y: annot.y2 },
              end: { x: x3, y: y3 },
              color: color,
              thickness: thickness,
              opacity: opacity,
            });
            page.drawLine({
              start: { x: annot.x2, y: annot.y2 },
              end: { x: x4, y: y4 },
              color: color,
              thickness: thickness,
              opacity: opacity,
            });

            if (annot.text_anchor) {
              const midX = (annot.x1 + annot.x2) / 2;
              const textY = Math.min(annot.y1, annot.y2) - 12;
              const centerX = midX - (annot.text_anchor.length * 5.5) / 2;
              const constrainedX = getConstrainedTextX(
                centerX,
                annot.text_anchor.length,
                11,
                pageWidth,
              );
              page.drawText(annot.text_anchor, {
                x: constrainedX,
                y: textY,
                size: 11,
                font: helveticaBoldFont,
                color: color,
                opacity: 1,
              });
            }
            break;
          }
          case "text": {
            page.drawText(annot.text, {
              x: annot.x,
              y: annot.y,
              size: annot.fontSize || 12,
              font: helveticaFont,
              color: hexToRgb(annot.color || "#000000"),
              opacity: opacity,
            });
            break;
          }
          case "ink": {
            if (annot.path.length > 1) {
              for (let i = 0; i < annot.path.length - 1; i++) {
                const p1 = annot.path[i];
                const p2 = annot.path[i + 1];

                page.drawLine({
                  start: { x: p1.x, y: p1.y },
                  end: { x: p2.x, y: p2.y },
                  color: color,
                  thickness: thickness,
                  opacity: opacity,
                });
              }
              if (annot.text_anchor) {
                const xs = annot.path.map((p) => p.x);
                const ys = annot.path.map((p) => p.y);
                const minX = Math.min(...xs);
                const maxX = Math.max(...xs);
                const minY = Math.min(...ys);
                const textY = minY - 12;
                const midX = (minX + maxX) / 2;
                const centerX = midX - (annot.text_anchor.length * 5.5) / 2;
                const constrainedX = getConstrainedTextX(
                  centerX,
                  annot.text_anchor.length,
                  11,
                  pageWidth,
                );

                page.drawText(annot.text_anchor, {
                  x: constrainedX,
                  y: textY,
                  size: 11,
                  font: helveticaBoldFont,
                  color: color,
                  opacity: 1,
                });
              }
            }
            break;
          }
        }
      }
    }

    const pdfBytes = await pdfDoc.save();

    if (isTauri()) {
      const filePath = await save({
        filters: [
          {
            name: "PDF",
            extensions: ["pdf"],
          },
        ],
        defaultPath: "annotated_document.pdf",
      });

      if (filePath) {
        await writeFile(filePath, pdfBytes);
        return filePath;
      }
    }
    return null;
  } catch (error) {
    console.error("Error exporting PDF:", error);
    throw error;
  }
}
