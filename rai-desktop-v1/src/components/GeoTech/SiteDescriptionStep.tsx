import { useEffect } from "react";
import { FileText } from "lucide-react";
import { GeoTechPayload } from "@/pages/GeoTechReport";
import FetchClient from "@/api/utils/FetchClient";

export default function SiteDescriptionStep({
  data,
  updateData,
  projectId,
  errors = {},
}: {
  data: GeoTechPayload;
  updateData: (data: Partial<GeoTechPayload>) => void;
  projectId?: string | null;
  errors?: Record<string, string>;
}) {
  useEffect(() => {
    if (projectId) {
      const fetchProjectData = async () => {
        try {
          const apiClient = FetchClient.create();
          const response = await apiClient.get(`/report/project/${projectId}`);
          const projectData = await response.json();

          if (projectData && projectData.project) {
            const proj = projectData.project;
            updateData({
              site_description: proj.SiteDescription || data.site_description,
            });
          }
        } catch (error) {
          console.error("Failed to fetch project data:", error);
        }
      };

      fetchProjectData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-foreground font-semibold text-sm">STEP 04</p>
        <h1 className="text-3xl font-bold mt-2">Site Description</h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          Provide a detailed description of the site conditions, topography, and
          any existing structures or features relevant to the geotechnical assessment.
        </p>
      </div>

      <div className="bg-background border border-gray-700 rounded-xl p-6 shadow-sm flex flex-col gap-6">
        <div className="flex items-start gap-3">
          <div className="bg-blue-500/10 p-2 rounded-lg">
            <FileText className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground leading-none mb-1">
              Site Description Details
            </h2>
            <p className="text-sm text-muted-foreground">
              Comprehensive description of the physical site
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            SITE DESCRIPTION <span className="text-red-500" title="Required">*</span>
          </label>
          <textarea
            className={`w-full min-h-[300px] p-4 rounded-lg bg-muted/20 border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y ${
              errors.site_description ? "border-red-500" : "border-gray-700"
            }`}
            placeholder="Describe the site topography, drainage patterns, vegetation, and any visible evidence of past fill or slope instability..."
            value={data.site_description}
            onChange={(e) => updateData({ site_description: e.target.value })}
          />
          {errors.site_description && (
            <p className="text-red-500 text-xs">{errors.site_description}</p>
          )}
        </div>
      </div>
    </div>
  );
}
