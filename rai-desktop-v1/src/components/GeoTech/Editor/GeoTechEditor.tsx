import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import ImageResize from "tiptap-extension-resize-image";
import Link from "@tiptap/extension-link";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableCell } from "@tiptap/extension-table-cell";
import Color from "@tiptap/extension-color";
import { TextStyle } from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import Highlight from "@tiptap/extension-highlight";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { FontSize } from "./FontSize";
import { EditorToolbar } from "./EditorToolbar";
import { Button } from "@/components/ui/button";
import { BookDown, FileDown, Loader2 } from "lucide-react";
import { useRef, useState, useEffect, useCallback, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { useReactToPrint } from "react-to-print";
import FetchClient from "@/api/utils/FetchClient";
import {
  ReportCoverPage,
  CoverPageData,
  defaultCoverData,
} from "./ReportCoverPage";
import {
  DocumentControlPage,
  DocumentControlData,
  defaultDocumentControlData,
  CompanySettings,
} from "./DocumentControlPage";
import { exportToDocx } from "./docxExporter";
import { SitePhotosContext } from "./SitePhotosContext";
import { SiteImagesExtension } from "./SiteImagesExtension";
import { SitePhotosSection } from "./SitePhotosSection";
import pdfjs from "@/utils/pdfWorker";

// ─── Types ────────────────────────────────────────────────────────────────────

interface TocItem {
  id: string;
  text: string;
  level: number;
  page: number;
}

interface GeoTechEditorProps {
  initialContent?: string;
  onUpdate?: (html: string) => void;
  projectId?: string | null;
  /** Persisted cover page data — pass saved JSON, defaults to template values */
  initialCoverData?: Partial<CoverPageData>;
  /** Called whenever cover fields change so the parent can persist them */
  onCoverUpdate?: (data: CoverPageData) => void;
  /** Persisted document control data */
  initialDocControlData?: Partial<DocumentControlData>;
  /** Called whenever document control fields change */
  onDocControlUpdate?: (data: DocumentControlData) => void;
}

const defaultContent = ``;

// Global cache for project info and settings to prevent duplicate API hits across mounts
const editorCache = {
  projectInfo: {} as Record<
    string,
    {
      info: { clientName: string; projectAddress: string };
      cover: { title: string };
      docControl: { revisions: any[] };
    }
  >,
  reportSettings: null as any,
  companyLogo: "" as string,
};

// ─── Component ────────────────────────────────────────────────────────────────

export function GeoTechEditor({
  initialContent = defaultContent,
  onUpdate,
  projectId,
  initialCoverData,
  onCoverUpdate,
  initialDocControlData,
  onDocControlUpdate,
}: GeoTechEditorProps) {
  const printableRef = useRef<HTMLDivElement>(null);
  const editorScrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const hasLoadedProjectInfoRef = useRef<string | null>(null);
  const hasLoadedSettingsRef = useRef(false);
  const isLoadingAppendixRef = useRef(false);
  const hasLoadedAppendixRef = useRef(false);

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [tocItems, setTocItems] = useState<TocItem[]>([]);
  const [staticPdfImages, setStaticPdfImages] = useState<string[]>([]);
  const [isPrintMode, setIsPrintMode] = useState(false);
  const [hasSiteImagesTag, setHasSiteImagesTag] = useState(
    initialContent.includes("<site_images"),
  );

  // Cover page state — merge defaults with any persisted data
  const [coverData, setCoverData] = useState<CoverPageData>({
    ...defaultCoverData,
    ...initialCoverData,
  });

  const [projectInfo, setProjectInfo] = useState<{
    clientName: string;
    projectAddress: string;
  }>({ clientName: "", projectAddress: "" });

  const [reportSettings, setReportSettings] = useState<CompanySettings | null>(
    null,
  );
  const [companyLogo, setCompanyLogo] = useState<string>("");

  // Document control state
  const [docControlData, setDocControlData] = useState<DocumentControlData>({
    ...defaultDocumentControlData,
    ...initialDocControlData,
  });

  const defaultPhotoTitles = [
    "Plate 1: Existing site conditions at borehole BH01, photograph taken facing north",
    "Plate 2: Existing site conditions at borehole HA02, photograph taken facing south",
    "Plate 3: Existing site conditions at borehole BH02, photograph taken facing west",
    "Plate 4: Existing site conditions at borehole HA03, photograph taken facing west",
    "Plate 5: Existing site conditions, photograph taken",
    "Plate 6: Existing site conditions, photograph taken",
  ];

  const NUM_PHOTOS = 6;
  const [sitePhotos, setSitePhotos] = useState<
    Array<{ url: string; title: string }>
  >(
    Array.from({ length: NUM_PHOTOS }, (_, i) => ({
      url: "",
      title: defaultPhotoTitles[i],
    })),
  );

  useEffect(() => {
    setDocControlData((prev) => {
      const shouldUpdateProjectName =
        !prev.projectName ||
        prev.projectName === defaultDocumentControlData.projectName;
      const shouldUpdateDocumentTitle =
        !prev.documentTitle ||
        prev.documentTitle === defaultDocumentControlData.documentTitle;

      if (!shouldUpdateProjectName && !shouldUpdateDocumentTitle) {
        return prev;
      }

      return {
        ...prev,
        projectName:
          shouldUpdateProjectName ? coverData.title : prev.projectName,
      };
    });
  }, [coverData.title]);

  // ── Fetch project info for header/footer ──────────────────────────────────
  useEffect(() => {
    if (!projectId) return;

    // Check memory cache first
    if (editorCache.projectInfo[projectId]) {
      const cached = editorCache.projectInfo[projectId];
      setProjectInfo(cached.info);
      setCoverData((prev) => ({ ...prev, ...cached.cover }));
      setDocControlData((prev) => ({
        ...prev,
        revisions: prev.revisions.map((revision, index) =>
          index === 0 ?
            { ...revision, ...cached.docControl.revisions[index] }
            : revision,
        ),
      }));
      return;
    }

    if (hasLoadedProjectInfoRef.current === projectId) return;

    const fetchProjectInfo = async () => {
      hasLoadedProjectInfoRef.current = projectId;
      try {
        const apiClient = FetchClient.create();
        const response = await apiClient.get(`/report/project/${projectId}`);
        const projectData = await response.json();
        if (projectData?.project) {
          const info = {
            clientName: projectData.project.ClientName || "",
            projectAddress: projectData.project.ProjectAddress || "",
          };
          setProjectInfo(info);

          const { ProjectAddress, StreetName } = projectData.project || {};

          const location =
            StreetName ?
              `${StreetName}, ${ProjectAddress}`
              : ProjectAddress || "";

          const cover = {
            title:
              location ?
                `${location} Geotechnical Report`
                : "Geotechnical Report",
          };
          setCoverData((prev) => ({
            ...prev,
            ...cover,
          }));

          const leadAuthor = projectData.project.LeadAuthor || "";
          const technicalReviewer = projectData.project.TechnicalReviewer || "";

          const docControlUpdate = {
            revisions: docControlData.revisions.map((revision, index) =>
              index === 0 ?
                {
                  ...revision,
                  author: revision.author || leadAuthor,
                  reviewerName: revision.reviewerName || technicalReviewer,
                }
                : revision,
            ),
          };

          setDocControlData((prev) => ({
            ...prev,
            revisions: prev.revisions.map((revision, index) =>
              index === 0 ?
                {
                  ...revision,
                  author: revision.author || leadAuthor,
                  reviewerName: revision.reviewerName || technicalReviewer,
                }
                : revision,
            ),
          }));

          // Cache the response values
          editorCache.projectInfo[projectId] = {
            info,
            cover,
            docControl: docControlUpdate,
          };
        }
      } catch (error) {
        console.error("Failed to fetch project info for header/footer:", error);
      }
    };
    fetchProjectInfo();
  }, [projectId]);

  // ── Fetch report settings ────────────────────────────────────────────────
  useEffect(() => {
    // Check memory cache first
    if (editorCache.reportSettings) {
      setReportSettings(editorCache.reportSettings);
      if (editorCache.companyLogo) {
        setCompanyLogo(editorCache.companyLogo);
      }
      return;
    }

    if (hasLoadedSettingsRef.current) return;

    const fetchReportSettings = async () => {
      hasLoadedSettingsRef.current = true;
      try {
        const apiClient = FetchClient.create();
        const response = await apiClient.get("/report/settings");
        const json = await response.json();
        if (json?.settings) {
          setReportSettings(json.settings);
          editorCache.reportSettings = json.settings;
        }

        // Fetch Logo separately
        try {
          const logoBlob = await apiClient.getBlob(
            "/report/report-settings/logo",
          );
          if (logoBlob && logoBlob.size > 0) {
            const reader = new FileReader();
            reader.onloadend = () => {
              const base64Logo = reader.result as string;
              setCompanyLogo(base64Logo);
              editorCache.companyLogo = base64Logo;
            };
            reader.readAsDataURL(logoBlob);
          }
        } catch (logoError) {
          console.error("Failed to fetch company logo:", logoError);
        }
      } catch (error) {
        console.error("Failed to fetch report settings:", error);
      }
    };
    fetchReportSettings();
  }, []);

  const handleCoverChange = useCallback(
    (data: CoverPageData) => {
      setCoverData(data);
      onCoverUpdate?.(data);
    },
    [onCoverUpdate],
  );

  const handleDocControlChange = useCallback(
    (data: DocumentControlData) => {
      setDocControlData(data);
      onDocControlUpdate?.(data);
    },
    [onDocControlUpdate],
  );

  const handlePhotoUpload = (
    index: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const newPhotos = [...sitePhotos];
        newPhotos[index] = {
          ...newPhotos[index],
          url: reader.result as string,
        };
        setSitePhotos(newPhotos);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTitleChange = (index: number, newTitle: string) => {
    const newPhotos = [...sitePhotos];
    newPhotos[index] = { ...newPhotos[index], title: newTitle };
    setSitePhotos(newPhotos);
  };

  const handleRemovePhoto = (index: number) => {
    const newPhotos = [...sitePhotos];
    newPhotos[index] = { url: "", title: "" };
    setSitePhotos(newPhotos);
  };

  // ── TipTap editor ─────────────────────────────────────────────────────────
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      Color,
      FontFamily,
      FontSize,
      Highlight.configure({ multicolor: true }),
      Subscript,
      Superscript,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      ImageResize.configure({ inline: true }),
      Link.configure({ openOnClick: false }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      SiteImagesExtension,
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class:
          "focus:outline-none w-full bg-transparent text-[#1e293b] text-left",
      },
    },
    onUpdate: ({ editor }) => {
      setHasSiteImagesTag(editor.getHTML().includes("<site_images"));
      onUpdate?.(editor.getHTML());
    },
  });

  // Tiptap reads `content` when the editor is created. If a completed report
  // arrives after the editor mounted, populate the still-empty draft without
  // replacing any text the user has already edited.
  useEffect(() => {
    if (!editor || !initialContent || !editor.isEmpty) return;

    editor.commands.setContent(initialContent, { emitUpdate: false });
    setHasSiteImagesTag(initialContent.includes("<site_images"));
  }, [editor, initialContent]);

  useEffect(() => {
    if (!editor || !initialContent) return;

    const timer = window.setTimeout(() => {
      const container = editorScrollRef.current;
      const firstReportHeading = printableRef.current?.querySelector(
        ".ProseMirror h2",
      );
      if (!container || !firstReportHeading) return;

      const targetTop =
        firstReportHeading.getBoundingClientRect().top -
        container.getBoundingClientRect().top +
        container.scrollTop -
        24;
      container.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
    }, 500);

    return () => window.clearTimeout(timer);
  }, [editor, initialContent]);

  // ── Print handler ─────────────────────────────────────────────────────────
  const handlePrint = useReactToPrint({
    contentRef: printableRef,
    documentTitle: "GeoTech_Report",
    onBeforePrint: () => {
      return new Promise<void>((resolve) => {
        setIsPrintMode(true);
        setTimeout(resolve, 250);
      });
    },
    onAfterPrint: () => {
      setIsPrintMode(false);
    },
  });

  // ── TOC helpers ──────────────────────────────────────────────────────────

  const getOffsetTop = (elem: HTMLElement, container: HTMLElement): number => {
    let offsetTop = 0;
    let current: HTMLElement | null = elem;
    while (current && current !== container) {
      offsetTop += current.offsetTop;
      current = current.offsetParent as HTMLElement | null;
    }
    return offsetTop;
  };

  const refreshToc = useCallback(() => {
    if (!printableRef.current) return;
    const containerElement = printableRef.current;
    const headingElements = Array.from(
      containerElement.querySelectorAll(".ProseMirror h2, .ProseMirror h3"),
    ) as HTMLElement[];

    const PAGE_HEIGHT_PX = 978;
    const COVER_PAGE_OFFSET = 2;
    const contentWrapper = containerElement.querySelector(
      ".ProseMirror",
    ) as HTMLElement | null;

    const items: TocItem[] = headingElements.map((h, i) => {
      if (!h.id) h.id = `heading-${i}`;
      const offsetTop =
        contentWrapper ?
          getOffsetTop(h, contentWrapper)
          : getOffsetTop(h, containerElement);
      const isH2 = h.tagName.toLowerCase() === "h2";
      return {
        id: h.id,
        text: h.textContent ?? "",
        level: isH2 ? 1 : 2,
        page: Math.floor(offsetTop / PAGE_HEIGHT_PX) + COVER_PAGE_OFFSET,
      };
    });

    setTocItems(items);
  }, []);

  const loadAppendixImages = useCallback(async () => {
    if (hasLoadedAppendixRef.current || isLoadingAppendixRef.current) return;
    if (!projectId) return;

    isLoadingAppendixRef.current = true;
    const appendixImages: string[] = [];

    try {
      const apiClient = FetchClient.create();
      const projectResponse = await apiClient.get(
        `/report/project/${projectId}`,
      );
      const projectData = await projectResponse.json();

      const supportingFiles: Array<{ FilePath?: string }> =
        projectData?.project?.SupportingFiles || [];
      const supportingFilePaths = supportingFiles
        .map((file) => file?.FilePath)
        .filter((path): path is string => Boolean(path));

      const filePaths =
        supportingFilePaths.length > 0 ?
          supportingFilePaths
          : [projectData?.project?.ProposalFilePath].filter(
            (path): path is string => Boolean(path),
          );

      const mediaClient = FetchClient.createMediaClient();

      for (const filePath of filePaths) {
        const response = await mediaClient.get(
          `/api/report/${filePath.replace(/^[/]/, "")}`,
        );
        if (!response.ok) continue;

        const pdfData = await response.arrayBuffer();
        if (!pdfData.byteLength) continue;

        const pdfDoc = await pdfjs.getDocument({ data: pdfData }).promise;

        for (let i = 1; i <= pdfDoc.numPages; i++) {
          const page = await pdfDoc.getPage(i);
          const viewport = page.getViewport({ scale: 2 });
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");
          if (context) {
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            await page.render({
              canvasContext: context,
              viewport,
            } as Parameters<typeof page.render>[0]).promise;
            appendixImages.push(canvas.toDataURL("image/jpeg", 0.95));
          }
        }
      }
      hasLoadedAppendixRef.current = true;
    } catch (error) {
      console.error("Failed to fetch project or dynamic PDF:", error);
    } finally {
      isLoadingAppendixRef.current = false;
    }

    if (appendixImages.length > 0) {
      setStaticPdfImages(appendixImages);
    }
  }, [projectId]);

  // Trigger initial generation when editor and content are ready
  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      const timer = setTimeout(() => {
        refreshToc();
        loadAppendixImages();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [editor, loadAppendixImages, refreshToc]);

  // ── Export to PDF ─────────────────────────────────────────────────────────
  const exportToPDF = async () => {
    if (!printableRef.current) return;
    setIsExporting(true);

    try {
      refreshToc();
      setTimeout(() => {
        handlePrint();
        setIsExporting(false);
      }, 500);
    } catch (error) {
      console.error("Error during PDF export:", error);
      toast({
        title: "Error",
        description: "Failed to generate PDF export.",
        variant: "destructive",
      } as any);
      setIsExporting(false);
    }
  };

  // ── Export to Word ────────────────────────────────────────────────────────
  const exportToWord = async () => {
    if (!editor) return;
    setIsExportingWord(true);

    try {
      // Refresh TOC so page numbers are current
      refreshToc();

      await exportToDocx(editor.getHTML(), {
        filename: "GeoTech_Report.docx",
        companyLogo: companyLogo || undefined,

        coverData: {
          title: coverData.title,
          // date: coverData.date,
          // tagline: coverData.tagline,
          coverImageUrl: coverData.coverImageUrl ?? undefined,
          companyName:
            reportSettings?.CompanyName ?? reportSettings?.company_name,
          companyAddress: reportSettings?.Address ?? reportSettings?.address,
          companyPhone: reportSettings?.Phone ?? reportSettings?.phone,
          companyEmail: reportSettings?.Email ?? reportSettings?.email,
        },

        docControlData: {
          projectName: docControlData.projectName,
          documentTitle: docControlData.documentTitle,
          projectNumber: docControlData.projectNumber,
          fileName: docControlData.fileName,
          revisions: docControlData.revisions.map((rev) => ({
            statusCode: rev.statusCode,
            revision: rev.revision,
            author: rev.author,
            reviewerName: rev.reviewerName,
            reviewerSignature: rev.reviewerSignature,
            approverName: rev.approverName,
            approverSignature: rev.approverSignature,
            date: rev.date,
          })),
          companyName:
            reportSettings?.CompanyName ?? reportSettings?.company_name,
          abn: reportSettings?.ABNNumber ?? reportSettings?.abn_number,
          acn: reportSettings?.ACNNumber ?? reportSettings?.acn_number,
          address: reportSettings?.Address ?? reportSettings?.address,
          phone: reportSettings?.Phone ?? reportSettings?.phone,
          fax: reportSettings?.Fax ?? reportSettings?.fax,
          email: reportSettings?.Email ?? reportSettings?.email,
          website: reportSettings?.Website ?? reportSettings?.website,
        },

        projectInfo: {
          clientName: projectInfo.clientName,
          projectAddress: projectInfo.projectAddress,
        },

        tocItems: tocItems.map(({ text, level, page }) => ({
          text,
          level,
          page,
        })),

        appendixImages: staticPdfImages,
        sitePhotos: sitePhotos,
      });

      toast({
        title: "Word Export Complete",
        description: "GeoTech_Report.docx has been downloaded.",
      });
    } catch (error) {
      console.error("Word export failed:", error);
      toast({
        title: "Word Export Failed",
        description: "Could not generate the Word document. Please try again.",
        variant: "destructive",
      } as any);
    } finally {
      setIsExportingWord(false);
    }
  };

  const sitePhotosContextValue = useMemo(
    () => ({
      sitePhotos,
      isPrintMode,
      handlePhotoUpload,
      handleTitleChange,
      handleRemovePhoto,
    }),
    [
      sitePhotos,
      isPrintMode,
      handlePhotoUpload,
      handleTitleChange,
      handleRemovePhoto,
    ],
  );

  if (!editor) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#F3F4F6] rounded-xl border border-slate-200 p-12 min-h-[400px]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-green-600" />
          <p className="text-sm text-muted-foreground animate-pulse font-medium">
            Initializing editor canvas...
          </p>
        </div>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      <style>
        {`
          @media print {
            @page {
              margin: 0.5in;
              size: A4;
            }
            .print-page-counter::after {
              content: counter(page);
            }
            .print\\:m-0 {
              padding: 0 !important;
              margin: 0 !important;
            }
            body, .bg-white {
              background: white;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            h1, h2, h3, p, img, table {
              page-break-inside: avoid;
            }
            .tableWrapper {
              overflow-x: visible !important;
            }
            table {
              max-width: 100% !important;
              table-layout: fixed !important;
            }
            th, td {
              word-wrap: break-word !important;
              overflow-wrap: break-word !important;
            }
          }
        `}
      </style>

      <div className="flex flex-col h-full bg-[#F3F4F6] rounded-xl border border-slate-200 overflow-hidden font-sans">
        {/* ── Top bar ─────────────────────────────────────────────────────── */}
        <div className="flex justify-between items-center px-4 py-2 bg-white/90 backdrop-blur-sm border-b border-slate-200 z-30 flex-shrink-0">
          <div className="text-[12px] font-semibold text-slate-500 tracking-widest uppercase">
            Report Draft
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            {/* ── Export to Word ── */}
            <Button
              onClick={exportToWord}
              disabled={isExportingWord || isExporting}
              className="
                bg-[#1d4ed8] hover:bg-[#1e40af] active:bg-[#1e3a8a]
                text-white shadow-sm border border-transparent rounded
                cursor-pointer h-8 px-4 text-[12px] font-medium
                transition-colors gap-2 flex items-center
                disabled:opacity-50 disabled:cursor-not-allowed
              "
            >
              {isExportingWord ?
                <Loader2 className="h-[14px] w-[14px] animate-spin" />
                : <FileDown className="h-[14px] w-[14px]" />}
              {isExportingWord ? "Exporting..." : "Export to Word"}
            </Button>

            {/* ── Export to PDF ── */}
            <Button
              onClick={exportToPDF}
              disabled={isExporting || isExportingWord}
              className="
                bg-[#0f172a] hover:bg-[#1e293b] active:bg-[#0f172a]
                text-white shadow-sm border border-transparent rounded
                cursor-pointer h-8 px-4 text-[12px] font-medium
                transition-colors gap-2 flex items-center
                disabled:opacity-50 disabled:cursor-not-allowed
              "
            >
              {isExporting ?
                <Loader2 className="h-[14px] w-[14px] animate-spin" />
                : <BookDown className="h-[14px] w-[14px]" />}
              {isExporting ? "Exporting..." : "Export to PDF"}
            </Button>
          </div>
        </div>

        {/* ── Sticky toolbar ─────────────────────────────────────────────── */}
        <div className="flex-shrink-0 bg-[#f8fafc] border-b border-slate-200 px-3 py-1.5 z-20 overflow-visible">
          <EditorToolbar editor={editor} />
        </div>

        {/* ── Scrollable editor canvas ────────────────────────────────────── */}
        <div
          ref={editorScrollRef}
          className="flex-1 overflow-y-auto w-full pt-8 pb-40 px-4 z-10 custom-scrollbar"
        >
          <div
            ref={printableRef}
            className="print:shadow-none print:border-none print:m-0 print:p-0 mx-auto w-full max-w-[794px] print:max-w-none print:w-full bg-[#ffffff] text-[#0f172a] shadow-[0_4px_24px_rgba(0,0,0,0.04),0_1px_3px_rgba(0,0,0,0.02)] rounded-sm border border-[#e2e8f0]"
          >
            {/* ── Repeating print header/footer via table layout ── */}
            <table className="w-full table-fixed border-collapse">
              {/* Header — only visible when printing */}
              <thead className="hidden print:table-header-group">
                <tr>
                  <td className="pb-[40px]">
                    <div className="flex w-full justify-between items-end border-b border-gray-300 pb-2 px-8 text-[10px] text-gray-500 font-medium min-h-[40px]">
                      <span className="pb-1">
                        Client: {projectInfo.clientName || "N/A"}
                      </span>
                      {companyLogo ?
                        <img
                          src={companyLogo}
                          alt="Company Logo"
                          className="max-h-16 w-auto object-contain"
                        />
                        : <span />}
                    </div>
                  </td>
                </tr>
              </thead>

              <tbody>
                <tr>
                  <td className="p-0">
                    {/* ── Cover Page ── */}
                    <div
                      className="w-full"
                      style={{ pageBreakAfter: "always" }}
                    >
                      <ReportCoverPage
                        data={coverData}
                        onChange={handleCoverChange}
                        isPrintMode={isPrintMode}
                      />
                    </div>

                    {/* ── Document Control Page ── */}
                    <div
                      className="w-full"
                      style={{ pageBreakAfter: "always" }}
                    >
                      <DocumentControlPage
                        data={docControlData}
                        onChange={handleDocControlChange}
                        companySettings={reportSettings ?? undefined}
                        isPrintMode={isPrintMode}
                      />
                    </div>

                    {/* ── Body (TOC + Editor content + Appendix) ── */}
                    <div className="px-8 py-4">
                      {/* Table of Contents */}
                      {tocItems.length > 0 && (
                        <div
                          className="mb-4 page-break-inside-avoid text-[#0f172a] print:block w-full"
                          style={{ pageBreakAfter: "always" }}
                        >
                          <h2 className="text-[24px] font-bold mb-6 border-b-2 border-slate-200 pb-2 uppercase tracking-wide text-[#0f172a]">
                            Table of Contents
                          </h2>
                          <div className="flex flex-col gap-2">
                            {tocItems.map((item, idx) => (
                              <div
                                key={idx}
                                className="flex items-end justify-between gap-4 text-[15px]"
                              >
                                <span
                                  className="flex-shrink-0 font-medium whitespace-nowrap cursor-pointer hover:text-blue-600 print:text-black"
                                  style={{
                                    paddingLeft: `${(item.level - 1) * 1.5}rem`,
                                  }}
                                  onClick={() => {
                                    document
                                      .getElementById(item.id)
                                      ?.scrollIntoView({ behavior: "smooth" });
                                  }}
                                >
                                  {item.text}
                                </span>
                                <div className="flex-1 border-b-2 border-dotted border-slate-300 relative -top-[6px] mx-2" />
                                <span className="flex-shrink-0 font-bold bg-white pl-2">
                                  {item.page}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* TipTap editor content */}
                      <SitePhotosContext.Provider
                        value={sitePhotosContextValue}
                      >
                        <div
                          className="
                            [&_h1]:text-[32px] [&_h1]:font-bold [&_h1]:mb-2 [&_h1]:text-[#0f172a] [&_h1]:leading-tight
                            [&_h2]:text-[16px] [&_h2]:font-bold [&_h2]:mt-10 [&_h2]:mb-4 [&_h2]:text-[#0284c7] [&_h2]:uppercase [&_h2]:tracking-wide
                            [&_h3]:text-[15px] [&_h3]:font-semibold [&_h3]:mt-6 [&_h3]:mb-3 [&_h3]:text-[#1e293b]
                            [&_p]:mb-5 [&_p]:leading-[1.7] [&_p]:text-[15px] [&_p]:text-[#475569] [&_p]:text-justify
                            [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-5 [&_ul]:text-[#475569] [&_ul]:text-[15px] [&_ul]:leading-[1.7]
                            [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-5 [&_ol]:text-[#475569] [&_ol]:text-[15px] [&_ol]:leading-[1.7]
                            [&_li]:pl-1 [&_li]:mb-1
                            [&_blockquote]:border-l-4 [&_blockquote]:border-[#cbd5e1] [&_blockquote]:pl-4 [&_blockquote]:py-1 [&_blockquote]:italic [&_blockquote]:text-[#64748b] [&_blockquote]:mb-6
                            [&_hr]:my-8 [&_hr]:border-t-[3px] [&_hr]:border-[#1e293b]
                            [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded [&_img]:shadow-sm [&_img]:my-6
                            [&_a]:text-[#2563eb] [&_a]:underline
                            [&_.tableWrapper]:overflow-x-auto [&_.tableWrapper]:max-w-full [&_.tableWrapper]:w-full [&_.tableWrapper]:my-8
                            [&_table]:w-full [&_table]:border-collapse [&_table]:text-[14px]
                            [&_th]:border-b-2 [&_th]:border-[#f1f5f9] [&_th]:bg-[#f8fafc] [&_th]:p-4 [&_th]:text-left [&_th]:font-semibold [&_th]:text-[#94a3b8] [&_th]:uppercase [&_th]:tracking-wider [&_th]:text-[12px] [&_th]:break-words [&_th]:min-w-[100px]
                            [&_td]:border-b [&_td]:border-[#f1f5f9] [&_td]:p-4 [&_td]:text-[#334155] [&_td]:break-words [&_td]:min-w-[100px]
                            [&_tr:hover]:bg-[#f8fafc]
                            [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_pre]:bg-slate-100 [&_pre]:p-4 [&_pre]:rounded [&_pre]:my-4 [&_pre]:text-[14px]
                            ProseMirror relative break-words
                          "
                        >
                          <EditorContent editor={editor} />
                        </div>

                        {/* ── Fallback Site Photos Section ── */}
                        {!hasSiteImagesTag && (
                          <SitePhotosSection {...sitePhotosContextValue} />
                        )}
                      </SitePhotosContext.Provider>
                    </div>
                    {/* ── end body ── */}
                  </td>
                </tr>
              </tbody>

              {/* Footer — only visible when printing */}
              <tfoot className="hidden print:table-footer-group">
                <tr>
                  <td className="pt-[40px]">
                    <div className="flex w-full justify-between items-start border-t border-gray-300 pt-2 px-8 text-[10px] text-gray-500 font-medium bg-white">
                      <span>GeoTech Report</span>
                      <span>
                        <span className="mr-2">Confidential</span>
                        <span className="print-page-counter">Page </span>
                      </span>
                    </div>
                  </td>
                </tr>
              </tfoot>
            </table>

            {/* Appendix — static PDF pages merged at the end, outside main table so no headers/footers appear */}
            {staticPdfImages.length > 0 && (
              <div
                className="w-full flex flex-col gap-0 items-center print:block px-8 pb-4"
                style={{ pageBreakBefore: "always" }}
              >
                <h1 className="text-[32px] font-bold mb-8 text-[#0f172a] w-full leading-tight text-left">
                  Appendix
                </h1>
                {staticPdfImages.map((src, index) => (
                  <img
                    key={index}
                    src={src}
                    alt={`Appendix page ${index + 1}`}
                    style={
                      index > 0 ?
                        {
                          pageBreakBefore: "always",
                          breakBefore: "page",
                        }
                        : {}
                    }
                    className="w-full h-auto object-contain print:m-0"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
        {/* ── end canvas ── */}
      </div>
    </>
  );
}
