// Ellipse annotation type definition
export type EllipseAnnot = {
	id: string;
	page: number;
	type: 'ellipse';
	x: number; // top-left x in PDF coordinates
	y: number; // top-left y in PDF coordinates
	w: number; // width
	h: number; // height
	layerId: string;
};

// Check if a point (in view coordinates) is inside an ellipse annotation
export function isPointInEllipseAnnot(
	x: number,
	y: number,
	ellipse: EllipseAnnot,
	pdfToView: (x: number, y: number) => { x: number; y: number }
): boolean {
	const center = pdfToView(
		ellipse.x + ellipse.w / 2,
		ellipse.y + ellipse.h / 2
	);
	const p1 = pdfToView(ellipse.x, ellipse.y);
	const p2 = pdfToView(ellipse.x + ellipse.w, ellipse.y + ellipse.h);
	const rx = Math.abs(p2.x - p1.x) / 2;
	const ry = Math.abs(p2.y - p1.y) / 2;

	// Ellipse equation: ((x-cx)/rx)^2 + ((y-cy)/ry)^2 <= 1
	const dx = (x - center.x) / rx;
	const dy = (y - center.y) / ry;
	return dx * dx + dy * dy <= 1;
}

// Draw an ellipse annotation on canvas
export function drawEllipse(
	ctx: CanvasRenderingContext2D,
	ellipse: EllipseAnnot,
	pdfToView: (x: number, y: number) => { x: number; y: number },
	isSelected = false
) {
	const p1 = pdfToView(ellipse.x, ellipse.y);
	const p2 = pdfToView(ellipse.x + ellipse.w, ellipse.y + ellipse.h);
	const cx = (p1.x + p2.x) / 2;
	const cy = (p1.y + p2.y) / 2;
	const rx = Math.abs(p2.x - p1.x) / 2;
	const ry = Math.abs(p2.y - p1.y) / 2;

	// Draw ellipse fill
	ctx.beginPath();
	ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
	ctx.fillStyle = 'rgba(0, 255, 255, 0.25)';
	ctx.fill();

	// Draw ellipse stroke
	ctx.strokeStyle = 'rgba(0, 255, 255, 1)';
	ctx.lineWidth = 2;
	ctx.stroke();

	if (isSelected) {
		// Draw selection handles using the bounding box points
		drawEllipseSelectionHandles(ctx, p1, p2);
	}
}

// Draw selection handles for an ellipse (reuses rectangle handle positions)
export function drawEllipseSelectionHandles(
	ctx: CanvasRenderingContext2D,
	p1: { x: number; y: number },
	p2: { x: number; y: number }
) {
	// Draw drag handle (small circle with icon)
	const handleRadius = 10;
	const handleOffset = 8;
	const handleX = p1.x - handleOffset;
	const handleY = p1.y - handleOffset;

	// Draw circle
	ctx.save();
	ctx.beginPath();
	ctx.arc(handleX, handleY, handleRadius, 0, 2 * Math.PI);
	ctx.fillStyle = '#007bff';
	ctx.globalAlpha = 0.9;
	ctx.fill();
	ctx.globalAlpha = 1;
	ctx.strokeStyle = '#fff';
	ctx.lineWidth = 2;
	ctx.stroke();
	ctx.restore();

	// Draw "move" icon (arrows)
	ctx.save();
	ctx.strokeStyle = '#fff';
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.moveTo(handleX - 4, handleY);
	ctx.lineTo(handleX + 4, handleY);
	ctx.moveTo(handleX, handleY - 4);
	ctx.lineTo(handleX, handleY + 4);
	ctx.stroke();
	ctx.restore();

	// Draw resize handles (corners)
	const handleSize = 8;
	const corners = [
		{ name: 'nw', x: p1.x, y: p1.y },
		{ name: 'ne', x: p2.x, y: p1.y },
		{ name: 'sw', x: p1.x, y: p2.y },
		{ name: 'se', x: p2.x, y: p2.y }
	];
	corners.forEach((corner) => {
		ctx.save();
		ctx.beginPath();
		ctx.rect(
			corner.x - handleSize / 2,
			corner.y - handleSize / 2,
			handleSize,
			handleSize
		);
		ctx.fillStyle = '#fff';
		ctx.strokeStyle = '#007bff';
		ctx.lineWidth = 2;
		ctx.fill();
		ctx.stroke();
		ctx.restore();
	});

	// Draw dashed selection outline
	ctx.save();
	ctx.strokeStyle = '#007bff';
	ctx.lineWidth = 2;
	ctx.setLineDash([4, 2]);
	ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
	ctx.setLineDash([]);
	ctx.restore();
}

// Draw preview ellipse while drawing
export function drawEllipsePreview(
	ctx: CanvasRenderingContext2D,
	startX: number,
	startY: number,
	currentX: number,
	currentY: number
) {
	const cx = (startX + currentX) / 2;
	const cy = (startY + currentY) / 2;
	const rx = Math.abs(currentX - startX) / 2;
	const ry = Math.abs(currentY - startY) / 2;

	ctx.beginPath();
	ctx.ellipse(cx, cy, rx, ry, 0, 0, 2 * Math.PI);
	ctx.setLineDash([4, 3]);
	ctx.strokeStyle = 'rgba(0, 255, 255, 1)';
	ctx.stroke();
	ctx.setLineDash([]);
	ctx.fillStyle = 'rgba(0, 255, 255, 0.15)';
	ctx.fill();
}
