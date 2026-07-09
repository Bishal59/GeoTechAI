import React, { useState, useRef, useEffect } from 'react';

export type TextAnnot = {
	id: string;
	page: number;
	type: 'text';
	x: number;
	y: number;
	text: string;
	fontSize?: number;
	color?: string;
};

interface PDFTextProps {
	canvasRef: React.RefObject<HTMLCanvasElement | null>;
	viewport: any;
	mode: string;
	annotations: TextAnnot[];
	pageNumber: number;
	onAnnotationAdd: (annotation: TextAnnot) => void;
	onAnnotationUpdate: (id: string, text: string) => void;
	onAnnotationDelete: (id: string) => void;
	disabled?: boolean;
}

export default function PDFText({
	canvasRef,
	viewport,
	mode,
	annotations,
	pageNumber,
	onAnnotationAdd,
	onAnnotationUpdate,
	onAnnotationDelete,
	disabled = false
}: PDFTextProps) {
	const textInputRef = useRef<HTMLInputElement | null>(null);
	const [textInput, setTextInput] = useState('');
	const [showTextInput, setShowTextInput] = useState(false);
	const [textInputPosition, setTextInputPosition] = useState({ x: 0, y: 0 });
	const [pendingTextPosition, setPendingTextPosition] = useState<{
		x: number;
		y: number;
	} | null>(null);
	const [editingTextId, setEditingTextId] = useState<string | null>(null);

	function viewToPdf(x: number, y: number) {
		if (!viewport) return { x: 0, y: 0 };
		const [px, py] = viewport.convertToPdfPoint(x, y);
		return { x: px, y: py };
	}

	function pdfToView(x: number, y: number) {
		if (!viewport) return { x: 0, y: 0 };
		const [vx, vy] = viewport.convertToViewportPoint(x, y);
		return { x: vx, y: vy };
	}

	function getTextDimensions(
		text: string,
		fontSize: number = 16
	): { width: number; height: number } {
		const canvas = document.createElement('canvas');
		const ctx = canvas.getContext('2d')!;
		ctx.font = `${fontSize}px Arial`;
		const metrics = ctx.measureText(text);
		return {
			width: metrics.width,
			height: fontSize * 1.2 // Approximate text height
		};
	}

	function isPointInTextAnnotation(
		x: number,
		y: number,
		textAnnot: TextAnnot
	): boolean {
		const pos = pdfToView(textAnnot.x, textAnnot.y);
		const dimensions = getTextDimensions(
			textAnnot.text,
			textAnnot.fontSize || 16
		);

		return (
			x >= pos.x &&
			x <= pos.x + dimensions.width &&
			y >= pos.y - dimensions.height * 0.8 && // Text baseline adjustment
			y <= pos.y + dimensions.height * 0.2
		);
	}

	function redrawText() {
		const canvas = canvasRef.current;
		if (!canvas || !viewport) return;

		const ctx = canvas.getContext('2d')!;
		// Note: We don't clear here as this might be called alongside shapes

		annotations.forEach((a) => {
			const pos = pdfToView(a.x, a.y);
			ctx.fillStyle = a.color || 'rgba(0, 0, 255, 1)';
			ctx.font = `${a.fontSize || 16}px Arial`;
			ctx.fillText(a.text, pos.x, pos.y);

			// Highlight text annotation being edited
			if (editingTextId === a.id) {
				const dimensions = getTextDimensions(a.text, a.fontSize || 16);
				ctx.strokeStyle = 'rgba(0, 0, 255, 0.8)';
				ctx.setLineDash([2, 2]);
				ctx.strokeRect(
					pos.x - 2,
					pos.y - dimensions.height * 0.8,
					dimensions.width + 4,
					dimensions.height
				);
				ctx.setLineDash([]);
			}
		});
	}

	useEffect(() => {
		if (canvasRef.current && viewport) {
			redrawText();
		}
	}, [annotations, viewport, editingTextId]);

	function onMouseDown(e: React.MouseEvent) {
		if (disabled) return;

		const canvas = canvasRef.current!;
		const r = canvas.getBoundingClientRect();
		const x = e.clientX - r.left;
		const y = e.clientY - r.top;

		// Check if clicking on existing text annotation for editing
		const clickedTextAnnot = annotations.find((a) =>
			isPointInTextAnnotation(x, y, a)
		);

		if (clickedTextAnnot) {
			// Start editing existing text annotation
			setEditingTextId(clickedTextAnnot.id);
			setTextInput(clickedTextAnnot.text);
			setTextInputPosition({ x: e.clientX, y: e.clientY });
			setShowTextInput(true);
			setTimeout(() => textInputRef.current?.focus(), 0);
			return;
		}

		if (mode === 'text') {
			// Handle new text annotation
			const pdfPos = viewToPdf(x, y);
			setPendingTextPosition(pdfPos);
			setTextInputPosition({ x: e.clientX, y: e.clientY });
			setShowTextInput(true);
			setTimeout(() => textInputRef.current?.focus(), 0);
		}
	}

	function handleTextSubmit() {
		if (textInput.trim()) {
			if (editingTextId) {
				// Update existing text annotation
				onAnnotationUpdate(editingTextId, textInput.trim());
				setEditingTextId(null);
			} else if (pendingTextPosition) {
				// Create new text annotation
				onAnnotationAdd({
					id: crypto.randomUUID(),
					page: pageNumber,
					type: 'text',
					x: pendingTextPosition.x,
					y: pendingTextPosition.y,
					text: textInput.trim(),
					fontSize: 16,
					color: 'rgba(0, 0, 255, 1)'
				});
			}
		}
		setTextInput('');
		setShowTextInput(false);
		setPendingTextPosition(null);
	}

	function handleTextCancel() {
		setTextInput('');
		setShowTextInput(false);
		setPendingTextPosition(null);
		setEditingTextId(null);
	}

	function handleTextKeyDown(e: React.KeyboardEvent) {
		if (e.key === 'Enter') {
			handleTextSubmit();
		} else if (e.key === 'Escape') {
			handleTextCancel();
		}
	}

	function handleDelete() {
		if (editingTextId) {
			onAnnotationDelete(editingTextId);
			handleTextCancel();
		}
	}

	const textInputPopup = showTextInput ? (
		<div
			style={{
				position: 'fixed',
				left: textInputPosition.x,
				top: textInputPosition.y,
				zIndex: 1000,
				backgroundColor: 'white',
				border: '2px solid #007bff',
				borderRadius: '4px',
				padding: '8px',
				boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
			}}
		>
			<input
				ref={textInputRef}
				type="text"
				value={textInput}
				onChange={(e) => setTextInput(e.target.value)}
				onKeyDown={handleTextKeyDown}
				placeholder={editingTextId ? 'Edit text...' : 'Enter text...'}
				style={{
					border: '1px solid #555',
					borderRadius: '4px',
					padding: '4px 8px',
					fontSize: '14px',
					width: '200px',
					color: 'black'
				}}
			/>
			<div style={{ marginTop: '4px', display: 'flex', gap: '4px' }}>
				<button
					onClick={handleTextSubmit}
					disabled={!textInput.trim()}
					style={{
						backgroundColor: '#007bff',
						color: 'white',
						border: 'none',
						borderRadius: '2px',
						padding: '4px 8px',
						fontSize: '12px',
						cursor: 'pointer'
					}}
				>
					{editingTextId ? 'Update' : 'Add'}
				</button>
				<button
					onClick={handleTextCancel}
					style={{
						backgroundColor: '#6c757d',
						color: 'white',
						border: 'none',
						borderRadius: '2px',
						padding: '4px 8px',
						fontSize: '12px',
						cursor: 'pointer'
					}}
				>
					Cancel
				</button>
				{editingTextId && (
					<button
						onClick={handleDelete}
						style={{
							backgroundColor: '#dc3545',
							color: 'white',
							border: 'none',
							borderRadius: '2px',
							padding: '4px 8px',
							fontSize: '12px',
							cursor: 'pointer'
						}}
					>
						Delete
					</button>
				)}
			</div>
			<div style={{ fontSize: '11px', color: '#666', marginTop: '2px' }}>
				{editingTextId
					? 'Press Enter to update, Esc to cancel'
					: 'Press Enter to add, Esc to cancel'}
			</div>
		</div>
	) : null;

	return {
		onMouseDown,
		redrawText,
		textInputPopup
	};
}
