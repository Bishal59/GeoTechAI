"use client";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Pen,
  Square,
  Circle,
  Type,
  Hand,
  MoveUpRight,
  Slash,
  MousePointer2,
  MessageSquare,
  Scissors,
} from "lucide-react";
import type { Mode } from "../../../types/types";

interface PDFFreeFormProps {
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  annotationCount: number;
  onExport: () => void;
  onClearAll: () => void;
  onUndo: () => void;
  onRedo: () => void;
  disabled?: boolean;
}

export default function PDFFreeForm({
  mode,
  onModeChange,
  annotationCount,
  onExport,
  onClearAll,
  onUndo,
  onRedo,
  disabled = false,
}: PDFFreeFormProps) {
  const modeButtons = [
    { mode: "select" as Mode, label: "Select/Move", icon: MousePointer2 },
    { mode: "crop" as Mode, label: "Crop", icon: Scissors },
    { mode: "rect" as Mode, label: "Rectangle", icon: Square },
    { mode: "ellipse" as Mode, label: "Ellipse", icon: Circle },
    { mode: "line" as Mode, label: "Line", icon: Slash },
    { mode: "arrow" as Mode, label: "Arrow", icon: MoveUpRight },
    { mode: "ink" as Mode, label: "Draw", icon: Pen },
    { mode: "text" as Mode, label: "Text", icon: Type },
    { mode: "callout" as Mode, label: "Callout", icon: MessageSquare },
    { mode: "pan" as Mode, label: "Pan", icon: Hand },
  ];

  const actionButtons = [
    { label: "Export", onClick: onExport },
    { label: "Undo", onClick: onUndo, disabled: annotationCount === 0 },
    { label: "Redo", onClick: onRedo, disabled: annotationCount === 0 },
    {
      label: "Clear All",
      onClick: onClearAll,
      disabled: annotationCount === 0,
    },
  ];

  return (
    <TooltipProvider>
      <div
        style={{
          position: "absolute",
          bottom: 16,
          left: "38%",
          width: "47%",
          transform: "translateX(-50%)",
          borderRadius: "12px",
          backgroundColor: "#171717", // solid black background
          border: "1px solid #262626", // subtle dark gray border
          boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          padding: "10px 16px",
          display: "flex",
          gap: 12,
          alignItems: "center",
          zIndex: 1000,
          flexWrap: "wrap",
        }}
      >
        {modeButtons.map(({ mode: btnMode, label, icon: Icon }) => (
          <Tooltip key={btnMode}>
            <TooltipTrigger asChild>
              <div className="flex items-center overflow-hidden rounded-lg border border-neutral-700 bg-neutral-800/60 shadow-inner">
                <Button
                  variant="ghost"
                  size="icon"
                  className="cursor-pointer rounded-none bg-neutral-800 transition-colors hover:bg-neutral-700"
                  onClick={() => onModeChange(btnMode)}
                  disabled={mode === btnMode || disabled}
                >
                  <Icon size={16} />
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent
              side="top"
              className="mb-4 text-xs bg-gray-700 text-white"
            >
              {label}
            </TooltipContent>
          </Tooltip>
        ))}

        <div
          style={{
            borderLeft: "1px solid #777",
            height: "24px",
            margin: "0 8px",
          }}
        />

        {actionButtons.map((btn) => (
          <Tooltip key={btn.label}>
            <TooltipTrigger asChild>
              <div className="bg-0 flex items-center overflow-hidden rounded-lg border border-neutral-700 bg-neutral-800 shadow-inner">
                <Button
                  variant="ghost"
                  className="cursor-pointer rounded-none transition-colors hover:bg-neutral-600 dark:hover:bg-neutral-700"
                  onClick={btn.onClick}
                  disabled={disabled || btn.disabled}
                >
                  {btn.label}
                </Button>
              </div>
            </TooltipTrigger>
            <TooltipContent
              side="top"
              className="mb-4 text-xs bg-gray-700 text-white"
            >
              {btn.label}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}
