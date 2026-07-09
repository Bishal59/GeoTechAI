import { useRef, useState, useEffect } from "react";
import { type Editor } from "@tiptap/react";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Table as TableIcon,
  Image as ImageIcon,
  Link as LinkIcon,
  Highlighter,
  Minus,
  Undo,
  Redo,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Quote,
  ChevronDown,
} from "lucide-react";

interface EditorToolbarProps {
  editor: Editor | null;
}

const FONT_FAMILIES = [
  { label: "Default", value: "" },
  { label: "Arial", value: "Arial, sans-serif" },
  { label: "Calibri", value: "Calibri, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Times New Roman", value: "'Times New Roman', serif" },
  { label: "Courier New", value: "'Courier New', monospace" },
  { label: "Verdana", value: "Verdana, sans-serif" },
  { label: "Trebuchet MS", value: "'Trebuchet MS', sans-serif" },
];

const FONT_SIZES = [
  "8", "9", "10", "11", "12", "14", "16", "18",
  "20", "22", "24", "26", "28", "32", "36", "40", "48", "72",
];

const TEXT_COLORS = [
  "#000000", "#1e293b", "#334155", "#64748b", "#94a3b8",
  "#ef4444", "#f97316", "#f59e0b", "#eab308", "#84cc16",
  "#22c55e", "#10b981", "#14b8a6", "#06b6d4", "#3b82f6",
  "#6366f1", "#8b5cf6", "#a855f7", "#ec4899", "#f43f5e",
  "#ffffff",
];

const HIGHLIGHT_COLORS = [
  "#fef08a", "#bbf7d0", "#bfdbfe", "#fde68a", "#fecaca",
  "#e9d5ff", "#fbcfe8", "#fed7aa", "#d1fae5", "#cffafe",
];

const Divider = () => (
  <div className="w-[1px] h-5 bg-slate-300 mx-1 flex-shrink-0" />
);

// ─── Dropdown that stays open while you interact inside it ──────────────────
// Uses onMouseDown + e.preventDefault() throughout so the editor never loses
// focus before Tiptap commands are executed.
function ColorDropdown({
  trigger,
  children,
}: {
  trigger: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    // Use capture so we catch it before anything else
    document.addEventListener("mousedown", handler, true);
    return () => document.removeEventListener("mousedown", handler, true);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={ref} className="relative flex-shrink-0">
      {/* Toggle trigger — prevent default so editor keeps focus */}
      <div
        onMouseDown={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
        }}
      >
        {trigger}
      </div>

      {open && (
        <div className="absolute top-full left-0 mt-1 z-[9999] bg-white border border-slate-200 rounded-xl p-2.5 shadow-2xl min-w-max">
          {children(close)}
        </div>
      )}
    </div>
  );
}

