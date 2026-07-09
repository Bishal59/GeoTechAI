import React, { useRef, useState, useCallback } from "react";
import { Camera } from "lucide-react";

export interface CoverPageData {
  title: string;
  // date: string;
  // tagline: string;
  coverImageUrl: string | null;
}

interface ReportCoverPageProps {
  data: CoverPageData;
  onChange: (data: CoverPageData) => void;
  isPrintMode?: boolean;
}

const defaultCoverData: CoverPageData = {
  title: "",
  // date: "21 November 2023",
  // tagline: "The Power of Commitment",
  coverImageUrl: null,
};

export { defaultCoverData };

// Thin editable field — renders a plain contentEditable span
function EditableField({
  value,
  onChange,
  className,
  style,
  placeholder,
  tag = "span",
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  tag?: keyof React.JSX.IntrinsicElements;
}) {
  const ref = useRef<HTMLElement>(null);

  const handleBlur = () => {
    if (ref.current) onChange(ref.current.innerText);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Prevent Enter from creating <div> nodes — use Shift+Enter for line break
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      (e.target as HTMLElement).blur();
    }
  };

  const Component = tag as any;

  return (
    <Component
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      data-placeholder={placeholder}
      className={className}
      style={{ ...style, outline: "none" }}
      dangerouslySetInnerHTML={{ __html: value }}
    />
  );
}

export function ReportCoverPage({
  data,
  onChange,
  isPrintMode = false,
}: ReportCoverPageProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const update = useCallback(
    (key: keyof CoverPageData, value: string | null) => {
      onChange({ ...data, [key]: value } as CoverPageData);
    },
    [data, onChange],
  );

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      update("coverImageUrl", e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleImageFile(file);
  };

  return (
    <>
      {/* Editable field placeholder styles */}
      <style>{`
        [contenteditable][data-placeholder]:empty:before {
          content: attr(data-placeholder);
          color: #94a3b8;
          pointer-events: none;
        }
        .cover-editable-field {
          border-radius: 3px;
          transition: background 0.15s, box-shadow 0.15s;
          cursor: text;
          display: block;
          min-width: 40px;
        }
        .cover-editable-field:hover {
          background: rgba(14, 165, 233, 0.06);
        }
        .cover-editable-field:focus {
          background: rgba(14, 165, 233, 0.08);
          box-shadow: 0 0 0 1.5px rgba(14, 165, 233, 0.35);
        }
        @media print {
          .cover-no-print { display: none !important; }
          .cover-editable-field:hover,
          .cover-editable-field:focus {
            background: transparent !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      {/* Cover page container — fills the full printable area */}
      <div
        className="w-full flex flex-col"
        style={{
          minHeight: "100%",
          fontFamily: "'Georgia', 'Times New Roman', serif",
        }}
      >
        {/* ── Top content section ── */}
        <div className="flex-1 px-2 pt-4 pb-8 flex flex-col justify-start">
          {/* Main title */}
          <EditableField
            tag="h1"
            value={data.title}
            onChange={(v) => update("title", v)}
            placeholder="Report Title"
            className="cover-editable-field text-[#0f172a] font-bold leading-tight mb-3 px-1"
            style={
              {
                fontSize: "32px",
                fontFamily: "'Georgia', serif",
              } as React.CSSProperties
            }
          />


          {/* Author code */}
          {/* <EditableField
            tag="p"
            value={data.authorCode}
            onChange={(v) => update("authorCode", v)}
            placeholder="Author"
            className="cover-editable-field text-[#475569] mb-2 px-1"
            style={{ fontSize: "15px" } as React.CSSProperties}
          /> */}

          {/* Date */}
          {/* <EditableField
            tag="p"
            value={data.date}
            onChange={(v) => update("date", v)}
            placeholder="Date"
            className="cover-editable-field text-[#475569] mb-8 px-1"
            style={{ fontSize: "15px" } as React.CSSProperties}
          /> */}

          {/* Arrow + tagline */}
          {/* <div className="flex items-center gap-3 mt-2">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="flex-shrink-0 text-[#0f172a]"
            >
              <path
                d="M5 12H19M19 12L13 6M19 12L13 18"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <EditableField
              tag="span"
              value={data.tagline}
              onChange={(v) => update("tagline", v)}
              placeholder="Tagline"
              className="cover-editable-field font-bold text-[#0f172a] px-1"
              style={
                {
                  fontSize: "15px",
                  fontFamily: "'Georgia', serif",
                } as React.CSSProperties
              }
            />
          </div> */}
        </div>

        {/* ── Cover image section ── */}
        <div
          className={`relative w-full overflow-hidden ${isDragging ? "ring-2 ring-sky-400 ring-inset" : ""}`}
          style={{ minHeight: "380px", background: "#1e293b" }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {
            data.coverImageUrl ?
              <img
                src={data.coverImageUrl}
                alt="Cover"
                className="w-full h-full object-cover"
                style={{ minHeight: "380px", display: "block" }}
              />
              // Placeholder when no image
            : <div
                className="w-full flex flex-col items-center justify-center text-center"
                style={{
                  minHeight: "380px",
                  background:
                    "linear-gradient(160deg, #0f2444 0%, #1a3a5c 50%, #0f1f38 100%)",
                }}
              >
                <div className="text-[#334155] text-[48px] mb-3 select-none">
                  ⛰
                </div>
                <p className="text-[#64748b] text-[13px] font-medium">
                  No cover image
                </p>
                <p className="text-[#475569] text-[11px] mt-1">
                  Click the button below or drag an image here
                </p>
              </div>

          }

          {/* Dark gradient overlay at bottom */}
          {data.coverImageUrl && (
            <div
              className="absolute bottom-0 left-0 right-0"
              style={{
                height: "80px",
                background:
                  "linear-gradient(to bottom, transparent, rgba(0,0,0,0.3))",
                pointerEvents: "none",
              }}
            />
          )}

          {/* Upload button — hidden in print */}
          {!isPrintMode && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="cover-no-print absolute top-3 right-3 flex items-center gap-1.5 bg-white/90 hover:bg-white text-[#0f172a] text-[11px] font-semibold px-3 py-1.5 rounded shadow-sm transition-colors"
              style={{ letterSpacing: "0.02em" }}
            >
              <Camera size={12} />
              {data.coverImageUrl ? "Change image" : "Upload image"}
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImageFile(file);
              e.target.value = "";
            }}
          />
        </div>

        {/* ── Bottom dark bar (matches the reference design) ── */}
        <div className="w-full bg-[#0f172a]" style={{ height: "10px" }} />

        {/* Edit hint bar — hidden in print */}
        {!isPrintMode && (
          <div className="cover-no-print flex items-center gap-2 px-3 py-2 bg-[#f8fafc] border-t border-[#e2e8f0]">
            <span className="text-[10px] text-[#94a3b8] font-medium tracking-wide">
              COVER PAGE
            </span>
            <span className="text-[#e2e8f0]">·</span>
            <span className="text-[10px] text-[#94a3b8]">
              Click any text to edit &nbsp;·&nbsp; Drag &amp; drop or upload an
              image
            </span>
          </div>
        )}
      </div>
    </>
  );
}
