import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Bold, Italic, List, ListOrdered, Plus, Upload } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { GeoTechPayload } from "@/pages/GeoTechReport";
import { RequiredLabel } from "@/components/GeoTech/utils/FormUtils";
import { Spinner } from "@/components/ui/spinner";
import FetchClient from "@/api/utils/FetchClient";

type LocationResult = {
  place_id: string;
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  type?: string;
  importance?: number;
  address?: {
    house_number?: string;
    road?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
    country_code?: string;
    postcode?: string;
  };
};

function ProposalRichTextarea({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value || "",
    editorProps: {
      attributes: {
        class:
          "min-h-[190px] px-4 py-3 text-sm outline-none prose prose-sm max-w-none dark:prose-invert",
      },
    },
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const currentHtml = editor.getHTML();
    if ((value || "") !== currentHtml) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [editor, value]);

  const toolbarButtonClass =
    "inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50";

  return (
    <div className="rounded-lg border border-gray-700 bg-background overflow-hidden">
      <div className="flex items-center gap-1 border-b border-gray-700 bg-muted/20 p-2">
        <button
          type="button"
          className={`${toolbarButtonClass} ${editor?.isActive("bold") ? "bg-muted text-foreground" : ""}`}
          onClick={() => editor?.chain().focus().toggleBold().run()}
          disabled={!editor}
          title="Bold"
        >
          <Bold className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`${toolbarButtonClass} ${editor?.isActive("italic") ? "bg-muted text-foreground" : ""}`}
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          disabled={!editor}
          title="Italic"
        >
          <Italic className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`${toolbarButtonClass} ${editor?.isActive("bulletList") ? "bg-muted text-foreground" : ""}`}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          disabled={!editor}
          title="Bulleted list"
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          className={`${toolbarButtonClass} ${editor?.isActive("orderedList") ? "bg-muted text-foreground" : ""}`}
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          disabled={!editor}
          title="Numbered list"
        >
          <ListOrdered className="h-4 w-4" />
        </button>
      </div>
      <div className="relative">
        <EditorContent editor={editor} />
        {!editor?.getText().trim() && (
          <p className="pointer-events-none absolute left-4 top-3 text-sm text-muted-foreground">
            Paste the proposal email or copied proposal context here...
          </p>
        )}
      </div>
    </div>
  );
}

