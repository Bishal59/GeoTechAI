import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function PageControls({
	page,
	pageCount,
	onPrev,
	onNext
}: {
	page: number;
	pageCount: number;
	onPrev: () => void;
	onNext: () => void;
}) {
	return (
		<div
			className="flex items-center gap-2"
			style={{
				WebkitBackdropFilter: 'blur(10px)'
			}}
		>
			{/* Page label */}
			<span className="mr-2 text-sm font-medium text-neutral-600 dark:text-neutral-300">
				Page
			</span>

			{/* Control buttons group */}
			<div className="flex items-center overflow-hidden rounded-lg border border-neutral-700 bg-neutral-800 shadow-inner">
				<Button
					variant="ghost"
					size="icon"
					onClick={onPrev}
					disabled={page <= 1}
					className="rounded-none transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-700"
				>
					<ChevronLeft className="h-4 w-4" />
				</Button>

				<span className="w-[70px] px-3 text-center text-sm font-semibold text-neutral-200 select-none">
					{page} / {pageCount}
				</span>

				<Button
					variant="ghost"
					size="icon"
					onClick={onNext}
					disabled={page >= pageCount}
					className="rounded-none transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-700"
				>
					<ChevronRight className="h-4 w-4" />
				</Button>
			</div>
		</div>
	);
}