export function EditorToolbar({ editor }: EditorToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imgMenuOpen, setImgMenuOpen] = useState(false);
  const imgMenuRef = useRef<HTMLDivElement>(null);

  // Close image menu on outside click
  useEffect(() => {
    if (!imgMenuOpen) return;
    const handler = (e: MouseEvent) => {
      if (imgMenuRef.current && !imgMenuRef.current.contains(e.target as Node)) {
        setImgMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler, true);
    return () => document.removeEventListener("mousedown", handler, true);
  }, [imgMenuOpen]);

  if (!editor) return null;

  // ── Image helpers ──────────────────────────────────────────────────────
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target?.result as string;
      if (src) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (editor.chain().focus() as any).setImage({ src }).run();
      }
    };
    reader.readAsDataURL(file);
    // reset so same file can be re-selected
    e.target.value = "";
  };

  const addImageFromURL = () => {
    const url = window.prompt("Enter image URL");
    if (url) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (editor.chain().focus() as any).setImage({ src: url }).run();
    }
  };

  // ── Link ────────────────────────────────────────────────────────────────
  const setLink = () => {
    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt("Enter link URL", previousUrl);
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (url) {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: url })
        .run();
    }
  };

  // ── Table ───────────────────────────────────────────────────────────────
  const insertTable = () => {
    editor
      .chain()
      .focus()
      .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
      .run();
  };

  // ── Heading ─────────────────────────────────────────────────────────────
  const currentHeading = () => {
    for (let i = 1; i <= 4; i++) {
      if (editor.isActive("heading", { level: i })) return `H${i}`;
    }
    return "Normal";
  };

  const setHeading = (value: string) => {
    if (value === "Normal") {
      editor.chain().focus().setParagraph().run();
    } else {
      const level = parseInt(value.replace("H", ""), 10) as 1 | 2 | 3 | 4;
      editor.chain().focus().toggleHeading({ level }).run();
    }
  };

  // ── Shared button component ─────────────────────────────────────────────
  const Btn = ({
    onClick,
    isActive,
    title,
    children,
    className = "",
  }: {
    onClick: () => void;
    isActive?: boolean;
    title: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <button
      onMouseDown={(e) => {
        e.preventDefault(); // keep editor focus
        onClick();
      }}
      title={title}
      className={`h-7 w-7 flex items-center justify-center rounded transition-all flex-shrink-0 cursor-pointer ${
        isActive
          ? "bg-blue-600 text-white shadow-sm"
          : "text-slate-600 hover:bg-slate-200 hover:text-slate-900"
      } ${className}`}
    >
      {children}
    </button>
  );

  const currentFontFamily = editor.getAttributes("textStyle").fontFamily || "";
  const currentFontSize =
    editor.getAttributes("textStyle").fontSize?.replace("px", "") || "14";
  const activeTextColor = editor.getAttributes("textStyle").color || "#000000";
  const activeHighlight = editor.isActive("highlight")
    ? editor.getAttributes("highlight").color
    : null;

  return (
    <div className="flex flex-wrap items-center gap-y-1 gap-x-0.5 w-full">

      {/* ── Undo / Redo ── */}
      <Btn onClick={() => editor.chain().focus().undo().run()} title="Undo">
        <Undo className="h-3.5 w-3.5" />
      </Btn>
      <Btn onClick={() => editor.chain().focus().redo().run()} title="Redo">
        <Redo className="h-3.5 w-3.5" />
      </Btn>

      <Divider />

      {/* ── Heading / Paragraph ── */}
      <select
        value={currentHeading()}
        onChange={(e) => setHeading(e.target.value)}
        title="Text Style"
        className="h-7 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-1.5 cursor-pointer hover:bg-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-400 transition-colors min-w-[72px]"
      >
        <option value="Normal">Normal</option>
        <option value="H1">Heading 1</option>
        <option value="H2">Heading 2</option>
        <option value="H3">Heading 3</option>
        <option value="H4">Heading 4</option>
      </select>

      <Divider />

      {/* ── Font Family ── */}
      <select
        value={currentFontFamily}
        onChange={(e) => {
          if (e.target.value === "") {
            editor.chain().focus().unsetFontFamily().run();
          } else {
            editor.chain().focus().setFontFamily(e.target.value).run();
          }
        }}
        title="Font Family"
        style={{ fontFamily: currentFontFamily || "inherit" }}
        className="h-7 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-1.5 cursor-pointer hover:bg-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-400 transition-colors min-w-[100px] max-w-[110px]"
      >
        {FONT_FAMILIES.map((ff) => (
          <option
            key={ff.value}
            value={ff.value}
            style={{ fontFamily: ff.value || "inherit" }}
          >
            {ff.label}
          </option>
        ))}
      </select>

      {/* ── Font Size ── */}
      <select
        value={currentFontSize}
        onChange={(e) => {
          editor.chain().focus().setFontSize(`${e.target.value}px`).run();
        }}
        title="Font Size"
        className="h-7 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-1.5 cursor-pointer hover:bg-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-400 transition-colors w-[56px]"
      >
        {FONT_SIZES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      <Divider />

      {/* ── Bold / Italic / Underline / Strikethrough ── */}
      <Btn
        onClick={() => editor.chain().focus().toggleBold().run()}
        isActive={editor.isActive("bold")}
        title="Bold (Ctrl+B)"
      >
        <Bold className="h-3.5 w-3.5" strokeWidth={2.5} />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().toggleItalic().run()}
        isActive={editor.isActive("italic")}
        title="Italic (Ctrl+I)"
      >
        <Italic className="h-3.5 w-3.5" />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        isActive={editor.isActive("underline")}
        title="Underline (Ctrl+U)"
      >
        <UnderlineIcon className="h-3.5 w-3.5" />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().toggleStrike().run()}
        isActive={editor.isActive("strike")}
        title="Strikethrough"
      >
        <Strikethrough className="h-3.5 w-3.5" />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().toggleSubscript().run()}
        isActive={editor.isActive("subscript")}
        title="Subscript"
      >
        <SubscriptIcon className="h-3.5 w-3.5" />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().toggleSuperscript().run()}
        isActive={editor.isActive("superscript")}
        title="Superscript"
      >
        <SuperscriptIcon className="h-3.5 w-3.5" />
      </Btn>

      <Divider />

      {/* ── Text Color ── */}
      <ColorDropdown
        trigger={
          <button
            title="Text Color"
            className="h-7 px-1.5 flex flex-col items-center justify-center rounded hover:bg-slate-200 transition-colors gap-[2px] cursor-pointer"
          >
            <span className="text-[12px] font-bold text-slate-700 leading-none select-none">
              A
            </span>
            <span
              className="block h-[3px] w-4 rounded-full"
              style={{ backgroundColor: activeTextColor }}
            />
          </button>
        }
      >
        {(close) => (
          <>
            <p className="text-[10px] font-semibold text-slate-400 uppercase px-0.5 mb-2 tracking-wide">
              Text Color
            </p>
            <div className="grid grid-cols-7 gap-1.5 mb-2">
              {TEXT_COLORS.map((color) => (
                <button
                  key={color}
                  title={color}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    editor.chain().focus().setColor(color).run();
                    close();
                  }}
                  className="w-5 h-5 rounded-full border border-slate-300 hover:scale-110 transition-transform cursor-pointer"
                  style={{
                    backgroundColor: color,
                    boxShadow:
                      activeTextColor === color
                        ? "0 0 0 2px #3b82f6"
                        : undefined,
                  }}
                />
              ))}
            </div>
            <button
              onMouseDown={(e) => {
                e.preventDefault();
                editor.chain().focus().unsetColor().run();
                close();
              }}
              className="w-full text-[11px] text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg py-1 transition-colors cursor-pointer"
            >
              Reset color
            </button>
          </>
        )}
      </ColorDropdown>

      {/* ── Highlight Color ── */}
      <ColorDropdown
        trigger={
          <button
            title="Highlight Color"
            className="h-7 px-1.5 flex flex-col items-center justify-center rounded hover:bg-slate-200 transition-colors gap-[2px] cursor-pointer"
          >
            <Highlighter className="h-3.5 w-3.5 text-slate-700" />
            <span
              className="block h-[3px] w-4 rounded-full border border-slate-300"
              style={{ backgroundColor: activeHighlight || "#fef08a" }}
            />
          </button>
        }
      >
        {(close) => (
          <>
            <p className="text-[10px] font-semibold text-slate-400 uppercase px-0.5 mb-2 tracking-wide">
              Highlight
            </p>
            <div className="grid grid-cols-5 gap-1.5 mb-2">
              {HIGHLIGHT_COLORS.map((color) => (
                <button
                  key={color}
                  title={color}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    editor.chain().focus().toggleHighlight({ color }).run();
                    close();
                  }}
                  className="w-6 h-6 rounded border border-slate-300 hover:scale-110 transition-transform cursor-pointer"
                  style={{
                    backgroundColor: color,
                    boxShadow:
                      activeHighlight === color
                        ? "0 0 0 2px #3b82f6"
                        : undefined,
                  }}
                />
              ))}
            </div>
            <button
              onMouseDown={(e) => {
                e.preventDefault();
                editor.chain().focus().unsetHighlight().run();
                close();
              }}
              className="w-full text-[11px] text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg py-1 transition-colors cursor-pointer"
            >
              Remove highlight
            </button>
          </>
        )}
      </ColorDropdown>

      <Divider />

      {/* ── Alignment ── */}
      <Btn
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
        isActive={editor.isActive({ textAlign: "left" })}
        title="Align Left"
      >
        <AlignLeft className="h-3.5 w-3.5" />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
        isActive={editor.isActive({ textAlign: "center" })}
        title="Align Center"
      >
        <AlignCenter className="h-3.5 w-3.5" />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
        isActive={editor.isActive({ textAlign: "right" })}
        title="Align Right"
      >
        <AlignRight className="h-3.5 w-3.5" />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}
        isActive={editor.isActive({ textAlign: "justify" })}
        title="Justify"
      >
        <AlignJustify className="h-3.5 w-3.5" />
      </Btn>

      <Divider />

      {/* ── Lists & Blockquote ── */}
      <Btn
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        isActive={editor.isActive("bulletList")}
        title="Bullet List"
      >
        <List className="h-3.5 w-3.5" />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        isActive={editor.isActive("orderedList")}
        title="Ordered List"
      >
        <ListOrdered className="h-3.5 w-3.5" />
      </Btn>
      <Btn
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        isActive={editor.isActive("blockquote")}
        title="Blockquote"
      >
        <Quote className="h-3.5 w-3.5" />
      </Btn>

      <Divider />

      {/* ── Table ── */}
      <Btn onClick={insertTable} title="Insert Table">
        <TableIcon className="h-3.5 w-3.5" />
      </Btn>

      {/* ── Horizontal Rule ── */}
      <Btn
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
        title="Horizontal Rule"
      >
        <Minus className="h-3.5 w-3.5" />
      </Btn>

      <Divider />

      {/* ── Image: upload from disk ── */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageUpload}
      />
      <div ref={imgMenuRef} className="relative flex-shrink-0">
        <button
          title="Insert Image"
          onMouseDown={(e) => {
            e.preventDefault();
            setImgMenuOpen((v) => !v);
          }}
          className="h-7 px-1.5 flex items-center gap-0.5 rounded hover:bg-slate-200 transition-colors cursor-pointer text-slate-600"
        >
          <ImageIcon className="h-3.5 w-3.5" />
          <ChevronDown className="h-3 w-3 text-slate-400" />
        </button>
        {imgMenuOpen && (
          <div className="absolute top-full left-0 mt-1 z-[9999] bg-white border border-slate-200 rounded-xl p-1.5 shadow-2xl min-w-[155px]">
            <button
              onMouseDown={(e) => {
                e.preventDefault();
                setImgMenuOpen(false);
                setTimeout(() => fileInputRef.current?.click(), 50);
              }}
              className="text-left text-[12px] text-slate-700 hover:bg-slate-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer w-full"
            >
              📁 Upload from disk
            </button>
            <button
              onMouseDown={(e) => {
                e.preventDefault();
                setImgMenuOpen(false);
                addImageFromURL();
              }}
              className="text-left text-[12px] text-slate-700 hover:bg-slate-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer w-full"
            >
              🔗 Insert from URL
            </button>
          </div>
        )}
      </div>

      {/* ── Link ── */}
      <Btn
        onClick={setLink}
        isActive={editor.isActive("link")}
        title="Insert / Edit Link"
      >
        <LinkIcon className="h-3.5 w-3.5" />
      </Btn>
    </div>
  );
}
