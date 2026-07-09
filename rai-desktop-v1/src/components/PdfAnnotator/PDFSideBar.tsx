import { useState, useEffect } from "react";
import type { Layer } from "../../types/types";
import { LayerToggles } from "./components/ui/LayerToggles";
import { X, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

const SideBarAnnotation = (props: {
  pageData: any;
  currentPage: number;
  loading: boolean;
  onFindingClick?: (findingId: string) => void;
  selectedAnnotId?: string | null;
  layers?: Layer[];
  counts?: Record<string, number>;
  onLayerToggle?: (id: string) => void;
  onReject?: (id: string) => void;
  onAccept?: (id: string) => void;
  showAnalyzeButton?: boolean;
  onAnalyze?: () => void;
}) => {
  const {
    pageData,
    currentPage,
    loading,
    onFindingClick,
    selectedAnnotId,
    layers = [],
    counts = {},
    onLayerToggle,
    onReject,
    onAccept,
    showAnalyzeButton = false,
    onAnalyze,
  } = props;

  const [hasAnalyzed, setHasAnalyzed] = useState(false);

  useEffect(() => {
    if (selectedAnnotId) {
      const element = document.getElementById(selectedAnnotId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [selectedAnnotId]);

  if (loading) {
    return (
      <div className="mt-4">
        <p className="text-muted-foreground italic">
          Analyzing the document
          <span className="animate-dots">...</span>
        </p>
      </div>
    );
  }

  if (showAnalyzeButton && !hasAnalyzed) {
    return (
      <div className="p-2">
        <p className="text-muted-foreground italic p-4">
          Click the button below to analyze the PDF
        </p>
        <Button
          onClick={() => {
            setHasAnalyzed(true);
            onAnalyze?.();
          }}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white gap-2 font-semibold cursor-pointer"
        >
          <Play size={16} className="fill-white" />
          Analyze PDF
        </Button>
      </div>
    );
  }
  return (
    <div className="mt-4 p-2 h-full overflow-y-scroll">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold">Page {currentPage} Findings</h3>

        {layers.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Layers:</span>
            <LayerToggles
              layers={layers}
              counts={counts}
              onToggle={onLayerToggle || (() => {})}
            />
          </div>
        )}
      </div>

      {pageData?.pages?.[currentPage - 1]?.findings?.length ?
        <ul className="space-y-6">
          {pageData.pages[currentPage - 1].findings.map((finding: any) => (
            <li
              id={finding.id}
              key={finding.id}
              className={`relative rounded-md border p-4 bg-neutral-800 ${
                selectedAnnotId === finding.id ?
                  "border-blue-500 ring-2 ring-blue-500 bg-neutral-600"
                : "border-neutral-600"
              }`}
              onClick={() => onFindingClick?.(finding.id)}
            >
              {finding.accepted && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onReject?.(finding.id);
                  }}
                  className="absolute top-2 right-2 p-1 text-gray-400 hover:bg-red-600 hover:text-white rounded-full"
                >
                  <X size={16} />
                </button>
              )}

              <p>
                <strong>Description</strong>: {finding.description}
              </p>
              <p>
                <strong>Recommendation</strong>: {finding.recommendation}
              </p>
              <p>
                <strong>AS Code</strong>:{" "}
                {finding.standards
                  ?.map(
                    (s: { code: any; clause: any; note: any }) => `${s.code}`,
                  )
                  .join(", ") || "N/A"}
              </p>

              {!finding.accepted && (
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onReject?.(finding.id);
                    }}
                    className="rounded bg-red-600 px-2 py-1 text-xs text-white"
                  >
                    Reject
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onAccept?.(finding.id);
                    }}
                    className="rounded bg-blue-600 px-2 py-1 text-xs text-white"
                  >
                    Accept
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      : <p className="text-muted-foreground">No findings for this page.</p>}
    </div>
  );
};

export default SideBarAnnotation;
