'use client';

import { useState } from 'react';
import type { Annot } from '../../../types/types';

export interface PageLayer {
	id: string;
	visible: boolean;
	[key: string]: any;
}

export interface PageState {
	annots: Annot[];
	layers: PageLayer[];
}

const defaultLayers: PageLayer[] = [
	{ id: 'shapes', visible: true }
	// { id: 'ink', visible: true },
	// { id: 'text', visible: true }
];

export function usePagesState() {
	// pages state: Map<pageNumber, PageState>
	const [pages, setPages] = useState<Map<number, PageState>>(new Map());

	// history: Map<pageNumber, PageState[]>
	const [history, setHistory] = useState<Map<number, PageState[]>>(new Map());
	const [historyIndex, setHistoryIndex] = useState<Map<number, number>>(
		new Map()
	);

	// get or create page state
	const getPage = (pageNumber: number): PageState => {
		if (!pages.has(pageNumber)) {
			const newPage: PageState = { annots: [], layers: [...defaultLayers] };
			setPages((prev) => new Map(prev).set(pageNumber, newPage));
			return newPage;
		}
		return pages.get(pageNumber)!;
	};

	// set or update page state
	const setPage = (pageNumber: number, updates: Partial<PageState>) => {
		const current = getPage(pageNumber);
		const updated: PageState = {
			...current,
			...updates,
			layers: updates.layers ? [...updates.layers] : current.layers
		};
		setPages((prev) => new Map(prev).set(pageNumber, updated));
	};

	// commit annotations & add to history
	const commitAnnots = (pageNumber: number, annots: Annot[]) => {
		const current = getPage(pageNumber);
		const updated: PageState = { ...current, annots };

		setPages((prev) => new Map(prev).set(pageNumber, updated));

		// update history
		const pageHistory = history.get(pageNumber) || [];
		const currentIndex = historyIndex.get(pageNumber) ?? -1;
		const newHistory = pageHistory.slice(0, currentIndex + 1);
		newHistory.push({ ...updated, layers: [...updated.layers] });

		setHistory((prev) => new Map(prev).set(pageNumber, newHistory));
		setHistoryIndex((prev) =>
			new Map(prev).set(pageNumber, newHistory.length - 1)
		);
	};

	// update annotations using a callback
	const updateAnnots = (
		pageNumber: number,
		updater: (prev: Annot[]) => Annot[]
	) => {
		const current = getPage(pageNumber);
		commitAnnots(pageNumber, updater(current.annots));
	};

	// undo for a page
	const undo = (pageNumber: number) => {
		const pageHistory = history.get(pageNumber) || [];
		const currentIdx = historyIndex.get(pageNumber) ?? -1;
		if (currentIdx > 0) {
			const newIndex = currentIdx - 1;
			const prevState = pageHistory[newIndex];
			setPages((prev) =>
				new Map(prev).set(pageNumber, {
					...prevState,
					layers: [...prevState.layers]
				})
			);
			setHistoryIndex((prev) => new Map(prev).set(pageNumber, newIndex));
		}
	};

	// redo for a page
	const redo = (pageNumber: number) => {
		const pageHistory = history.get(pageNumber) || [];
		const currentIdx = historyIndex.get(pageNumber) ?? -1;
		if (currentIdx < pageHistory.length - 1) {
			const newIndex = currentIdx + 1;
			const nextState = pageHistory[newIndex];
			setPages((prev) =>
				new Map(prev).set(pageNumber, {
					...nextState,
					layers: [...nextState.layers]
				})
			);
			setHistoryIndex((prev) => new Map(prev).set(pageNumber, newIndex));
		}
	};

	return { pages, getPage, setPage, commitAnnots, updateAnnots, undo, redo };
}
