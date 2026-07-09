import { Building2, BarChart3, Info } from "lucide-react";

import { useEffect } from "react";
import FetchClient from "@/api/utils/FetchClient";
import { GeoTechPayload } from "@/pages/GeoTechReport";

export default function ProposedDevelopmentStep({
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
          console.log("Fetched Project Data:", projectData);

          if (projectData && projectData.project) {
            const proj = projectData.project;
            updateData({
              proposed_development:
                proj.ProposedDevelopment || data.proposed_development,
              methodology: proj.Methodology || data.methodology,
              site_description: proj.SiteDescription || data.site_description,
            });
            console.log(proj.NumberOfBoreholes, "saads");
          }
        } catch (error) {
          console.error("Failed to fetch project data:", error);
        }
      };

      fetchProjectData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  // Handle initial height for textareas
  useEffect(() => {
    const adjustTextareas = () => {
      const textareas = document.querySelectorAll("textarea");
      textareas.forEach((ta) => {
        if (ta instanceof HTMLTextAreaElement) {
          ta.style.height = "auto";
          ta.style.height = `${Math.min(ta.scrollHeight, 400)}px`;
        }
      });
    };
    adjustTextareas();
  }, [data.proposed_development, data.methodology]);
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-foreground font-semibold text-sm">STEP 02</p>
        <h1 className="text-3xl font-bold mt-2">
          Proposed Development & Scope
        </h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          Define the structural intent and technical parameters of the
          geotechnical investigation to ensure data precision during modeling.
        </p>
      </div>

      {/* Section 1: Proposed Development */}
      <div className="relative border-l-4 border-l-blue-500 bg-muted/20 border-y border-r border-gray-700 rounded-r-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Building2 className="h-5 w-5 text-blue-500" />
          <h2 className="text-lg font-semibold text-foreground">
            Proposed Development
          </h2>
        </div>

        <div className="space-y-4">
          <label className="block text-sm font-medium mb-2">
            What is to be built or developed on this land?{" "}
            <span className="text-red-500" title="Required">
              *
            </span>
          </label>
          <textarea
            className={`w-full p-3 rounded-md border bg-background text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-y ${errors.proposed_development ? "border-red-500" : "border-gray-700"}`}
            style={{
              minHeight: "150px",
              maxHeight: "400px",
              overflowY: "auto",
            }}
            placeholder="Describe the physical infrastructure..."
            value={data.proposed_development}
            onChange={(e) => {
              updateData({ proposed_development: e.target.value });
              e.target.style.height = "auto";
              e.target.style.height = `${e.target.scrollHeight}px`;
            }}
            onFocus={(e) => {
              e.target.style.height = "auto";
              e.target.style.height = `${e.target.scrollHeight}px`;
            }}
          />
          {errors.proposed_development && (
            <p className="text-red-500 text-xs">
              {errors.proposed_development}
            </p>
          )}
          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="h-4 w-4 mt-0.5 shrink-0" />
            <p>
              e.g., A three-story industrial warehouse with slab-on-grade
              flooring and associated heavy-duty pavement.
            </p>
          </div>
        </div>
      </div>

      {/* Sections 2 & 3: Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
        {/* Technical Scope of Work */}
        <div className="lg:col-span-2 bg-muted/20 border border-gray-700 rounded-lg p-6 space-y-6">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="h-5 w-5 text-blue-500" />
            <h2 className="text-lg font-semibold text-foreground">
              Technical Scope of Work
            </h2>
          </div>

          {/* <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                NUMBER OF BOREHOLES{" "}
                <span className="text-red-500" title="Required">
                  *
                </span>
              </label>
              <Input
                type="number"
                placeholder="0"
                className={`bg-background ${errors.number_of_boreholes ? "border-red-500" : "border-gray-700"}`}
                value={data.number_of_boreholes || ""}
                onChange={(e) =>
                  updateData({ number_of_boreholes: Number(e.target.value) })
                }
              />
              {errors.number_of_boreholes && (
                <p className="text-red-500 text-xs">
                  {errors.number_of_boreholes}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                TARGETED FROM DEPTH{" "}
                <span className="text-red-500" title="Required">
                  *
                </span>
              </label>
              <div className="relative">
                <Input
                  type="number"
                  placeholder="0.0"
                  className={`bg-background pr-8 ${errors.targeted_from_depth ? "border-red-500" : "border-gray-700"}`}
                  step="0.1"
                  value={data.targeted_from_depth || ""}
                  onChange={(e) =>
                    updateData({ targeted_from_depth: Number(e.target.value) })
                  }
                />
                <span className="absolute right-3 top-2.5 text-sm text-muted-foreground">
                  m
                </span>
              </div>
              {errors.targeted_from_depth && (
                <p className="text-red-500 text-xs">
                  {errors.targeted_from_depth}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                TARGETED TO DEPTH{" "}
                <span className="text-red-500" title="Required">
                  *
                </span>
              </label>
              <div className="relative">
                <Input
                  type="number"
                  placeholder="0.0"
                  className={`bg-background pr-8 ${errors.targeted_to_depth ? "border-red-500" : "border-gray-700"}`}
                  step="0.1"
                  value={data.targeted_to_depth || ""}
                  onChange={(e) =>
                    updateData({ targeted_to_depth: Number(e.target.value) })
                  }
                />
                <span className="absolute right-3 top-2.5 text-sm text-muted-foreground">
                  m
                </span>
              </div>
              {errors.targeted_to_depth && (
                <p className="text-red-500 text-xs">
                  {errors.targeted_to_depth}
                </p>
              )}
            </div>
          </div> */}

          {/* <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              RIG USED{" "}
              <span className="text-red-500" title="Required">
                *
              </span>
            </label>
            <Select
              value={data.rig_used}
              onValueChange={(val) => updateData({ rig_used: val })}
            >
              <SelectTrigger
                className={`bg-background ${errors.rig_used ? "border-red-500" : "border-gray-700"}`}
              >
                <SelectValue placeholder="Select rig..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CPT-3 Multi-Rig">CPT-3 Multi-Rig</SelectItem>
                <SelectItem value="Sonic Rig">Sonic Rig</SelectItem>
                <SelectItem value="Rotary Rig">Rotary Rig</SelectItem>
              </SelectContent>
            </Select>
            {errors.rig_used && (
              <p className="text-red-500 text-xs">{errors.rig_used}</p>
            )}
          </div> */}

          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              METHODOLOGY{" "}
              <span className="text-red-500" title="Required">
                *
              </span>
            </label>
            <textarea
              className={`w-full p-3 rounded-md border bg-background text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-y ${errors.methodology ? "border-red-500" : "border-gray-700"}`}
              style={{
                minHeight: "120px",
                maxHeight: "400px",
                overflowY: "auto",
              }}
              placeholder="e.g., Standard Penetration Testing (SPT) at 1.5m intervals"
              value={data.methodology}
              onChange={(e) => {
                updateData({ methodology: e.target.value });
                e.target.style.height = "auto";
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
              onFocus={(e) => {
                e.target.style.height = "auto";
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
            />
            {errors.methodology && (
              <p className="text-red-500 text-xs">{errors.methodology}</p>
            )}
            <p className="text-xs text-muted-foreground mt-2">
              e.g., Site access constraints, specific testing standards, or
              unusual subsurface conditions noted during preliminary assessment.
            </p>
          </div>
        </div>

        {/* Assessment Requirements */}
        {/* <div className="bg-muted/20 border border-gray-700 rounded-lg p-6 flex flex-col">
          <div className="flex items-center gap-2 mb-6">
            <ListChecks className="h-5 w-5 text-blue-500" />
            <h2 className="text-lg font-semibold text-foreground">
              Assessment Requirements
            </h2>
          </div>

          <div className="flex-1 space-y-3">
            <div className="border border-gray-700 bg-background rounded-md p-3 text-sm flex items-center justify-between">
              <span>Foundation Recommendations</span>
            </div>

            <Select defaultValue="slope">
              <SelectTrigger className="border-gray-700 bg-background mb-3">
                <SelectValue placeholder="Slope Stability" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="slope">Slope Stability</SelectItem>
                <SelectItem value="retaining">Retaining Walls</SelectItem>
              </SelectContent>
            </Select>

            <Select defaultValue="other">
              <SelectTrigger className="border-gray-700 bg-background mb-3">
                <SelectValue placeholder="Other..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="other">Other...</SelectItem>
                <SelectItem value="seismic">Seismic Analysis</SelectItem>
              </SelectContent>
            </Select>

            <Input
              placeholder="Specify other requirement..."
              className="border-gray-700 bg-background"
            />

            <Button
              variant="outline"
              className="w-full border-dashed border-gray-600 mt-4 hover:border-gray-500"
            >
              <Plus className="h-4 w-4 mr-2" />
              ADD ASSESSMENT
            </Button>
          </div>
        </div> */}
      </div>
    </div>
  );
}
