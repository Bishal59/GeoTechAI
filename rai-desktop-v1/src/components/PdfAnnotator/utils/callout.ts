import { CalloutAnnot } from "../../../types/types";

export function drawCallout(
  ctx: CanvasRenderingContext2D,
  a: CalloutAnnot,
  pdfToView: (x: number, y: number) => { x: number; y: number },
  isSelected: boolean
) {
  const p1 = pdfToView(a.x, a.y);
  const p2 = pdfToView(a.x + a.w, a.y + a.h);
  const tip = pdfToView(a.ax, a.ay);

  const rectX = Math.min(p1.x, p2.x);
  const rectY = Math.min(p1.y, p2.y);
  const rectW = Math.abs(p2.x - p1.x);
  const rectH = Math.abs(p2.y - p1.y);

  ctx.save();

  // 1. Calculate the center of each side of the box
  const centers = [
    { x: rectX + rectW / 2, y: rectY, side: "top" },    // top
    { x: rectX + rectW, y: rectY + rectH / 2, side: "right" }, // right
    { x: rectX + rectW / 2, y: rectY + rectH, side: "bottom" }, // bottom
    { x: rectX, y: rectY + rectH / 2, side: "left" }    // left
  ];

  // Find the side closest to the tip
  let closest = centers[0];
  let minDist = Infinity;
  for (const c of centers) {
    const d = Math.sqrt((c.x - tip.x) ** 2 + (c.y - tip.y) ** 2);
    if (d < minDist) {
      minDist = d;
      closest = c;
    }
  }

  const cornerX = closest.x;
  const cornerY = closest.y;

  if (isSelected) {
    ctx.shadowColor = "#3b82f6";
    ctx.shadowBlur = 10;
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = (a.style?.stroke_width || 2) + 1;
  } else {
    ctx.strokeStyle = a.style?.stroke_color || "#000000";
    ctx.lineWidth = a.style?.stroke_width || 2;
  }

  ctx.beginPath();
  ctx.moveTo(cornerX, cornerY);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();

  // 2. Draw Arrow Head
  const angle = Math.atan2(tip.y - cornerY, tip.x - cornerX);
  const headLen = 10;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(
    tip.x - headLen * Math.cos(angle - Math.PI / 6),
    tip.y - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(
    tip.x - headLen * Math.cos(angle + Math.PI / 6),
    tip.y - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();

  // 3. Draw the text box (Transparent background, Black border)
  ctx.strokeStyle = isSelected ? "#3b82f6" : "#000000"; 
  ctx.lineWidth = isSelected ? 3 : 2;
  
  // Rounded rectangle
  const radius = 6;
  ctx.beginPath();
  ctx.moveTo(rectX + radius, rectY);
  ctx.lineTo(rectX + rectW - radius, rectY);
  ctx.quadraticCurveTo(rectX + rectW, rectY, rectX + rectW, rectY + radius);
  ctx.lineTo(rectX + rectW, rectY + rectH - radius);
  ctx.quadraticCurveTo(rectX + rectW, rectY + rectH, rectX + rectW - radius, rectY + rectH);
  ctx.lineTo(rectX + radius, rectY + rectH);
  ctx.quadraticCurveTo(rectX, rectY + rectH, rectX, rectY + rectH - radius);
  ctx.lineTo(rectX, rectY + radius);
  ctx.quadraticCurveTo(rectX, rectY, rectX + radius, rectY);
  ctx.closePath();
  // No fill
  ctx.stroke();

  // 4. Draw Text (Black text)
  ctx.fillStyle = "#000000"; 
  ctx.font = `600 ${a.fontSize || 13}px Inter, -apple-system, sans-serif`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  
  // Center text in box
  ctx.fillText(a.text, rectX + rectW / 2, rectY + rectH / 2);

  // 5. Draw Resize Handle for Arrow Tip if selected
  if (isSelected) {
    ctx.fillStyle = "#3b82f6";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function isPointInCallout(
  x: number,
  y: number,
  a: CalloutAnnot,
  pdfToView: (x: number, y: number) => { x: number; y: number }
): boolean | "arrow_tip" {
  const p1 = pdfToView(a.x, a.y);
  const p2 = pdfToView(a.x + a.w, a.y + a.h);
  const tip = pdfToView(a.ax, a.ay);

  const rectX = Math.min(p1.x, p2.x);
  const rectY = Math.min(p1.y, p2.y);
  const rectW = Math.abs(p2.x - p1.x);
  const rectH = Math.abs(p2.y - p1.y);

  // Check arrow tip handle (larger hit area)
  const distToTip = Math.sqrt((x - tip.x) ** 2 + (y - tip.y) ** 2);
  if (distToTip < 20) return "arrow_tip";

  // Check text box
  if (x >= rectX && x <= rectX + rectW && y >= rectY && y <= rectY + rectH) {
    return true;
  }

  // Check arrow line (simple distance from point to segment)
  const centers = [
    { x: rectX + rectW / 2, y: rectY },
    { x: rectX + rectW, y: rectY + rectH / 2 },
    { x: rectX + rectW / 2, y: rectY + rectH },
    { x: rectX, y: rectY + rectH / 2 }
  ];
  let closest = centers[0];
  let minDist = Infinity;
  for (const c of centers) {
    const d = Math.sqrt((c.x - tip.x) ** 2 + (c.y - tip.y) ** 2);
    if (d < minDist) {
      minDist = d;
      closest = c;
    }
  }

  const dist = distToSegment(x, y, closest.x, closest.y, tip.x, tip.y);
  if (dist < 5) return true;

  return false;
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number) {
  const l2 = (x1 - x2) ** 2 + (y1 - y2) ** 2;
  if (l2 === 0) return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
  let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.sqrt((px - (x1 + t * (x2 - x1))) ** 2 + (py - (y1 + t * (y2 - y1))) ** 2);
}
