import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { useState } from "react";
import GeoTechSidebar from "@/components/GeoTech/GeoTechSidebar";
import ProjectInformationStep from "@/components/GeoTech/ProjectInformationStep";
import ProposedDevelopmentStep from "@/components/GeoTech/ProposedDevelopmentStep";
import FieldWorkStep from "@/components/GeoTech/FieldWorkStep";
import TopicsSelectionStep from "@/components/GeoTech/TopicsSelectionStep";
import AssessmentRequirementsStep from "@/components/GeoTech/AssessmentRequirementsStep";
import FetchClient from "@/api/utils/FetchClient";
import { GeoTechEditor } from "@/components/GeoTech/Editor/GeoTechEditor";
import { validateGeoTechStep } from "@/components/GeoTech/utils/FormUtils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";

export type SubTopicItem = {
  id: string;
  title: string;
  originalTitle?: string;
};

export type TopicItem = {
  id: string;
  title: string;
  originalTitle?: string;
  isEnabled: boolean;
  isExpanded: boolean;
  subtopics: SubTopicItem[];
};

export type AssessmentItem = {
  ID?: number;
  Title: string;
  Description: string;
};

export interface BoreholeLocation {
  id: string;
  latitude: number;
  longitude: number;
  label?: string;
}

export interface GeoTechPayload {
  client_name: string;
  location: string;
  project_address?: string;
  street_name: string;
  longitude?: string;
  latitude?: string;
  place_id?: string;
  proposed_development: string;
  observation_narrative: string;
  compliance_status: boolean;
  deviation_reason: string;
  number_of_boreholes: number;
  targeted_from_depth: number;
  targeted_to_depth: number;
  rig_used: string;
  methodology: string;
  proposal_file: File | null;
  proposal_text_context: string;
  template_file: File | string | null;
  topics: TopicItem[];
  supporting_files: (File | null)[];
  supporting_file_names?: string[];
  assessment_requirements: AssessmentItem[];
  deleted_assessment_requirements: number[];
  lead_author: string;
  technical_reviewer: string;
  site_image: File | string | null;
  site_inspection_date: string;
  site_description: string;
  site_image_info: string;
  borehole_locations?: BoreholeLocation[];
}
import {
  LayoutGrid,
  FileText,
  Map,
  ListTodo,
  Zap,
  Compass,
} from "lucide-react";

// Define step items for the sidebar
const GEOTECH_STEPS = [
  {
    id: "project-info",
    label: "Project Information",
    icon: <LayoutGrid className="h-5 w-5" />,
  },
  {
    id: "proposed-dev",
    label: "Proposed Development",
    icon: <FileText className="h-5 w-5" />,
  },
  { id: "field-work", label: "Field Work", icon: <Map className="h-5 w-5" /> },
  /*
  {
    id: "site-description",
    label: "Site Description",
    icon: <FileText className="h-5 w-5" />,
  },
*/
  {
    id: "assessment",
    label: "Assessment Required",
    icon: <Compass className="h-5 w-5" />,
  },
  // {
  //   id: "report-template",
  //   label: "Report Template",
  //   icon: <FileJson className="h-5 w-5" />,
  // },
  {
    id: "topics",
    label: "Topics Selection",
    icon: <ListTodo className="h-5 w-5" />,
  },
  {
    id: "review-generate",
    label: "Review & Generate",
    icon: <Zap className="h-5 w-5" />,
  },
];

const formatGeneratedReportHtml = (report: any): string => {
  const sections = report?.Sections ?? report?.sections;
  if (!Array.isArray(sections)) return "";

  return sections
    .slice()
    .sort((a: any, b: any) => (a.Order ?? a.order ?? 0) - (b.Order ?? b.order ?? 0))
    .map((section: any) => {
      const sectionOrder = section.Order ?? section.order ?? "";
      const sectionTitle = section.Title ?? section.title ?? "";
      let html = `<h2>${sectionOrder ? `${sectionOrder}.0 ` : ""}${sectionTitle}</h2>\n`;
      html += section.ContentHTML ?? section.content_html ?? "";

      const subsections = section.SubSections ?? section.sub_sections;
      if (Array.isArray(subsections)) {
        html += subsections
          .slice()
          .sort((a: any, b: any) => (a.Order ?? a.order ?? 0) - (b.Order ?? b.order ?? 0))
          .map((subsection: any) => {
            const subsectionOrder = subsection.Order ?? subsection.order ?? "";
            const subsectionTitle = subsection.Title ?? subsection.title ?? "";
            const headingOrder =
              sectionOrder && subsectionOrder ? `${sectionOrder}.${subsectionOrder} ` : "";
            return `<h3>${headingOrder}${subsectionTitle}</h3>\n${subsection.ContentHTML ?? subsection.content_html ?? ""}`;
          })
          .join("\n");
      }
      return html;
    })
    .join("\n");
};