export default function ProjectInformationStep({
  data,
  updateData,
  errors = {},
}: {
  data: GeoTechPayload;
  updateData: (data: Partial<GeoTechPayload>) => void;
  errors?: Record<string, string>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const supportFileInputRef = useRef<HTMLInputElement>(null);
  const [proposalInputMode, setProposalInputMode] = useState<"upload" | "text">(
    data.proposal_text_context?.trim() ? "text" : "upload",
  );

  const [suggestions, setSuggestions] = useState<LocationResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const autocompleteRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        autocompleteRef.current &&
        !autocompleteRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (data.location && showSuggestions) {
        setIsSearching(true);
        const client = FetchClient.create();
        client
          .get(`/location/search?q=${encodeURIComponent(data.location)}`)
          .then((res) => res.json())
          .then((resData) => {
            setSuggestions(resData.results || []);
          })
          .catch((err) => {
            console.error("Failed to fetch locations:", err);
            setSuggestions([]);
          })
          .finally(() => {
            setIsSearching(false);
          });
      } else {
        setSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [data.location, showSuggestions]);

  const handleFileSelect = (file: File) => {
    updateData({ proposal_file: file, proposal_text_context: "" });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.add("bg-muted/50");
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove("bg-muted/50");
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove("bg-muted/50");
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileSelect(e.target.files[0]);
    }
  };

  const removeFile = () => {
    updateData({ proposal_file: null });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSupportFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      const currentFiles = data.supporting_files || [];
      const currentNames = data.supporting_file_names || [];
      updateData({
        supporting_files: [...currentFiles, ...newFiles],
        supporting_file_names: [...currentNames, ...newFiles.map(() => "")],
      });
    }
    if (supportFileInputRef.current) {
      supportFileInputRef.current.value = "";
    }
  };

  const removeSupportFile = (indexToRemove: number) => {
    const currentFiles = data.supporting_files || [];
    const currentNames = data.supporting_file_names || [];

    if (indexToRemove < 3) {
      const newFiles = [...currentFiles];
      newFiles[indexToRemove] = null;
      updateData({
        supporting_files: newFiles,
      });
    } else {
      updateData({
        supporting_files: currentFiles.filter(
          (_, idx) => idx !== indexToRemove,
        ),
        supporting_file_names: currentNames.filter(
          (_, idx) => idx !== indexToRemove,
        ),
      });
    }
  };

  const updateSupportFileName = (index: number, name: string) => {
    const currentNames = [...(data.supporting_file_names || [])];
    currentNames[index] = name;
    updateData({ supporting_file_names: currentNames });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-foreground font-semibold text-sm">STEP 01</p>
        <h1 className="text-3xl font-bold mt-2">Project Information</h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          Define the core identity of this geotechnical report.
        </p>
      </div>

      {/* Project Identity Section */}
      <div>
        <h2 className="text-lg font-semibold mb-4 text-foreground">
          PROJECT IDENTITY
        </h2>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <RequiredLabel>Client Name</RequiredLabel>
            <Input
              placeholder="e.g. Nepal Infra Pvt. Ltd."
              className={`border-gray-700 ${errors.client_name ? "border-red-500" : ""}`}
              value={data.client_name}
              onChange={(e) => updateData({ client_name: e.target.value })}
            />
            {errors.client_name && (
              <p className="text-red-500 text-xs mt-1">{errors.client_name}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mt-4">
          <div className="relative" ref={autocompleteRef}>
            <RequiredLabel>Project Address</RequiredLabel>
            <Input
              placeholder="Search address..."
              className={`border-gray-700 ${errors.location ? "border-red-500" : ""}`}
              value={data.location || ""}
              onChange={(e) => {
                updateData({
                  location: e.target.value,
                  project_address: e.target.value,
                  place_id: "",
                  latitude: "",
                  longitude: "",
                });
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
            />
            {errors.location && (
              <p className="text-red-500 text-xs mt-1">{errors.location}</p>
            )}

            {showSuggestions && (data.location || "").length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-background border border-gray-700 rounded-md shadow-lg max-h-60 overflow-auto">
                {isSearching ?
                  <div className="p-3 text-sm text-muted-foreground flex items-center gap-2">
                    <Spinner className="w-4 h-4" /> Searching...
                  </div>
                  : suggestions.length > 0 ?
                    <ul>
                      {suggestions.map((loc) => (
                        <li
                          key={loc.place_id}
                          className="px-3 py-2 text-sm hover:bg-muted cursor-pointer transition-colors"
                          onClick={() => {
                            const { house_number, city, state, country } =
                              loc.address || {};
                            let formattedAddress = "";
                            if (house_number || city) {
                              formattedAddress = [
                                house_number,
                                city,
                                state,
                                country,
                              ]
                                .filter(Boolean)
                                .join(", ");
                            } else {
                              formattedAddress = loc.display_name;
                            }
                            updateData({
                              location: loc.display_name,
                              project_address: formattedAddress,
                              place_id: loc.place_id,
                              latitude: loc.lat,
                              longitude: loc.lon,
                            });
                            setShowSuggestions(false);
                          }}
                        >
                          {loc.display_name}
                        </li>
                      ))}
                    </ul>
                    : <div className="p-3 text-sm text-muted-foreground">
                      No locations found.
                    </div>
                }
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Street Number</label>
            <Input
              placeholder="e.g. Durbar Marg"
              className={`border-gray-700 ${errors.street_name ? "border-red-500" : ""}`}
              value={data.street_name || ""}
              onChange={(e) => updateData({ street_name: e.target.value })}
            />
            {errors.street_name && (
              <p className="text-red-500 text-xs mt-1">{errors.street_name}</p>
            )}
          </div>
        </div>
      </div>

      {/* Upload Proposal Section */}
      <div className="bg-muted/30 rounded-lg p-6 border border-gray-700">
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
              <div>
                <h3 className="font-semibold mb-2">Proposal Context</h3>
                <p className="text-sm text-muted-foreground">
                  Upload the signed proposal or paste the proposal email text.
                </p>
              </div>
              <div className="flex items-center bg-muted/50 p-1 rounded-md shrink-0">
                <button
                  type="button"
                  onClick={() => setProposalInputMode("upload")}
                  className={`px-4 py-1.5 text-xs font-medium rounded-sm transition-colors ${proposalInputMode === "upload" ?
                    "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setProposalInputMode("text")}
                  className={`px-4 py-1.5 text-xs font-medium rounded-sm transition-colors ${proposalInputMode === "text" ?
                    "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  Text
                </button>
              </div>
            </div>

            {proposalInputMode === "upload" ?
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-700 rounded-lg p-6 text-center cursor-pointer hover:bg-muted/20 transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFileInputChange}
                  accept=".pdf,.doc,.docx"
                />
                <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Drop file here or click to browse
                </p>
              </div>
              : <ProposalRichTextarea
                value={data.proposal_text_context || ""}
                onChange={(value) =>
                  updateData({
                    proposal_text_context: value,
                    proposal_file: null,
                  })
                }
              />
            }
          </div>

          {proposalInputMode === "upload" && data.proposal_file && (
            <div className="w-48 flex flex-col items-center gap-2 p-4 bg-background rounded-lg border border-gray-700">
              <div className="flex items-center justify-center w-12 h-12 bg-muted/50 rounded">
                <span className="text-foreground text-lg">✓</span>
              </div>
              <p className="text-sm font-medium truncate w-full text-center">
                {data.proposal_file.name}
              </p>
              <p className="text-xs text-muted-foreground">
                Verified • {(data.proposal_file.size / 1024 / 1024).toFixed(1)}{" "}
                MB
              </p>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeFile();
                }}
                className="text-xs text-foreground/60 hover:text-foreground hover:underline mt-2"
              >
                Remove
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Supporting Project Data */}
      <div className="bg-background border border-gray-700 rounded-xl p-6 shadow-sm">
        <div className="flex items-start gap-3 mb-6">
          <div className="bg-blue-500/10 p-2 rounded-lg">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5 text-blue-500"
            >
              <path d="m6 14 1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H18a2 2 0 0 1 2 2v2" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground leading-none mb-1">
              Supporting Project Data{" "}
              <span className="text-red-500 ml-1" title="Required">
                *
              </span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Attach additional documentation for AI analysis
            </p>
          </div>
          {errors.supporting_files && (
            <p className="text-red-500 text-xs mt-1 mb-2">
              {errors.supporting_files}
            </p>
          )}
        </div>

        <div className="space-y-4">
          {(data.supporting_file_names || []).map((name, idx) => {
            const file = (data.supporting_files || [])[idx];
            return (
              <div
                key={idx}
                className="flex items-center gap-4 bg-muted/20 border border-gray-700 p-3 rounded-lg"
              >
                <div className="flex-1 min-w-0">
                  {file ?
                    <>
                      <span className="text-sm truncate block text-foreground font-medium">
                        {file.name}
                      </span>
                      <span className="text-[10px] text-muted-foreground block mt-0.5">
                        {(file.size / 1024).toFixed(1)} KB
                      </span>
                    </>
                    : <label className="cursor-pointer inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-8 px-3">
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length > 0) {
                            const newFiles = [...(data.supporting_files || [])];
                            newFiles[idx] = e.target.files[0];
                            updateData({ supporting_files: newFiles });
                          }
                          e.target.value = "";
                        }}
                      />
                      <Upload className="w-3 h-3 mr-2" /> Upload File
                    </label>
                  }
                </div>

                <div className="flex-[2]">
                  <Input
                    placeholder="Document name"
                    className="h-9 border-gray-700 bg-background"
                    value={name || ""}
                    onChange={(e) => updateSupportFileName(idx, e.target.value)}
                  />
                </div>

                {idx >= 3 ?
                  <button
                    type="button"
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover:bg-accent h-9 w-9 shrink-0 text-muted-foreground hover:text-red-500"
                    onClick={() => removeSupportFile(idx)}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-4 h-4"
                    >
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                      <line x1="10" x2="10" y1="11" y2="17" />
                      <line x1="14" x2="14" y1="11" y2="17" />
                    </svg>
                  </button>
                  : <button
                    type="button"
                    className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover:bg-accent h-9 w-9 shrink-0 text-muted-foreground hover:text-red-500"
                    onClick={() => removeSupportFile(idx)}
                    disabled={!file}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-4 h-4"
                    >
                      <path d="M3 6h18" />
                      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                      <line x1="10" x2="10" y1="11" y2="17" />
                      <line x1="14" x2="14" y1="11" y2="17" />
                    </svg>
                  </button>
                }
              </div>
            );
          })}

          <input
            ref={supportFileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleSupportFileUpload}
          />
          <Button
            variant="outline"
            onClick={() => supportFileInputRef.current?.click()}
            className="w-full cursor-pointer border-dashed border-blue-500/50 text-blue-500 hover:text-blue-600 hover:border-blue-600 hover:bg-blue-500/5 mt-2"
          >
            <Plus className="w-4 h-4 mr-2" />
            {(data.supporting_files || []).length > 0 ?
              "Add More Supporting Files"
              : "Add Supporting File"}
          </Button>
        </div>
      </div>

      {/* Stakeholders Section */}
      <div>
        <h2 className="text-lg font-semibold mb-4 text-foreground">
          STAKEHOLDERS
        </h2>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <RequiredLabel>Lead Author</RequiredLabel>
            <Input
              placeholder="Er. Rajesh Shrestha, P.E."
              className={`border-gray-700 ${errors.lead_author ? "border-red-500" : ""}`}
              value={data.lead_author}
              onChange={(e) => updateData({ lead_author: e.target.value })}
            />
            {errors.lead_author && (
              <p className="text-red-500 text-xs mt-1">{errors.lead_author}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">
              Technical Reviewer
            </label>
            <Input
              placeholder="Er. Sita Adhikari, P.E."
              className="border-gray-700"
              value={data.technical_reviewer}
              onChange={(e) =>
                updateData({ technical_reviewer: e.target.value })
              }
            />
          </div>
        </div>
      </div>

      {/* Report Insight Section */}
      <div className="bg-muted/30 rounded-lg p-4 border border-gray-700">
        <div className="flex gap-3">
          <div className="flex-shrink-0 flex items-start pt-1">
            <div className="flex items-center justify-center h-6 w-6 rounded-full bg-muted/50 text-foreground text-sm">
              💡
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-sm mb-1">Report Insight</h3>
            <p className="text-sm text-muted-foreground">
              Linking the proposal automatically populates the "Scope of Work"
              section based on the agreed deliverables.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Navigation */}
      {/* <div className="flex items-center justify-between pt-8 border-t border-gray-700">
        <p className="text-xs text-muted-foreground">
          ● ALL CHANGES AUTOSAVED AT 10:42 AM
        </p>
        <div className="flex gap-3">
          <Button variant="outline">BACK</Button>
          <Button className="bg-foreground text-background hover:bg-muted">
            NEXT STEP
          </Button>
        </div>
      </div> */}
    </div>
  );
}
