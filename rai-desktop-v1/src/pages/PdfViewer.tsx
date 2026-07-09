"use client";
import { useEffect, useRef, useState } from "react";
import PdfAnnotator from "@/components/PdfAnnotator";
import { useStoreState } from "@/store/hooks";
import SideBarAnnotation from "@/components/PdfAnnotator/PDFSideBar";
import { fileAPI } from "@/api/endpoints/authApi";
import FetchClient from "@/api/utils/FetchClient";
import { pickPdfPath, readPdfFile } from "@/utils/pdfIO";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileQuestion,
} from "lucide-react";
import { useParams } from "react-router-dom";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";

import { usePagesState } from "@/components/PdfAnnotator/hooks/usePagesState";
import { ensureLayer } from "@/components/PdfAnnotator";
import type { Annot, CropRect } from "@/types/types";
import { cropPdfForAnalysis } from "@/utils/pdfExport";

import { ImperativePanelHandle } from "react-resizable-panels";
import { cn } from "@/lib/utils";
import { useBackendWs } from "@/hooks/useBackendWs";

export default function PdfViewer() {
  const path = useStoreState((state) => state.path);
  const fileDetails = useStoreState((state) => state.fileDetails);
  const [pageData, setPageData] = useState<any>(null);
  const { postFile, getFile } = fileAPI;
  const lastUploadedPath = useRef<string | null>(null);
  const [loading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileData, setFileData] = useState<Uint8Array | null>(null);
  const { id: pathID } = useParams();
  const [currentPage, setCurrentPage] = useState(1);
  const [canAnalyze, setCanAnalyze] = useState(false); // New state for manual analyze button
  const [cropRect, setCropRect] = useState<CropRect | null>(null);

  const [selectedAnnotId, setSelectedAnnotId] = useState<string | null>(null);
  const navigate = useNavigate();

  const sidebarRef = useRef<ImperativePanelHandle>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [searchParams] = useSearchParams();
  const queryPath = searchParams.get("path");

  // Lifted State
  const pagesState = usePagesState();
  const { getPage, setPage } = pagesState;
  const { annots, layers } = getPage(currentPage);

  // Calculate derived state for Sidebar
  const normalizedLayers = layers.map(ensureLayer);
  const counts: Record<string, number> = {};
  annots.forEach((annot: Annot) => {
    const layerId = annot.layerId || "default";
    counts[layerId] = (counts[layerId] || 0) + 1;
  });

  const handleLayerToggle = (id: string) => {
    setPage(currentPage, {
      layers: layers.map((x: any) =>
        typeof x === "object" && x !== null && "id" in x ?
          x.id === id ?
            { ...x, visible: !x.visible }
          : x
        : x,
      ),
    });
  };
  useBackendWs((newPages) => {
    setPageData(newPages);
    setIsLoading(false);
  });
  const sendFile = async (filePath: string) => {
    try {
      let data = await readPdfFile(filePath, pathID);

      // Crop the PDF if cropRect is set
      if (cropRect) {
        data = await cropPdfForAnalysis(data, cropRect);
      }

      setFileData(data);
      const fileName = filePath.split(/[\\/]/).pop() || "file.pdf";

      // Cast to ArrayBuffer to satisfy TypeScript
      const blob = new Blob([data.buffer as ArrayBuffer], {
        type: "application/pdf",
      });
      const formData = new FormData();
      formData.append("file", blob, fileName);
      formData.append("name", fileDetails.name);
      formData.append("path", filePath);
      formData.append("system", fileDetails.system);
      formData.append("asset", fileDetails.asset);
      formData.append("projectID", fileDetails.id);
      setIsLoading(true);
      await postFile(formData);
      setCanAnalyze(false); // Hide button after starting analysis
    } catch (error) {
      console.error("Error uploading file:", error);
      throw error;
    }
  };
  const readFile = async (filePath: string, id: string) => {
    try {
      setError(null);
      setIsLoading(true);
      let data: Uint8Array | null = null;
      let result: any = null;
      try {
        const response = await getFile(id);
        result = response;
        if (result?.path) {
          try {
            const mediaClient = FetchClient.createMediaClient();
            const blob = await mediaClient.getBlob(result.path);
            const buffer = await blob.arrayBuffer();
            data = new Uint8Array(buffer);
          } catch (mediaErr) {
            console.error("Failed to fetch media file:", mediaErr);
          }
        }
      } catch (err: any) {
        console.error(
          "getFile failed, attempting to read local file and upload",
          err,
        );
        try {
          data = await readPdfFile(filePath, id);
        } catch (readErr) {
          console.error("readPdfFile failed:", readErr);
        }
        if (data) {
          try {
            const fileName = filePath.split(/[\\/\\]/).pop() || "file.pdf";
            const blob = new Blob([data.buffer as ArrayBuffer], {
              type: "application/pdf",
            });
            const formData = new FormData();
            formData.append("file", blob, fileName);
            formData.append("name", fileDetails.name);
            formData.append("path", filePath);
            formData.append("system", fileDetails.system);
            formData.append("asset", fileDetails.asset);
            formData.append("projectID", fileDetails.id);
            await postFile(formData);
            const response2 = await getFile(id);
            result = response2;
          } catch (uploadErr) {
            console.error("Failed to upload file to server:", uploadErr);
            throw uploadErr;
          }
        }
      }
      if (!data) throw new Error("No PDF data available");
      setFileData(data);
      if (!result) throw new Error("No file metadata available");

      const output = JSON.parse(result.output);
      const pages = (output.pages || []).map((p: any) => {
        const { findings, ...items } = p;
        const findingsMap = JSON.parse(findings[0]);
        return { ...items, findings: findingsMap.findings };
      });
      const newPages = { pages: pages };
      setPageData(newPages);
      setIsLoading(false);
    } catch (e) {
      console.error(e);
      setIsLoading(false);
    }
  };

  const loadPdfOnly = async (filePath: string) => {
    try {
      setError(null);
      const data = await readPdfFile(filePath, pathID);
      setFileData(data);
      setCanAnalyze(true);
    } catch (e) {
      console.error("Error loading PDF:", e);
    }
  };

  useEffect(() => {
    if (pathID) {
      if (queryPath) {
        readFile(queryPath!, pathID);
      } else {
        readFile(path, pathID);
      }
      return;
    }

    // Prioritize queryPath for new windows, fallback to store path
    const targetPath = queryPath || path;

    if (targetPath && targetPath !== lastUploadedPath.current) {
      setFileData(null);
      lastUploadedPath.current = targetPath;
      // Instead of sending immediately, just load it
      loadPdfOnly(targetPath);
    }
  }, [path, queryPath, pathID]);

  const handleManualAnalyze = () => {
    const targetPath = queryPath || path;
    if (targetPath) {
      sendFile(targetPath);
    }
  };

  const handleFindingClick = (findingId: string) => {
    setSelectedAnnotId(findingId);
  };

  const handleReject = (id: string) => {
    // 1. Remove from pageData (Sidebar list)
    if (pageData?.pages) {
      const updatedPages = pageData.pages.map((p: any) => {
        const pageNum = p.page_number ?? p.page;
        if (Number(pageNum) + 1 === currentPage) {
          return {
            ...p,
            findings: p.findings.filter((f: any) => f.id !== id),
          };
        }
        return p;
      });
      setPageData({ ...pageData, pages: updatedPages });
    }

    // 2. Remove from Annotation Canvas
    const { updateAnnots } = pagesState;
    updateAnnots(currentPage, (prev) => prev.filter((a) => a.id !== id));

    // 3. Clear selection if needed
    if (selectedAnnotId === id) {
      setSelectedAnnotId(null);
    }
  };

  const handleAccept = (id: string) => {
    if (pageData?.pages) {
      const updatedPages = pageData.pages.map((p: any) => {
        const pageNum = p.page_number ?? p.page;
        if (Number(pageNum) + 1 === currentPage) {
          return {
            ...p,
            findings: p.findings.map((f: any) =>
              f.id === id ? { ...f, accepted: true } : f,
            ),
          };
        }
        return p;
      });
      setPageData({ ...pageData, pages: updatedPages });
    }
  };

  const toggleSidebar = () => {
    const sidebar = sidebarRef.current;
    if (sidebar) {
      if (isSidebarOpen) {
        sidebar.collapse();
        setIsSidebarOpen(false);
      } else {
        sidebar.expand();
        setIsSidebarOpen(true);
      }
    }
  };

  return (
    <div className="relative h-screen">
      <ResizablePanelGroup
        direction="horizontal"
        className="grid h-screen grid-cols-12"
      >
        <ResizablePanel defaultSize={67} minSize={30}>
          <main className="col-span-8 flex h-screen items-center justify-center overflow-hidden bg-gray-300 p-6">
            {queryPath || path ?
              error ?
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <div className="rounded-full bg-red-100 p-6 dark:bg-red-900/20">
                    <FileQuestion className="h-12 w-12 text-red-600 dark:text-red-400" />
                  </div>
                  <div className="max-w-md space-y-2">
                    <h3 className="text-xl font-semibold text-red-600 dark:text-red-400">
                      Unable to Load PDF
                    </h3>
                    <p className="text-muted-foreground">{error}</p>
                    <p className="text-sm text-gray-500">
                      If this file is local, the browser may have lost access to
                      it. Please select the file again to continue.
                    </p>
                  </div>
                  <div className="flex gap-4">
                    <Button variant="outline" onClick={() => navigate(-1)}>
                      Go Back
                    </Button>
                    <Button
                      onClick={async () => {
                        try {
                          const newPath = await pickPdfPath(pathID);
                          if (newPath) {
                            // Update logic to try reloading with new path
                            if (pathID) {
                              readFile(newPath, pathID);
                            } else {
                              loadPdfOnly(newPath);
                            }
                          }
                        } catch (e) {
                          console.error("Failed to pick pdf", e);
                        }
                      }}
                    >
                      Relink PDF File
                    </Button>
                  </div>
                </div>
              : fileData ?
                <div className="flex w-full max-w-5xl justify-center">
                  <PdfAnnotator
                    filePath={queryPath || path}
                    fileData={fileData}
                    id={pathID}
                    scale={1.0}
                    minZoom={0.5}
                    maxZoom={5.0}
                    reviewData={pageData}
                    onPageChange={setCurrentPage}
                    selectedAnnotId={selectedAnnotId}
                    onAnnotationSelect={setSelectedAnnotId}
                    externalPagesState={pagesState}
                    onCropRectChange={setCropRect}
                  />
                </div>
              : <div className="flex h-full w-full items-center justify-center">
                  <div className="absolute top-4 left-4 p-4">
                    <Button
                      onClick={() => navigate(-1)}
                      variant="default"
                      className="flex items-center gap-2 rounded-full bg-black text-white shadow-md hover:bg-gray-800"
                    >
                      <ArrowLeft className="h-5 w-5 text-white" />
                    </Button>
                  </div>
                  <div className="flex flex-col items-center gap-4">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-600 border-t-white" />
                    <p className="font-medium text-gray-400">Loading PDF...</p>
                  </div>
                </div>

            : <div className="relative flex h-full w-full flex-col">
                <div className="absolute top-0 left-0 p-4">
                  <Button
                    onClick={() => navigate(-1)}
                    variant="default"
                    className="flex items-center gap-2 rounded-full bg-black text-white shadow-md hover:bg-gray-800"
                  >
                    <ArrowLeft className="h-5 w-5 text-white" />
                  </Button>
                </div>

                {/* Centered text */}
                <div className="flex h-full w-full items-center justify-center px-4 text-center text-muted-foreground">
                  <p>
                    Click <strong className="mx-1">"Open Pdf"</strong> in the
                    sidebar to load a PDF.
                  </p>
                </div>
              </div>
            }
          </main>
        </ResizablePanel>

        <ResizableHandle withHandle onDragging={setIsDragging}>
          <Button
            variant="secondary"
            size="icon"
            onClick={toggleSidebar}
            className={cn(
              "absolute top-1/21 -translate-y-1/2 z-10 h-8 w-10 rounded-lg rounded-l-full shadow-lg bg-black hover:bg-gray-800 text-white  cursor-pointer transition-all duration-300",
              isSidebarOpen ? "-left-8" : "-right-2",
            )}
          >
            {isSidebarOpen ?
              <ChevronRight className="h-5 w-5 text-white" />
            : <ChevronLeft className="h-5 w-5 text-white" />}
          </Button>
        </ResizableHandle>

        <ResizablePanel
          ref={sidebarRef}
          defaultSize={33}
          minSize={5}
          maxSize={50}
          collapsible={true}
          collapsedSize={1}
          onCollapse={() => setIsSidebarOpen(false)}
          onExpand={() => setIsSidebarOpen(true)}
          className={cn(
            !isDragging && "transition-all duration-300 ease-in-out",
            "relative",
          )}
        >
          {isSidebarOpen ?
            <aside className="col-span-4 flex h-screen flex-col gap-3 overflow-auto border-l border-gray-700 bg-neutral-900 p-4">
              <SideBarAnnotation
                pageData={pageData}
                currentPage={currentPage}
                loading={loading}
                onFindingClick={handleFindingClick}
                selectedAnnotId={selectedAnnotId}
                layers={normalizedLayers}
                counts={counts}
                onLayerToggle={handleLayerToggle}
                onReject={handleReject}
                onAccept={handleAccept}
                showAnalyzeButton={canAnalyze}
                onAnalyze={handleManualAnalyze}
              />
            </aside>
          : <div className="h-screen bg-neutral-900 border-l border-gray-700" />
          }
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