// Component mapping for different steps
// STEP_COMPONENTS replaced by renderStepComponent function inside the component

export default function GeoTechReport() {
  const { toast } = useToast();
  const [activeStep, setActiveStep] = useState("project-info");
  const [highestReachedIndex, setHighestReachedIndex] = useState(0);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [generatedReportHtml, setGeneratedReportHtml] = useState<string | null>(
    null,
  );
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const [reportData, setReportData] = useState<GeoTechPayload>({
    client_name: "",
    location: "",
    project_address: "",
    street_name: "",
    longitude: "",
    latitude: "",
    place_id: "",
    proposed_development: "",
    observation_narrative: "",
    compliance_status: true,
    deviation_reason: "",
    number_of_boreholes: 0,
    targeted_from_depth: 0,
    targeted_to_depth: 0,
    rig_used: "",
    methodology: "",
    proposal_file: null,
    proposal_text_context: "",
    template_file: null,
    topics: [],
    supporting_files: [null, null, null],
    supporting_file_names: ["Borehole Log", "Lab Data", "CPT Data"],
    assessment_requirements: [],
    deleted_assessment_requirements: [],
    lead_author: "",
    technical_reviewer: "",
    site_image: null,
    site_inspection_date: "",
    site_image_info: "",
    site_description: "",
    borehole_locations: [],
  });

  const updateReportData = (data: Partial<GeoTechPayload>) => {
    setReportData((prev) => ({ ...prev, ...data }));
  };

  // ─── Reusable helper: fetch & map topics for a given project ──────────────
  const fetchTopicsForProject = async (projectId: string) => {
    try {
      const apiClient = FetchClient.create();
      const topicResponse = await apiClient.get(
        `/report/project/${projectId}/topics`,
      );
      const topicData = await topicResponse.json();
      console.log("Topics fetched:", topicData);

      // Backend may nest topics under project.Topics, Topics, topics, or bare []
      const rawTopics: any[] =
        topicData.project?.Topics ??
        topicData.project?.topics ??
        topicData.Topics ??
        topicData.topics ??
        (Array.isArray(topicData) ? topicData : []);

      if (rawTopics.length > 0) {
        const mapped: TopicItem[] = rawTopics
          .sort((a: any, b: any) => (a.Order ?? 0) - (b.Order ?? 0))
          .map((t: any) => ({
            id: String(t.ID || `t-${Math.random()}`),
            title: t.Title || "Untitled",
            originalTitle: t.Title || "Untitled",
            isEnabled: t.IsSelected ?? true,
            isExpanded: true,
            subtopics:
              Array.isArray(t.SubTopics) ?
                t.SubTopics.map((st: any) => ({
                  id: String(st.ID || `s-${Math.random()}`),
                  title: st.Title || "Untitled",
                  originalTitle: st.Title || "Untitled",
                }))
              : [],
          }));
        updateReportData({ topics: mapped });
      } else {
        console.warn("Topics endpoint returned no data:", topicData);
      }
    } catch (err) {
      console.error("Failed to fetch topics:", err);
    }
  };

  // ─── Smart sidebar step-change: fetch topics when jumping to 'topics' ─────
  const handleStepChange = async (stepId: string) => {
    try {
      if (stepId === "topics" && activeProjectId) {
        await fetchTopicsForProject(activeProjectId);
      }

      if (stepId === "review-generate") {
        if (!activeProjectId) {
          throw new Error("Project ID is missing. Reopen the project before viewing its draft.");
        }
        const apiClient = FetchClient.create();
        const response = await apiClient.get(
          `/report/project/${activeProjectId}/report`,
        );
        const data = await response.json();
        const report = data.report;
        const status = String(report?.Status ?? report?.status ?? "").toLowerCase();

        if (status !== "completed") {
          throw new Error(
            status === "failed" ?
              "Report generation failed. Return to Topics Selection to retry."
            : "The report is not complete yet. Finish generation before opening the draft.",
          );
        }

        const content = formatGeneratedReportHtml(report);
        if (!content.trim()) {
          throw new Error("The completed report contains no generated sections.");
        }
        setGeneratedReportHtml(content);
      }

      setActiveStep(stepId);
    } catch (error: any) {
      toast({
        type: "error",
        title: "Could not open report draft",
        description: error?.message || "The generated report could not be loaded.",
      });
    }
  };

  const renderStepComponent = () => {
    switch (activeStep) {
      case "project-info":
        return (
          <ProjectInformationStep
            data={reportData}
            updateData={updateReportData}
            errors={formErrors}
          />
        );
      case "proposed-dev":
        return (
          <ProposedDevelopmentStep
            data={reportData}
            updateData={updateReportData}
            projectId={activeProjectId}
            errors={formErrors}
          />
        );
      case "field-work":
        return (
          <FieldWorkStep
            data={reportData}
            updateData={updateReportData}
            projectId={activeProjectId}
            errors={formErrors}
          />
        );
      /*
      case "site-description":
        return (
          <SiteDescriptionStep
            data={reportData}
            updateData={updateReportData}
            projectId={activeProjectId}
            errors={formErrors}
          />
        );
*/
      case "topics":
        return (
          <TopicsSelectionStep
            topics={reportData.topics}
            setTopics={(newTopics) => {
              const evaluated =
                typeof newTopics === "function" ?
                  newTopics(reportData.topics)
                : newTopics;
              updateReportData({ topics: evaluated });
            }}
            projectId={activeProjectId}
            fetchTopics={() =>
              activeProjectId && fetchTopicsForProject(activeProjectId)
            }
          />
        );
      case "scope-work":
        return (
          <div className="text-center py-12">
            <p className="text-gray-400">Scope of Work Step - Coming Soon</p>
          </div>
        );
      case "assessment":
        return (
          <AssessmentRequirementsStep
            assessments={reportData.assessment_requirements}
            setAssessments={(newAssessments) =>
              updateReportData({ assessment_requirements: newAssessments })
            }
            onDelete={(id?: number) => {
              if (id) {
                updateReportData({
                  deleted_assessment_requirements: [
                    ...(reportData.deleted_assessment_requirements || []),
                    id,
                  ],
                });
              }
            }}
          />
        );
      case "report-template":
        return (
          <div className="text-center py-12">
            <p className="text-gray-400">Report Template Step - Coming Soon</p>
          </div>
        );
      case "review-generate":
        return (
          <GeoTechEditor
            initialContent={generatedReportHtml || undefined}
            projectId={activeProjectId}
          />
        );
      default:
        return <div>Unknown Step</div>;
    }
  };

  const currentIndex = GEOTECH_STEPS.findIndex((s) => s.id === activeStep);

  const handleNext = async () => {
    const currentStepId = GEOTECH_STEPS[currentIndex].id;

    const validation = validateGeoTechStep(currentStepId, reportData);
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors({});

    if (currentStepId === "project-info") {
      // Hit API when leaving project-info step
      setIsSubmitting(true);
      try {
        const formData = new FormData();
        formData.append("client_name", reportData.client_name);
        formData.append("location", reportData.location);
        if (reportData.project_address) {
          formData.append("project_address", reportData.project_address);
        }
        formData.append("street_name", reportData.street_name);
        if (reportData.longitude)
          formData.append("longitude", reportData.longitude);
        if (reportData.latitude)
          formData.append("latitude", reportData.latitude);
        if (reportData.place_id)
          formData.append("place_id", reportData.place_id);
        formData.append(
          "proposed_development",
          reportData.proposed_development,
        );
        formData.append(
          "observation_narrative",
          reportData.observation_narrative,
        );
        formData.append(
          "compliance_status",
          String(reportData.compliance_status),
        );
        formData.append("deviation_reason", reportData.deviation_reason);
        formData.append(
          "number_of_boreholes",
          String(reportData.number_of_boreholes),
        );
        formData.append(
          "targeted_from_depth",
          String(reportData.targeted_from_depth),
        );
        formData.append(
          "targeted_to_depth",
          String(reportData.targeted_to_depth),
        );
        formData.append("rig_used", reportData.rig_used);
        formData.append("methodology", reportData.methodology);
        formData.append("lead_author", reportData.lead_author);
        formData.append("technical_reviewer", reportData.technical_reviewer);

        // ✅ append files safely
        if (reportData.template_file instanceof File) {
          formData.append("template_file", reportData.template_file);
        }

        if (
          reportData.supporting_files &&
          reportData.supporting_files.length > 0
        ) {
          reportData.supporting_files.forEach((file) => {
            if (file) {
              formData.append("supporting_files", file);
            }
          });
        }

        if (reportData.proposal_file instanceof File) {
          formData.append("proposal_file", reportData.proposal_file);
        }
        if (reportData.proposal_text_context?.trim()) {
          formData.append(
            "proposal_text_context",
            reportData.proposal_text_context,
          );
        }

        if (reportData.site_image instanceof File) {
          formData.append("site_image", reportData.site_image);
        }

        const apiClient = FetchClient.create();
        const projectResponse = await apiClient.post(
          "/report/project",
          formData,
        );
        const projectData = await projectResponse.json();

        // Try to locate ID depending on exactly how the backend structures the successful response
        const projectId =
          projectData.project?.ID ||
          projectData.project?.id ||
          projectData.id ||
          projectData.data?.id ||
          projectData.project_id ||
          projectData.data?.project_id;

        if (projectId) {
          setActiveProjectId(String(projectId));

          // Fetch and store topics via the dedicated endpoint (handles all response shapes)
          await fetchTopicsForProject(String(projectId));

          // Move to next step
          if (currentIndex < GEOTECH_STEPS.length - 1) {
            setActiveStep(GEOTECH_STEPS[currentIndex + 1].id);
            setHighestReachedIndex((prev) => Math.max(prev, currentIndex + 1));
          }
        } else {
          console.warn("Could not find project ID in response:", projectData);
          toast({
            type: "error",
            title: "Warning",
            description:
              "Project created successfully, but could not retrieve its ID to fetch topics.",
          });
        }
      } catch (error: any) {
        console.error("Submission error:", error);
        if (error?.message?.includes("status: 403")) return;
        toast({
          type: "error",
          title: "Error",
          description: error?.message || "An error occurred while submitting.",
        });
      } finally {
        setIsSubmitting(false);
      }
    } else if (currentStepId === "topics") {
      setIsSubmitting(true);
      try {
        if (!activeProjectId) {
          throw new Error(
            "Project ID is missing. Please go back and recreate the project.",
          );
        }
        const apiClient = FetchClient.create();

        // 1. Generate Report
        await apiClient.post(
          `/report/project/${activeProjectId}/generate-report`,
          JSON.stringify({ title: new Date().toISOString() }),
          { "Content-Type": "application/json" },
        );

        // Report generation runs in the background because one Claude call per
        // section can take several minutes. Poll until every section is saved.
        const deadline = Date.now() + 45 * 60 * 1000;
        let report: any = null;
        while (Date.now() < deadline) {
          const reportResponse = await apiClient.get(
            `/report/project/${activeProjectId}/report`,
          );
          const fetchedReportData = await reportResponse.json();
          report = fetchedReportData.report;
          if (!report) {
            throw new Error("The report was not found after generation started.");
          }
          const status = String(report.Status ?? report.status ?? "").toLowerCase();
          if (status === "completed") break;
          if (status === "failed") {
            throw new Error(
              "Report generation failed. Your completed sections were saved; retry generation to continue from the remaining sections.",
            );
          }
          await new Promise((resolve) => setTimeout(resolve, 5000));
        }
        if (!report || String(report.Status ?? report.status ?? "").toLowerCase() !== "completed") {
          throw new Error(
            "Report generation is taking longer than expected. Reopen the project to check its status.",
          );
        }

        console.log("Generated Report Data:", report);
        const formattedHtml = formatGeneratedReportHtml(report);
        if (!formattedHtml.trim()) {
          throw new Error("Generation completed, but the report contains no sections.");
        }
        setGeneratedReportHtml(formattedHtml);

        if (currentIndex < GEOTECH_STEPS.length - 1) {
          setActiveStep(GEOTECH_STEPS[currentIndex + 1].id);
          setHighestReachedIndex((prev) => Math.max(prev, currentIndex + 1));
        }
      } catch (error: any) {
        console.error("Generate report error:", error);
        if (error?.message?.includes("status: 403")) return;
        toast({
          type: "error",
          title: "Error",
          description:
            error?.message || "An error occurred while generating the report.",
        });
      } finally {
        setIsSubmitting(false);
      }
    } else if (currentStepId === "proposed-dev") {
      setIsSubmitting(true);
      try {
        if (!activeProjectId) {
          throw new Error("Project ID is missing.");
        }
        const apiClient = FetchClient.create();

        // We send a PATCH request with the updated proposed development fields
        const payload = {
          proposed_development: reportData.proposed_development,
          number_of_boreholes: Number(reportData.number_of_boreholes),
          targeted_from_depth: Number(reportData.targeted_from_depth),
          targeted_to_depth: Number(reportData.targeted_to_depth),
          rig_used: reportData.rig_used,
          methodology: reportData.methodology,
        };

        const response = await apiClient.patch(
          `/report/project/${activeProjectId}`,
          JSON.stringify(payload),
          { "Content-Type": "application/json" },
        );

        if (!response.ok) {
          throw new Error("Failed to update project data");
        }

        if (currentIndex < GEOTECH_STEPS.length - 1) {
          setActiveStep(GEOTECH_STEPS[currentIndex + 1].id);
          setHighestReachedIndex((prev) => Math.max(prev, currentIndex + 1));
        }
      } catch (error: any) {
        console.error("Proposed development update error:", error);
        if (error?.message?.includes("status: 403")) return;
        toast({
          type: "error",
          title: "Error",
          description:
            error?.message ||
            "An error occurred while updating the proposed development details.",
        });
      } finally {
        setIsSubmitting(false);
      }
    } else if (currentStepId === "field-work") {
      setIsSubmitting(true);
      try {
        if (!activeProjectId) {
          throw new Error("Project ID is missing.");
        }
        const apiClient = FetchClient.create();

        const formData = new FormData();
        formData.append(
          "observation_narrative",
          reportData.observation_narrative,
        );
        formData.append(
          "compliance_status",
          String(reportData.compliance_status),
        );
        formData.append("deviation_reason", reportData.deviation_reason);
        formData.append(
          "site_inspection_date",
          reportData.site_inspection_date,
        );
        formData.append("site_image_info", reportData.site_image_info);
        if (reportData.template_file instanceof File) {
          formData.append("template_file", reportData.template_file);
        }

        if (reportData.site_image instanceof File) {
          formData.append("site_image", reportData.site_image);
        }

        const response = await apiClient.patch(
          `/report/project/${activeProjectId}`,
          formData,
        );

        if (!response.ok) {
          throw new Error("Failed to update project data");
        }

        try {
          const assessmentResponse = await apiClient.get(
            `/report/project/${activeProjectId}/assessment-requirements`,
          );
          const assessmentData = await assessmentResponse.json();
          console.log("Assessment Requirements Data:", assessmentData);
          if (assessmentData.assessment_requirements) {
            updateReportData({
              assessment_requirements: assessmentData.assessment_requirements,
            });
          }
        } catch (error) {
          console.error("Failed to fetch assessment requirements:", error);
        }

        if (currentIndex < GEOTECH_STEPS.length - 1) {
          setActiveStep(GEOTECH_STEPS[currentIndex + 1].id);
          setHighestReachedIndex((prev) => Math.max(prev, currentIndex + 1));
        }
      } catch (error: any) {
        console.error("Field work update error:", error);
        if (error?.message?.includes("status: 403")) return;
        toast({
          type: "error",
          title: "Error",
          description:
            error?.message ||
            "An error occurred while updating the field work details.",
        });
      } finally {
        setIsSubmitting(false);
      }
    } /* else if (currentStepId === "site-description") {
      setIsSubmitting(true);
      try {
        if (!activeProjectId) {
          throw new Error("Project ID is missing.");
        }
        const apiClient = FetchClient.create();

        const payload = {
          site_description: reportData.site_description,
        };

        const response = await apiClient.patch(
          `/report/project/${activeProjectId}`,
          JSON.stringify(payload),
          { "Content-Type": "application/json" },
        );

        if (!response.ok) {
          throw new Error("Failed to update project data");
        }

        if (currentIndex < GEOTECH_STEPS.length - 1) {
          setActiveStep(GEOTECH_STEPS[currentIndex + 1].id);
          setHighestReachedIndex((prev) => Math.max(prev, currentIndex + 1));
        }
      } catch (error) {
        console.error("Site description update error:", error);
        alert("An error occurred while updating the site description.");
      } finally {
        setIsSubmitting(false);
      }
    } */ else if (currentStepId === "assessment") {
      setIsSubmitting(true);
      try {
        if (!activeProjectId) {
          throw new Error("Project ID is missing.");
        }
        const apiClient = FetchClient.create();

        const payload = {
          requirements: reportData.assessment_requirements.map((item) => {
            const req: any = {
              title: item.Title,
              description: item.Description,
            };
            if (item.ID) {
              req.id = item.ID;
            }
            return req;
          }),
        };

        const response = await apiClient.post(
          `/report/project/${activeProjectId}/assessment-requirements/bulk`,
          JSON.stringify(payload),
          { "Content-Type": "application/json" },
        );

        if (!response.ok) {
          throw new Error("Failed to save assessment requirements");
        }

        // Fetch/refresh topics before navigating to the Topics step
        if (activeProjectId) {
          await fetchTopicsForProject(activeProjectId);
        }

        if (currentIndex < GEOTECH_STEPS.length - 1) {
          setActiveStep(GEOTECH_STEPS[currentIndex + 1].id);
          setHighestReachedIndex((prev) => Math.max(prev, currentIndex + 1));
        }
      } catch (error: any) {
        console.error("Assessment requirements update error:", error);
        if (error?.message?.includes("status: 403")) return;
        toast({
          type: "error",
          title: "Error",
          description:
            error?.message ||
            "An error occurred while updating the assessment requirements.",
        });
      } finally {
        setIsSubmitting(false);
      }
    } else if (currentIndex < GEOTECH_STEPS.length - 1) {
      setActiveStep(GEOTECH_STEPS[currentIndex + 1].id);
      setHighestReachedIndex((prev) => Math.max(prev, currentIndex + 1));
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      setActiveStep(GEOTECH_STEPS[currentIndex - 1].id);
    }
  };

  const isTopicsDirty =
    activeStep === "topics" &&
    reportData.topics.some(
      (t) =>
        t.id.startsWith("t-custom-") ||
        t.title !== t.originalTitle ||
        t.subtopics.some(
          (s) => s.id.startsWith("s-custom-") || s.title !== s.originalTitle,
        ),
    );

  return (
    <TooltipProvider>
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <GeoTechSidebar
          items={GEOTECH_STEPS}
          activeStep={activeStep}
          onStepChange={handleStepChange}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          highestReachedIndex={highestReachedIndex}
        />

        {/* Content Area */}
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-center gap-2 px-6 pt-4 md:hidden">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-gray-400 hover:text-white hover:bg-zinc-900"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-sm font-semibold text-gray-400">
              Steps Menu
            </span>
          </div>
          <div className="flex-1 overflow-auto p-6">
            {renderStepComponent()}
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-end justify-end gap-6 p-6 py-4">
            <Button
              variant="outline"
              onClick={handleBack}
              disabled={currentIndex === 0}
              className="cursor-pointer hover:bg-gray-700"
            >
              Back
            </Button>
            {currentIndex !== GEOTECH_STEPS.length - 1 && (
              <Tooltip open={isTopicsDirty ? undefined : false}>
                <TooltipTrigger asChild>
                  <div className="inline-block">
                    <Button
                      className="bg-foreground text-background hover:bg-white cursor-pointer"
                      onClick={handleNext}
                      disabled={isSubmitting || isTopicsDirty}
                    >
                      {isSubmitting ?
                        "Submitting..."
                      : GEOTECH_STEPS[currentIndex].id === "project-info" ?
                        "Create and Next Step"
                      : currentIndex === GEOTECH_STEPS.length - 1 ?
                        "Finish"
                      : "Next Step"}
                    </Button>
                  </div>
                </TooltipTrigger>
                {isTopicsDirty && (
                  <TooltipContent side="top">
                    <p>
                      Please save all topics and subtopics before proceeding.
                    </p>
                  </TooltipContent>
                )}
              </Tooltip>
            )}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
