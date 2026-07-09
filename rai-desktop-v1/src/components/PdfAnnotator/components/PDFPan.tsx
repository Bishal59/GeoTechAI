import { useRef, useState, useEffect } from 'react';

export interface PDFPanProps {
	containerRef: React.RefObject<HTMLDivElement | null>;
	disabled?: boolean;
}

export default function usePDFPan({
	containerRef,
	disabled = false
}: PDFPanProps) {
	const [offset, setOffset] = useState({ x: 0, y: 0 });
	const panState = useRef({
		isPanning: false,
		startX: 0,
		startY: 0,
		lastX: 0,
		lastY: 0
	});

	useEffect(() => {
		if (containerRef.current) {
			// containerRef.current.style.transform = `translate(${offset.x}px, ${offset.y}px)`;
			containerRef.current.style.cursor = disabled ? 'default' : 'grab';
		}
	}, [offset, disabled, containerRef]);

	// Helper to clamp values mainly to fix the size of the pdf
	const clampOffset = (x: number, y: number) => {
		if (!containerRef.current || !containerRef.current.parentElement)
			return { x, y };

		const container = containerRef.current;
		const viewport = container.parentElement;

		const cRect = container.getBoundingClientRect();
		const vRect = viewport?.getBoundingClientRect() || { width: 0, height: 0 };

		// A simple heuristic: Don't let the center of the content go outside the viewport.
		const contentWidth = cRect.width;
		const contentHeight = cRect.height;
		const viewportWidth = vRect.width;
		const viewportHeight = vRect.height;

		// Let's measure on the fly.
		const limitX = Math.max(contentWidth, viewportWidth);
		const limitY = Math.max(contentHeight, viewportHeight);
		
		const newX = Math.max(-limitX, Math.min(limitX, x));
		const newY = Math.max(-limitY, Math.min(limitY, y));
		
		return { x: newX, y: newY };
	};

	// Start panning
	function handleMouseDown(e: React.MouseEvent) {
		if (disabled) return;

		panState.current.isPanning = true;
		panState.current.startX = e.clientX - panState.current.lastX;
		panState.current.startY = e.clientY - panState.current.lastY;

		// Prevent text selection while panning
		if (containerRef.current) {
			containerRef.current.style.cursor = 'grabbing';
		}
	}

	// Continue panning
	function handleMouseMove(e: React.MouseEvent) {
		if (!panState.current.isPanning || disabled) return;

		let x = e.clientX - panState.current.startX;
		let y = e.clientY - panState.current.startY;

		// Apply clamping
		const clamped = clampOffset(x, y);
		x = clamped.x;
		y = clamped.y;

		panState.current.lastX = x;
		panState.current.lastY = y;
		setOffset({ x, y });
	}

	// End panning
	function handleMouseUp() {
		if (!panState.current.isPanning) return;
		panState.current.isPanning = false;

		if (containerRef.current) {
			containerRef.current.style.cursor = 'grab';
		}
	}

	function handleMouseLeave() {
		if (panState.current.isPanning) {
			handleMouseUp();
		}
	}

	function handleResetPan() {
		setOffset({ x: 0, y: 0 });
		panState.current.lastX = 0;
		panState.current.lastY = 0;
	}
	function handlePanWheel(e: React.WheelEvent) {
		e.preventDefault();
		if (!containerRef.current) return;
		let dx = e.deltaX;
		let dy = e.deltaY;
		if (e.shiftKey && dx === 0 && dy !== 0) {
			dx = dy;
			dy = 0;
		}
		const newX = offset.x - dx;
		const newY = offset.y - dy;

		const clamped = clampOffset(newX, newY);

		setOffset(clamped);
		panState.current.lastX = clamped.x;
		panState.current.lastY = clamped.y;
	}
	// Apply transform to container
	if (containerRef.current) {
		containerRef.current.style.cursor = disabled ? 'default' : 'grab';
	}

	return {
		panControls: (
			<button
				onClick={handleResetPan}
				disabled={disabled}
			>
				Reset Pan
			</button>
		),
		offset,
		handleMouseDown,
		handleMouseMove,
		handleMouseUp,
		handleMouseLeave,
		handleResetPan,
		handlePanWheel
	};
}
