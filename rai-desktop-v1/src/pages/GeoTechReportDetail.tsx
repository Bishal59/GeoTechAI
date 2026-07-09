import { useEffect, useState, useRef } from "react";
import { useParams } from "react-router-dom";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import FetchClient from "@/api/utils/FetchClient";
import { GeoTechEditor } from "@/components/GeoTech/Editor/GeoTechEditor";
import { useToast } from "@/hooks/use-toast";

interface ProjectInfo {
  ClientName?: string;
  ProjectAddress?: string;
}

export default function GeoTechReportDetail() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reportHtml, setReportHtml] = useState<string>("");
  const [projectInfo, setProjectInfo] = useState<ProjectInfo | null>(null);

  const fetchReportData = async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const apiClient = FetchClient.create();

      // 1. Fetch Project Details for the header
      try {
        const projectRes = await apiClient.get(`/report/project/${id}`);
        if (projectRes.ok) {
          const projectData = await projectRes.json();
          if (projectData?.project) {
            setProjectInfo({
              ClientName: projectData.project.ClientName,
              ProjectAddress: projectData.project.ProjectAddress,
            });
          }
        }
      } catch (err) {
        console.error("Failed to fetch project details:", err);
      }

      // 2. Fetch the report content
      const reportRes = await apiClient.get(`/report/project/${id}/report`);
      if (!reportRes.ok) {
        throw new Error(`Failed to load report (status: ${reportRes.status})`);
      }

      const reportData = await reportRes.json();

      if (reportData.report) {
        const report = reportData.report;
        let formattedHtml = "";

        if (report.Sections && Array.isArray(report.Sections)) {
          // Sort and format the sections identical to GeoTechReport.tsx
          const sortedSections = [...report.Sections].sort(
            (a, b) => (a.Order ?? 0) - (b.Order ?? 0),
          );

          sortedSections.forEach((sec: any) => {
            formattedHtml += `<h2>${sec.Order || ""}.0 ${sec.Title}</h2>\n`;
            if (sec.ContentHTML) {
              formattedHtml += `${sec.ContentHTML}\n`;
            }

            if (sec.SubSections && Array.isArray(sec.SubSections)) {
              const sortedSubsections = [...sec.SubSections].sort(
                (a, b) => (a.Order ?? 0) - (b.Order ?? 0),
              );

              sortedSubsections.forEach((sub: any) => {
                formattedHtml += `<h3>${sec.Order || ""}.${sub.Order || ""} ${sub.Title}</h3>\n`;
                if (sub.ContentHTML) {
                  formattedHtml += `${sub.ContentHTML}\n`;
                }
              });
            }
          });
        }
        setReportHtml(formattedHtml);
      } else {
        // Fallback or empty report
        setReportHtml(
          "<p className='text-muted-foreground'>No report sections found. Please generate the report sections first.</p>",
        );
      }
    } catch (err: any) {
      console.error("Failed to fetch report:", err);
      setError(
        err?.message ||
          "An unexpected error occurred while fetching the report.",
      );
      toast({
        type: "error",
        title: "Error loading report",
        description:
          err?.message || "Please make sure the report has been generated.",
      });
    } finally {
      setLoading(false);
    }
  };

  const hasFetchedRef = useRef<string | null>(null);

  useEffect(() => {
    if (id && hasFetchedRef.current !== id) {
      hasFetchedRef.current = id;
      fetchReportData();
    }
  }, [id]);

  if (loading) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-background p-6">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-green-600" />
          <p className="text-sm text-muted-foreground animate-pulse">
            Loading report contents...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-background p-6 text-center">
        <div className="max-w-md rounded-xl border border-border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground mb-2">
            Failed to Load Report
          </h2>
          <p className="text-sm text-muted-foreground mb-6">{error}</p>
          <div className="flex justify-center gap-3">
            {/* <Button
              variant="outline"
              onClick={() => navigate("/geotech-projects")}
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Projects
            </Button> */}
            <Button
              variant="default"
              onClick={fetchReportData}
              className="flex items-center gap-2 bg-green-700 hover:bg-green-800 text-white"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden bg-background">
      {/* Detail Page Top Header */}
      <div className="flex items-center justify-between border-b bg-background px-6 py-4">
        <div className="flex items-center gap-4 min-w-0">
          {/* <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:bg-muted hover:text-foreground shrink-0"
            onClick={() => navigate("/geotech-projects")}
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="sr-only">Back to Projects</span>
          </Button> */}

          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold leading-tight text-foreground">
              {projectInfo?.ProjectAddress || "Geotechnical Report"}
            </h1>
            <p className="truncate text-xs text-muted-foreground mt-0.5">
              Client: {projectInfo?.ClientName || "N/A"} • Project ID: #PRJ-
              {String(id).padStart(3, "0")}
            </p>
          </div>
        </div>
        {/* 
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/geotech-projects")}
            className="text-xs hover:bg-muted"
          >
            Back to List
          </Button>
        </div> */}
      </div>

      {/* Editor Content Area */}
      <div className="flex-1 overflow-auto bg-muted/20 p-6 flex justify-center">
        <div className="w-full  h-full">
          <GeoTechEditor initialContent={reportHtml} projectId={id} />
        </div>
      </div>
    </div>
  );
}
