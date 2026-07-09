// Line annotation type definition
export type LineAnnot = {
	id: string;
	page: number;
	type: 'line';
	x1: number; // start x in PDF coordinates
	y1: number; // start y in PDF coordinates
	x2: number; // end x in PDF coordinates
	y2: number; // end y in PDF coordinates
	layerId: string;
};

// Check if a point (in view coordinates) is inside a line annotation (with tolerance)
export function isPointInLineAnnot(
	x: number,
	y: number,
	line: LineAnnot,
	pdfToView: (x: number, y: number) => { x: number; y: number }
): boolean {
	const p1 = pdfToView(line.x1, line.y1);
	const p2 = pdfToView(line.x2, line.y2);

	// Distance from point to line segment
	const tolerance = 8; // pixels
	const dx = p2.x - p1.x;
	const dy = p2.y - p1.y;
	const lengthSq = dx * dx + dy * dy;

	if (lengthSq === 0) {
		return Math.sqrt((x - p1.x) ** 2 + (y - p1.y) ** 2) <= tolerance;
	}

	let t = ((x - p1.x) * dx + (y - p1.y) * dy) / lengthSq;
	t = Math.max(0, Math.min(1, t));

	const closestX = p1.x + t * dx;
	const closestY = p1.y + t * dy;

	const distance = Math.sqrt((x - closestX) ** 2 + (y - closestY) ** 2);
	return distance <= tolerance;
}

// Draw a line annotation on canvas
export function drawLine(
	ctx: CanvasRenderingContext2D,
	line: LineAnnot,
	pdfToView: (x: number, y: number) => { x: number; y: number },
	isSelected = false
) {
	const p1 = pdfToView(line.x1, line.y1);
	const p2 = pdfToView(line.x2, line.y2);

	// Draw line
	ctx.beginPath();
	ctx.moveTo(p1.x, p1.y);
	ctx.lineTo(p2.x, p2.y);
	ctx.strokeStyle = 'rgba(0, 200, 100, 1)';
	ctx.lineWidth = 2;
	ctx.stroke();

	if (isSelected) {
		drawLineSelectionHandles(ctx, p1, p2);
	}
}

// Draw selection handles for a line
export function drawLineSelectionHandles(
	ctx: CanvasRenderingContext2D,
	p1: { x: number; y: number },
	p2: { x: number; y: number }
) {
	const handleSize = 8;

	// Draw endpoint handles
	const endpoints = [
		{ name: 'start', x: p1.x, y: p1.y },
		{ name: 'end', x: p2.x, y: p2.y }
	];

	endpoints.forEach((endpoint) => {
		ctx.save();
		ctx.beginPath();
		ctx.arc(endpoint.x, endpoint.y, handleSize / 2 + 2, 0, 2 * Math.PI);
		ctx.fillStyle = '#fff';
		ctx.strokeStyle = '#00c864';
		ctx.lineWidth = 2;
		ctx.fill();
		ctx.stroke();
		ctx.restore();
	});

	// Draw dashed selection outline
	ctx.save();
	ctx.strokeStyle = '#00c864';
	ctx.lineWidth = 1;
	ctx.setLineDash([4, 2]);
	ctx.beginPath();
	ctx.moveTo(p1.x, p1.y);
	ctx.lineTo(p2.x, p2.y);
	ctx.stroke();
	ctx.setLineDash([]);
	ctx.restore();
}

// Draw preview line while drawing
export function drawLinePreview(
	ctx: CanvasRenderingContext2D,
	startX: number,
	startY: number,
	currentX: number,
	currentY: number
) {
	ctx.beginPath();
	ctx.moveTo(startX, startY);
	ctx.lineTo(currentX, currentY);
	ctx.setLineDash([4, 3]);
	ctx.strokeStyle = 'rgba(0, 200, 100, 1)';
	ctx.lineWidth = 2;
	ctx.stroke();
	ctx.setLineDash([]);
}
