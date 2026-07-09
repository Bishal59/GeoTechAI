import { GeoTechPayload } from "@/pages/GeoTechReport";
import React from "react";

/**
 * Validates a specific step of the GeoTech form to ensure all mandatory fields are present.
 * @returns An object containing validation status and an array of missing field names.
 */
export function validateGeoTechStep(
  stepId: string,
  data: GeoTechPayload,
): { isValid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  const check = (condition: any, key: string, message: string) => {
    if (!condition) errors[key] = message;
  };

  switch (stepId) {
    case "project-info":
      check(data.client_name?.trim(), "client_name", "Client Name is required");
      check(data.location?.trim(), "location", "Project Address is required");
      check(data.lead_author?.trim(), "lead_author", "Lead Author is required");
      check(
        data.supporting_files && data.supporting_files.length > 0,
        "supporting_files",
        "At least one Supporting Project Data file is required",
      );
      break;

    case "proposed-dev":
      check(
        data.proposed_development?.trim(),
        "proposed_development",
        "Proposed Development is required",
      );
      check(data.methodology?.trim(), "methodology", "Methodology is required");
      break;

    case "field-work":
      check(
        data.observation_narrative?.trim(),
        "observation_narrative",
        "Field Observation is required",
      );
      check(
        data.site_inspection_date?.trim(),
        "site_inspection_date",
        "Site Inspection Date is required",
      );
      check(
        data.site_image_info?.trim(),
        "site_image_info",
        "Site Image Information is required",
      );
      check(
        data.supporting_files && data.supporting_files.length > 0,
        "supporting_files",
        "Supporting Project Data is required",
      );
      break;

    case "assessment":
      check(
        data.assessment_requirements && data.assessment_requirements.length > 0,
        "assessment_requirements",
        "At least one Assessment Requirement is required",
      );
      if (data.assessment_requirements) {
        data.assessment_requirements.forEach((req, idx) => {
          check(
            req.Title?.trim(),
            `assessment_req_title_${idx}`,
            `Requirement ${idx + 1} Title is required`,
          );
          check(
            req.Description?.trim(),
            `assessment_req_desc_${idx}`,
            `Requirement ${idx + 1} Description is required`,
          );
        });
      }
      break;
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

/**
 * A reusable label component that renders a red asterisk if the field is mandatory.
 */
export function RequiredLabel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block text-sm font-medium mb-2 ${className}`}>
      {children}
      <span className="text-red-500 ml-1" title="Required">
        *
      </span>
    </label>
  );
}
