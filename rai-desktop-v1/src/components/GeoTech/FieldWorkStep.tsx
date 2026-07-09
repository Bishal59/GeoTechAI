import { useEffect, useState, useRef } from "react";
import {
  Mountain,
  FileText,
  CloudUpload,
  TriangleAlert,
  Calendar,
  Info,
  MapPin,
} from "lucide-react";
import BoreholeMapSelector from "./Shared/BoreholeMapSelector";

import { GeoTechPayload } from "@/pages/GeoTechReport";
import FetchClient from "@/api/utils/FetchClient";

export default function FieldWorkStep({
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
  const [hasCustomTemplate, setHasCustomTemplate] = useState<boolean>(true);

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
              observation_narrative:
                proj.ObservationNarrative || data.observation_narrative,
              compliance_status:
                proj.ComplianceStatus !== undefined ?
                  proj.ComplianceStatus
                : data.compliance_status,
              deviation_reason: proj.DeviationReason || data.deviation_reason,
              site_inspection_date: (
                proj.SiteInspectionDate ||
                data.site_inspection_date ||
                ""
              ).slice(0, 10),
              site_image_info: proj.SiteImageInfo || data.site_image_info,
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

  const templateInputRef = useRef<HTMLInputElement>(null);

  const handleTemplateDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.add("bg-muted/30");
  };

  const handleTemplateDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove("bg-muted/30");
  };

  const handleTemplateDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove("bg-muted/30");
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      updateData({ template_file: e.dataTransfer.files[0] });
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-foreground font-semibold text-sm">STEP 03</p>
        <h1 className="text-3xl font-bold mt-2">Field Work & Observations</h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          Document your site observations and establish the structural framework
          for your generated report. AI will cross-reference field data with
          your chosen template.
        </p>
      </div>

      {/* Borehole Location Selector - MOVED TO TOP */}
      <div className="bg-background border border-gray-700 rounded-xl p-6 shadow-sm flex flex-col gap-6">
        <div className="flex items-start gap-3">
          <div className="bg-blue-500/10 p-2 rounded-lg">
            <MapPin className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground leading-none mb-1">
              Borehole Location Selector
            </h2>
            <p className="text-sm text-muted-foreground">
              Click on the map to add borehole locations, click a marker to remove it, and capture the final layout.
            </p>
          </div>
        </div>

        <BoreholeMapSelector
          centerLatitude={data.latitude ? parseFloat(data.latitude) : undefined}
          centerLongitude={data.longitude ? parseFloat(data.longitude) : undefined}
          selectedLocations={data.borehole_locations || []}
          onChange={(locations) => updateData({ borehole_locations: locations })}
          siteImage={data.site_image}
          onSiteImageChange={(image) => updateData({ site_image: image })}
          errors={errors}
        />
      </div>

      {/* Row 1: Context & Timing & Report Template */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Site Image Info & Date Picker */}
        <div className="bg-background border border-gray-700 rounded-xl p-6 shadow-sm flex flex-col gap-6">
          <div className="flex items-start gap-3">
            <div className="bg-blue-500/10 p-2 rounded-lg">
              <Info className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground leading-none mb-1">
                Context & Timing
              </h2>
              <p className="text-sm text-muted-foreground">
                Details for the investigation
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-5 flex-1 justify-center">
            <div className="space-y-3">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                SITE IMAGE INFORMATION <span className="text-red-500">*</span>
              </label>
              <textarea
                className={`w-full min-h-[120px] p-4 rounded-lg bg-muted/20 border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y ${errors.site_image_info ? "border-red-500" : "border-gray-700"}`}
                placeholder="Briefly describe what the site image represents..."
                value={data.site_image_info}
                onChange={(e) =>
                  updateData({ site_image_info: e.target.value })
                }
              />
              {errors.site_image_info && (
                <p className="text-red-500 text-xs">{errors.site_image_info}</p>
              )}
            </div>

            <div className="space-y-3">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                SITE INSPECTION DATE <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <input
                  type="date"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-lg bg-muted/20 border text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 ${errors.site_inspection_date ? "border-red-500" : "border-gray-700"}`}
                  value={data.site_inspection_date}
                  onChange={(e) =>
                    updateData({ site_inspection_date: e.target.value })
                  }
                />
              </div>
              {errors.site_inspection_date && (
                <p className="text-red-500 text-xs">
                  {errors.site_inspection_date}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Template Upload */}
        <div className="bg-background border border-gray-700 rounded-xl p-6 shadow-sm flex flex-col gap-6">
          <div className="flex items-start gap-3">
            <div className="bg-blue-500/10 p-2 rounded-lg">
              <FileText className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground leading-none mb-1">
                Report Template
              </h2>
              <p className="text-sm text-muted-foreground">
                Final report structure
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm font-medium">Custom report template?</p>
            <div className="flex items-center bg-muted/50 p-1 rounded-md shrink-0">
              <button
                onClick={() => setHasCustomTemplate(true)}
                className={`px-6 py-1.5 text-xs font-medium rounded-sm transition-colors ${
                  hasCustomTemplate === true ?
                    "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Yes
              </button>
              <button
                onClick={() => setHasCustomTemplate(false)}
                className={`px-6 py-1.5 text-xs font-medium rounded-sm transition-colors ${
                  hasCustomTemplate === false ?
                    "bg-background shadow-sm text-foreground"
                  : "text-muted-foreground hover:text-foreground"
                }`}
              >
                No
              </button>
            </div>
          </div>

          {hasCustomTemplate && (
            <div
              className="border-2 border-dashed border-gray-700 bg-muted/10 hover:bg-muted/20 transition-colors rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer group flex-1 min-h-[220px]"
              onDragOver={handleTemplateDragOver}
              onDragLeave={handleTemplateDragLeave}
              onDrop={handleTemplateDrop}
              onClick={() => templateInputRef.current?.click()}
            >
              <input
                type="file"
                className="hidden"
                ref={templateInputRef}
                accept=".pdf,.doc,.docx"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    updateData({ template_file: e.target.files[0] });
                  }
                }}
              />
              {!data.template_file ?
                <>
                  <div className="bg-background border border-gray-700 rounded-xl p-3 mb-4 shadow-sm group-hover:shadow-md transition-shadow">
                    <CloudUpload className="w-6 h-6 text-foreground" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground mb-1">
                    Upload Template
                  </h3>
                  <p className="text-xs text-muted-foreground">PDF or DOCX</p>
                </>
              : <>
                  <div className="bg-background border border-gray-700 rounded-xl p-3 mb-4 shadow-sm group-hover:shadow-md transition-shadow">
                    <FileText className="w-6 h-6 text-blue-500" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground mb-1 truncate max-w-[200px]">
                    {data.template_file instanceof File ?
                      data.template_file.name
                    : "Custom Template"}
                  </h3>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      updateData({ template_file: null });
                      if (templateInputRef.current)
                        templateInputRef.current.value = "";
                    }}
                    className="mt-4 text-xs text-red-500 hover:text-red-600 font-medium"
                  >
                    Remove File
                  </button>
                </>
              }
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Fieldwork Observation */}
      <div className="bg-background border border-gray-700 rounded-xl p-6 shadow-sm flex flex-col gap-6">
        <div className="flex items-start gap-3">
          <div className="bg-blue-500/10 p-2 rounded-lg">
            <Mountain className="w-5 h-5 text-blue-500" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground leading-none mb-1">
              Fieldwork Observation
            </h2>
            <p className="text-sm text-muted-foreground">
              In-depth field recordings
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column: Textarea */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              FIELDWORK OBSERVATION <span className="text-red-500">*</span>
            </label>
            <textarea
              className={`w-full min-h-[200px] p-4 rounded-lg bg-muted/20 border text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y ${errors.observation_narrative ? "border-red-500" : "border-gray-700"}`}
              placeholder="Describe soil/rock strata variations, groundwater levels/seepage, drilling resistance, sample recovery, and any notable surface features or anomalies..."
              value={data.observation_narrative}
              onChange={(e) =>
                updateData({ observation_narrative: e.target.value })
              }
            />
            {errors.observation_narrative && (
              <p className="text-red-500 text-xs">
                {errors.observation_narrative}
              </p>
            )}
          </div>

          {/* Right Column: Compliance & Deviation */}
          <div className="flex flex-col gap-5 justify-start">
            <div className="bg-blue-500/5 border border-blue-500/10 rounded-lg p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground mb-1">
                    Compliance Check
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Does field work match the proposed development?
                  </p>
                </div>
                <div className="flex items-center bg-muted/50 p-1 rounded-md">
                  <button
                    onClick={() => updateData({ compliance_status: true })}
                    className={`px-4 py-1.5 text-xs font-medium rounded-sm transition-colors ${
                      data.compliance_status === true ?
                        "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Yes
                  </button>
                  <button
                    onClick={() => updateData({ compliance_status: false })}
                    className={`px-4 py-1.5 text-xs font-medium rounded-sm transition-colors ${
                      data.compliance_status === false ?
                        "bg-background shadow-sm text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    No
                  </button>
                </div>
              </div>
            </div>

            {data.compliance_status === false && (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                <div className="bg-amber-500/10 border-l-4 border-amber-500 p-4 rounded-r-lg flex gap-3">
                  <TriangleAlert className="w-5 h-5 text-amber-500 shrink-0" />
                  <div>
                    <h4 className="text-sm font-semibold text-amber-600 dark:text-amber-500 mb-0.5">
                      Deviation detected.
                    </h4>
                    <p className="text-xs text-amber-600/80 dark:text-amber-500/80">
                      Please provide justification below.
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    REASON FOR DEVIATION
                  </label>
                  <textarea
                    className="w-full min-h-[100px] p-4 rounded-lg bg-muted/20 border border-gray-700 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
                    placeholder="e.g., Unforeseen high-plasticity clay layer encountered..."
                    value={data.deviation_reason}
                    onChange={(e) =>
                      updateData({ deviation_reason: e.target.value })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
