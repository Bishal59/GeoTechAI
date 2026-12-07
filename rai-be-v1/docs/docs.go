package docs

import (
	"encoding/json"
	"fmt"

	"github.com/swaggo/swag"
)

const docTemplate = `{
  "schemes": ["http", "https"],
  "swagger": "2.0",
  "info": {
    "title": "Geotech AI Backend API",
    "description": "Swagger/OpenAPI documentation for the Geotech AI Gin backend.",
    "version": "1.0"
  },
  "host": "",
  "basePath": "/api",
  "paths": %s,
  "definitions": %s,
  "securityDefinitions": {
    "BearerAuth": {
      "type": "apiKey",
      "name": "Authorization",
      "in": "header",
      "description": "Enter a JWT as: Bearer {token}"
    }
  }
}`

type swaggerDoc struct{}

func (swaggerDoc) ReadDoc() string {
	paths, _ := json.Marshal(buildPaths())
	definitions, _ := json.Marshal(buildDefinitions())
	return fmt.Sprintf(docTemplate, string(paths), string(definitions))
}

func init() {
	swag.Register(swag.Name, swaggerDoc{})
}

func buildPaths() map[string]any {
	return map[string]any{
		"/ws": pathItem("get", op("Open websocket session", "Websocket", false).
			Query("token", "string", true, "Session token returned from login/JWT flow").
			Response(101, "Switching protocols", nil).
			Response(400, "Missing token", ref("ErrorResponse"))),

		"/auth/login": pathItem("post", op("Login", "Auth", false).
			JSONBody("body", true, ref("LoginRequest")).
			Response(200, "Authenticated user and JWT token", ref("LoginEnvelope")).
			Response(400, "Invalid credentials", ref("ErrorResponse"))),
		"/auth/register": pathItem("post", op("Register user", "Auth", false).
			JSONBody("body", true, ref("RegisterRequest")).
			Response(200, "Registration accepted", ref("MessageResponse")).
			Response(400, "Validation error", ref("ErrorResponse"))),
		"/auth/forgot": pathItem("post", op("Request password reset", "Auth", false).
			JSONBody("body", true, ref("ForgotPasswordRequest")).
			Response(200, "Reset email queued when the account exists", ref("MessageResponse")).
			Response(500, "Request could not be processed", ref("ErrorResponse"))),
		"/auth/reset": pathItem("post", op("Reset password", "Auth", false).
			Query("link", "string", true, "Password reset token/link value").
			JSONBody("body", true, ref("ResetPasswordRequest")).
			Response(200, "Password reset", ref("MessageResponse")).
			Response(400, "Invalid token or password", ref("ErrorResponse"))),
		"/auth/verify": pathItem("post", op("Verify user email", "Auth", false).
			Query("link", "string", true, "Email verification token/link value").
			Response(200, "User verified", ref("MessageResponse")).
			Response(400, "Invalid verification token", ref("ErrorResponse"))),
		"/auth/me": pathItem("get", op("Get current user from auth cookie", "Auth", false).
			Response(200, "Current user", ref("MeEnvelope")).
			Response(401, "Missing or invalid auth_token cookie", ref("ErrorResponse"))),
		"/auth/change": pathItem("post", op("Change password", "Auth", true).
			JSONBody("body", true, ref("ChangePasswordRequest")).
			Response(200, "Password changed", ref("MessageResponse")).
			Response(400, "Invalid password", ref("ErrorResponse")).
			Response(401, "Unauthorized", ref("ErrorResponse"))),

		"/payments/webhook": pathItem("post", op("Stripe webhook", "Payments", false).
			Consumes("application/json").
			Header("Stripe-Signature", "string", true, "Stripe webhook signature").
			Response(200, "Webhook received", schema("object", prop("received", boolSchema()))).
			Response(400, "Invalid webhook", ref("ErrorResponse"))),
		"/payments/create-checkout": pathItem("post", op("Create Stripe checkout session", "Payments", true).
			JSONBody("body", true, ref("CreateCheckoutRequest")).
			Response(200, "Checkout URL", ref("CheckoutResponse")).
			Response(401, "Unauthorized", ref("ErrorResponse")).
			Response(500, "Checkout failed", ref("ErrorResponse"))),

		"/blog": pathItemMap(map[string]any{
			"get": op("List blogs", "Blog", false).
				Response(200, "Blog list", ref("BlogsEnvelope")).
				Response(500, "Unable to list blogs", ref("ErrorResponse")).Build(),
			"post": op("Create blog", "Blog", true).
				Consumes("multipart/form-data").
				Form("title", "string", true, "Blog title").
				Form("description", "string", true, "Blog description").
				Form("tags", "string", false, "Comma-separated tags or repeated tags/tags[] fields").
				File("images", false, "One or more image files using images, images[], or image").
				Response(200, "Created blog", ref("BlogEnvelope")).
				Response(400, "Validation error", ref("ErrorResponse")).
				Build(),
		}),
		"/blog/{id}": pathItemMap(map[string]any{
			"get": op("Get blog by ID", "Blog", false).
				Path("id", "integer", true, "Blog ID").
				Response(200, "Blog", ref("BlogEnvelope")).
				Response(400, "Invalid ID", ref("ErrorResponse")).
				Response(404, "Blog not found", ref("ErrorResponse")).Build(),
			"delete": op("Delete blog", "Blog", true).
				Path("id", "integer", true, "Blog ID").
				Response(200, "Blog deleted", ref("MessageResponse")).
				Response(400, "Invalid ID", ref("ErrorResponse")).
				Response(403, "Admin access required", ref("ErrorResponse")).
				Response(404, "Blog not found", ref("ErrorResponse")).Build(),
		}),
		"/blog/media/{name}": pathItem("get", op("Serve blog image", "Blog", false).
			Path("name", "string", true, "Image file name").
			Produces("image/*").
			Response(200, "Image file", fileSchema()).
			Response(404, "Image not found", ref("ErrorResponse"))),
		"/admin/users": pathItem("get", op("List users", "Admin", true).
			Query("page", "integer", false, "Page number").
			Query("limit", "integer", false, "Page size").
			Query("search", "string", false, "Search text").
			Query("role", "string", false, "Role filter").
			Query("status", "string", false, "Status filter").
			Query("sortBy", "string", false, "Sort field").
			Query("sortOrder", "string", false, "Sort order").
			Response(200, "Paginated users", ref("AdminUsersPage")).
			Response(401, "Unauthorized", ref("ErrorResponse")).
			Response(403, "Admin access required", ref("ErrorResponse"))),
		"/admin/users/{userId}/credits/add": pathItem("post", op("Add user credits", "Admin", true).
			Path("userId", "integer", true, "User ID").
			JSONBody("body", true, ref("CreditAdjustmentRequest")).
			Response(200, "Updated user credits", ref("AdminCreditEnvelope")).
			Response(400, "Invalid request", ref("ErrorResponse")).
			Response(403, "Admin access required", ref("ErrorResponse"))),
		"/admin/users/{userId}/credits/deduct": pathItem("post", op("Deduct user credits", "Admin", true).
			Path("userId", "integer", true, "User ID").
			JSONBody("body", true, ref("CreditAdjustmentRequest")).
			Response(200, "Updated user credits", ref("AdminCreditEnvelope")).
			Response(400, "Invalid request", ref("ErrorResponse")).
			Response(403, "Admin access required", ref("ErrorResponse"))),
		"/admin/projects": pathItem("get", op("Admin list projects", "Admin", true).
			Query("user_id", "integer", false, "Filter by owner user ID").
			Response(200, "Projects", ref("ProjectsEnvelope")).
			Response(403, "Admin access required", ref("ErrorResponse"))),

		"/project": pathItemMap(map[string]any{
			"get": op("List projects/folders", "Projects", true).
				Query("page", "integer", false, "Page number").
				Query("limit", "integer", false, "Page size").
				Response(200, "Paginated projects/folders", ref("PaginationResponse")).
				Response(401, "Unauthorized", ref("ErrorResponse")).Build(),
			"post": op("Create project/folder", "Projects", true).
				JSONBody("body", true, ref("FolderRequest")).
				Response(200, "Created project/folder", ref("FolderResponse")).
				Response(400, "Invalid request", ref("ErrorResponse")).Build(),
		}),
		"/project/{id}": pathItem("get", op("Get project/folder", "Projects", true).
			Path("id", "integer", true, "Project/folder ID").
			Response(200, "Project/folder", ref("FolderResponse")).
			Response(400, "Invalid ID", ref("ErrorResponse"))),
		"/project/list/{id}": pathItem("get", op("List files in project/folder", "Projects", true).
			Path("id", "integer", true, "Project/folder ID").
			Query("page", "integer", false, "Page number").
			Query("limit", "integer", false, "Page size").
			Response(200, "Paginated files", ref("PaginationResponse")).
			Response(400, "Invalid request", ref("ErrorResponse"))),

		"/file": pathItemMap(map[string]any{
			"get": op("List files", "Files", true).
				Query("page", "integer", false, "Page number").
				Query("limit", "integer", false, "Page size").
				Response(200, "Paginated files", ref("PaginationResponse")).
				Response(401, "Unauthorized", ref("ErrorResponse")).Build(),
			"post": op("Create file review", "Files", true).
				Consumes("multipart/form-data").
				Form("name", "string", true, "File display name").
				Form("system", "string", true, "System prompt/context").
				Form("asset", "string", true, "Asset name").
				Form("projectID", "integer", true, "Project/folder ID").
				Form("path", "string", true, "File path").
				File("file", false, "Optional uploaded file").
				Response(200, "Created file review", ref("FileResponse")).
				Response(400, "Invalid request", ref("ErrorResponse")).Build(),
		}),
		"/file/{id}": pathItem("get", op("Get file review", "Files", true).
			Path("id", "integer", true, "File ID").
			Response(200, "File review", ref("FileResponse")).
			Response(400, "Invalid ID", ref("ErrorResponse"))),
		"/media/{name}": pathItem("get", op("Serve protected media file", "Files", true).
			Path("name", "string", true, "Media file name").
			Produces("application/octet-stream").
			Response(200, "Media file", fileSchema()).
			Response(403, "Forbidden", ref("ErrorResponse")).
			Response(404, "File not found", ref("ErrorResponse"))),

		"/design": pathItemMap(map[string]any{
			"get": op("List design reviews", "Design", true).
				Query("page", "integer", false, "Page number").
				Query("limit", "integer", false, "Page size").
				Response(200, "Paginated design reviews", ref("PaginationResponse")).
				Response(400, "Unable to list design reviews", ref("ErrorResponse")).Build(),
			"post": op("Create design review", "Design", true).
				Consumes("multipart/form-data").
				Form("path", "string", false, "Existing file path").
				File("file", true, "Design file").
				Response(200, "Design review output", schema("object")).
				Response(400, "Invalid request", ref("ErrorResponse")).Build(),
		}),

		"/report/project": pathItemMap(map[string]any{
			"get": op("List report projects", "Reports", true).
				Response(200, "Projects", ref("ProjectsEnvelope")).
				Response(401, "Unauthorized", ref("ErrorResponse")).Build(),
			"post": op("Create report project", "Reports", true).
				Consumes("multipart/form-data").
				Form("client_name", "string", true, "Client name").
				Form("project_address", "string", false, "Project address").
				Form("street_name", "string", false, "Street name").
				Form("latitude", "number", false, "Latitude").
				Form("longitude", "number", false, "Longitude").
				Form("place_id", "string", false, "Location provider place ID").
				Form("proposed_development", "string", false, "Proposed development").
				Form("observation_narrative", "string", false, "Observation narrative").
				Form("compliance_status", "boolean", false, "Compliance status").
				Form("deviation_reason", "string", false, "Deviation reason").
				Form("number_of_boreholes", "integer", false, "Number of boreholes").
				Form("targeted_from_depth", "number", false, "Targeted from depth").
				Form("targeted_to_depth", "number", false, "Targeted to depth").
				Form("rig_used", "string", false, "Rig used").
				Form("methodology", "string", false, "Methodology").
				Form("lead_author", "string", false, "Lead author").
				Form("technical_reviewer", "string", false, "Technical reviewer").
				Form("site_description", "string", false, "Site description").
				Form("proposal_text_context", "string", false, "Proposal text context").
				File("supporting_files", true, "One or more PDF/DOCX supporting files").
				File("template_file", false, "Optional template PDF/DOCX").
				File("proposal_file", false, "Optional proposal PDF/DOCX").
				File("site_image", false, "Optional site image").
				Response(201, "Project created", ref("ProjectEnvelope")).
				Response(400, "Invalid multipart form", ref("ErrorResponse")).
				Response(402, "Insufficient credits", ref("ErrorResponse")).Build(),
		}),
		"/report/project/{id}": pathItemMap(map[string]any{
			"get": op("Get report project", "Reports", true).
				Path("id", "integer", true, "Project ID").
				Response(200, "Project", ref("ProjectEnvelope")).
				Response(404, "Project not found", ref("ErrorResponse")).Build(),
			"patch": op("Update report project", "Reports", true).
				Path("id", "integer", true, "Project ID").
				Consumes("multipart/form-data", "application/x-www-form-urlencoded").
				Form("client_name", "string", false, "Client name").
				Form("project_address", "string", false, "Project address").
				Form("proposed_development", "string", false, "Proposed development").
				Form("observation_narrative", "string", false, "Observation narrative").
				Form("compliance_status", "boolean", false, "Compliance status").
				Form("deviation_reason", "string", false, "Deviation reason").
				Form("methodology", "string", false, "Methodology").
				Form("site_description", "string", false, "Site description").
				Form("site_inspection_date", "string", false, "Site inspection date").
				Form("site_image_info", "string", false, "Site image info").
				Form("proposal_text_context", "string", false, "Proposal text context").
				File("template_file", false, "Optional template file").
				File("site_image", false, "Optional site image").
				Response(200, "Updated project", ref("ProjectEnvelope")).
				Response(400, "Invalid request", ref("ErrorResponse")).
				Response(403, "Forbidden", ref("ErrorResponse")).
				Response(404, "Project not found", ref("ErrorResponse")).Build(),
		}),
		"/report/project/{id}/topics": pathItemMap(map[string]any{
			"get": op("List report topics", "Reports", true).
				Path("id", "integer", true, "Project ID").
				Response(200, "Topics", ref("TopicsEnvelope")).
				Response(400, "Invalid project ID", ref("ErrorResponse")).Build(),
			"post": op("Create custom topic", "Reports", true).
				Path("id", "integer", true, "Project ID").
				JSONBody("body", true, ref("CreateTopicRequest")).
				Response(201, "Topic", ref("TopicEnvelope")).
				Response(400, "Invalid request", ref("ErrorResponse")).Build(),
			"put": op("Bulk update topics", "Reports", true).
				Path("id", "integer", true, "Project ID").
				JSONBody("body", true, ref("BulkUpdateTopicsRequest")).
				Response(200, "Topics updated", ref("MessageResponse")).
				Response(400, "Invalid request", ref("ErrorResponse")).Build(),
		}),
		"/report/subtopic": pathItem("post", op("Create subtopic", "Reports", true).
			JSONBody("body", true, ref("CreateSubTopicRequest")).
			Response(201, "Subtopic", ref("SubTopicEnvelope")).
			Response(400, "Invalid request", ref("ErrorResponse"))),
		"/report/subtopic/{id}": pathItem("delete", op("Delete subtopic", "Reports", true).
			Path("id", "integer", true, "Subtopic ID").
			Response(200, "Subtopic deleted", ref("MessageResponse")).
			Response(403, "Forbidden", ref("ErrorResponse"))),
		"/report/project/{id}/generate-report": pathItem("post", op("Generate report", "Reports", true).
			Path("id", "integer", true, "Project ID").
			JSONBody("body", true, ref("GenerateReportRequest")).
			Response(201, "Report generation started", ref("ReportEnvelope")).
			Response(400, "Unable to generate report", ref("ErrorResponse"))),
		"/report/topic/{id}/subtopics": pathItem("put", op("Bulk update subtopics", "Reports", true).
			Path("id", "integer", true, "Topic ID").
			JSONBody("body", true, ref("BulkUpdateSubTopicsRequest")).
			Response(200, "Subtopics updated", ref("MessageResponse")).
			Response(400, "Invalid request", ref("ErrorResponse"))),
		"/report/topic/{id}/bulk-subtopics": pathItem("post", op("Bulk replace subtopics", "Reports", true).
			Path("id", "integer", true, "Topic ID").
			JSONBody("body", true, ref("BulkReplaceSubTopicsRequest")).
			Response(200, "Subtopics", ref("SubTopicsEnvelope")).
			Response(400, "Invalid request", ref("ErrorResponse"))),
		"/report/topic/{id}": pathItem("delete", op("Delete topic", "Reports", true).
			Path("id", "integer", true, "Topic ID").
			Response(200, "Topic deleted", ref("MessageResponse")).
			Response(403, "Forbidden", ref("ErrorResponse"))),
		"/report/project/{id}/assessment-requirements": pathItemMap(map[string]any{
			"get": op("List assessment requirements", "Reports", true).
				Path("id", "integer", true, "Project ID").
				Response(200, "Assessment requirements", ref("AssessmentRequirementsEnvelope")).
				Response(400, "Invalid project ID", ref("ErrorResponse")).Build(),
			"post": op("Create assessment requirement", "Reports", true).
				Path("id", "integer", true, "Project ID").
				JSONBody("body", true, ref("AssessmentRequirementRequest")).
				Response(201, "Assessment requirement", ref("AssessmentRequirementEnvelope")).
				Response(400, "Invalid request", ref("ErrorResponse")).Build(),
		}),
		"/report/assessment-requirement/{id}": pathItemMap(map[string]any{
			"patch": op("Update assessment requirement", "Reports", true).
				Path("id", "integer", true, "Requirement ID").
				JSONBody("body", true, ref("UpdateAssessmentRequirementRequest")).
				Response(200, "Assessment requirement", ref("AssessmentRequirementEnvelope")).
				Response(400, "Invalid request", ref("ErrorResponse")).Build(),
			"delete": op("Delete assessment requirement", "Reports", true).
				Path("id", "integer", true, "Requirement ID").
				Response(200, "Assessment requirement deleted", ref("MessageResponse")).
				Response(400, "Invalid requirement ID", ref("ErrorResponse")).Build(),
		}),
		"/report/settings": pathItemMap(map[string]any{
			"get": op("Get report settings", "Reports", true).
				Response(200, "Report settings", ref("ReportSettingsEnvelope")).
				Response(401, "Unauthorized", ref("ErrorResponse")).Build(),
			"post": op("Upsert report settings", "Reports", true).
				Consumes("multipart/form-data").
				Form("abn_number", "string", false, "ABN number").
				Form("acn_number", "string", false, "ACN number").
				Form("email", "string", false, "Email").
				Form("phone", "string", false, "Phone").
				Form("fax", "string", false, "Fax").
				Form("address", "string", false, "Address").
				Form("company_name", "string", false, "Company name").
				Form("website", "string", false, "Website").
				File("logo", false, "Logo image: jpeg, png, webp, or gif").
				Response(200, "Report settings", ref("ReportSettingsEnvelope")).
				Response(400, "Invalid request", ref("ErrorResponse")).Build(),
		}),
		"/report/project/{id}/assessment-requirements/bulk": pathItem("post", op("Bulk create assessment requirements", "Reports", true).
			Path("id", "integer", true, "Project ID").
			JSONBody("body", true, ref("BulkCreateAssessmentRequirementsInput")).
			Response(200, "Assessment requirements", ref("BulkAssessmentRequirementsEnvelope")).
			Response(400, "Invalid request", ref("ErrorResponse"))),
		"/report/project/{id}/topics/create-with-subtopics": pathItem("post", op("Create topic with subtopics", "Reports", true).
			Path("id", "integer", true, "Project ID").
			JSONBody("body", true, ref("CreateTopicWithSubTopicsRequest")).
			Response(201, "Topic", ref("TopicEnvelope")).
			Response(400, "Invalid request", ref("ErrorResponse"))),
		"/report/writing-style": pathItem("post", op("Generate writing style profile", "Reports", true).
			Consumes("multipart/form-data").
			File("files", true, "One or more source files").
			Response(200, "Writing style generated", ref("MessageResponse")).
			Response(400, "Invalid upload", ref("ErrorResponse"))),
		"/report/project/{id}/report": pathItem("get", op("Get generated report", "Reports", true).
			Path("id", "integer", true, "Project ID").
			Response(200, "Report", ref("ReportEnvelope")).
			Response(403, "Forbidden", ref("ErrorResponse")).
			Response(404, "Report not found", ref("ErrorResponse"))),
		"/report/uploads/{filename}": pathItem("get", op("Serve project upload", "Reports", true).
			Path("filename", "string", true, "Uploaded file name").
			Produces("application/octet-stream").
			Response(200, "Uploaded file", fileSchema()).
			Response(403, "Forbidden", ref("ErrorResponse")).
			Response(404, "File not found", ref("ErrorResponse"))),
		"/report/report-settings/logo": pathItem("get", op("Serve report logo", "Reports", true).
			Produces("image/*").
			Response(200, "Logo image", fileSchema()).
			Response(403, "Forbidden", ref("ErrorResponse")).
			Response(404, "Logo not found", ref("ErrorResponse"))),

		"/location/search": pathItem("get", op("Search locations", "Locations", true).
			Query("q", "string", true, "Search query, minimum 2 characters").
			Response(200, "Location autocomplete results", ref("LocationSearchResponse")).
			Response(400, "Missing query", ref("ErrorResponse"))),
		"/location/reverse": pathItem("get", op("Reverse geocode", "Locations", true).
			Query("lat", "number", true, "Latitude").
			Query("lng", "number", true, "Longitude").
			Response(200, "Reverse geocode result", ref("LocationReverseResponse")).
			Response(400, "Invalid coordinates", ref("ErrorResponse"))),
	}
}

func buildDefinitions() map[string]any {
	return map[string]any{
		"ErrorResponse":                         schema("object", prop("error", str())),
		"MessageResponse":                       schema("object", prop("message", str())),
		"LoginRequest":                          schema("object", required("email", "password"), prop("email", strExample("user@example.com")), prop("password", strExample("StrongPassword123!"))),
		"RegisterRequest":                       schema("object", required("company_name", "email", "full_name", "password", "phone_number"), prop("company_name", str()), prop("email", str()), prop("full_name", str()), prop("password", str()), prop("phone_number", str()), prop("accepted_terms", boolSchema()), prop("geotech_report", boolSchema()), prop("pdf_annotator", boolSchema())),
		"ForgotPasswordRequest":                 schema("object", required("email"), prop("email", strExample("user@example.com"))),
		"ResetPasswordRequest":                  schema("object", required("password"), prop("password", strExample("NewStrongPassword123!"))),
		"ChangePasswordRequest":                 schema("object", required("current_password", "new_password"), prop("current_password", str()), prop("new_password", str())),
		"LoginUser":                             schema("object", prop("id", uintSchema()), prop("email", str()), prop("is_active", boolSchema())),
		"LoginEnvelope":                         schema("object", prop("token", str()), prop("user", ref("LoginUser"))),
		"MeEnvelope":                            schema("object", prop("user", schema("object", prop("id", uintSchema()), prop("email", str()), prop("full_name", str()), prop("phone_number", str()), prop("company_name", str()), prop("credits", intSchema()), prop("created_at", str())))),
		"CreateCheckoutRequest":                 schema("object", required("credit_amount"), prop("credit_amount", intSchema())),
		"CheckoutResponse":                      schema("object", prop("checkout_url", str())),
		"CreateBlogRequest":                     schema("object", required("title", "description"), prop("title", str()), prop("description", str()), prop("tags", array(str()))),
		"BlogImageResponse":                     schema("object", prop("id", uintSchema()), prop("file_name", str()), prop("url", str())),
		"TagResponse":                           schema("object", prop("id", uintSchema()), prop("title", str())),
		"BlogResponse":                          schema("object", prop("id", uintSchema()), prop("title", str()), prop("slug", str()), prop("description", str()), prop("images", array(ref("BlogImageResponse"))), prop("tags", array(ref("TagResponse"))), prop("created_at", str()), prop("updated_at", str())),
		"BlogEnvelope":                          schema("object", prop("blog", ref("BlogResponse"))),
		"BlogsEnvelope":                         schema("object", prop("blogs", array(ref("BlogResponse")))),
		"CreditAdjustmentRequest":               schema("object", required("amount"), prop("amount", intSchema()), prop("reason", str())),
		"AdminUserResponse":                     schema("object", prop("id", uintSchema()), prop("email", str()), prop("full_name", str()), prop("phone_number", str()), prop("is_active", boolSchema()), prop("role", str()), prop("is_admin", boolSchema()), prop("credits", intSchema()), prop("company_id", uintSchema()), prop("company_name", str()), prop("created_at", str()), prop("project_ids", array(uintSchema()))),
		"AdminUsersPage":                        pagination(ref("AdminUserResponse")),
		"AdminCreditEnvelope":                   schema("object", prop("user", schema("object", prop("id", uintSchema()), prop("email", str()), prop("credits", intSchema()), prop("is_admin", boolSchema()), prop("role", str()), prop("is_active", boolSchema()), prop("company_id", uintSchema())))),
		"FolderRequest":                         schema("object", required("name", "domain"), prop("name", str()), prop("domain", str())),
		"FolderResponse":                        schema("object", prop("id", uintSchema()), prop("name", str()), prop("domain", str())),
		"FileResponse":                          schema("object", prop("id", uintSchema()), prop("name", str()), prop("system", str()), prop("asset", str()), prop("path", str()), prop("output", str())),
		"PaginationResponse":                    schema("object", prop("data", array(schema("object"))), prop("page", intSchema()), prop("limit", intSchema()), prop("total", intSchema()), prop("total_pages", intSchema())),
		"UpdateProjectInput":                    schema("object", prop("client_name", str()), prop("project_address", str()), prop("proposed_development", str()), prop("observation_narrative", str()), prop("compliance_status", boolSchema()), prop("deviation_reason", str()), prop("methodology", str()), prop("site_description", str()), prop("site_inspection_date", str()), prop("site_image_info", str()), prop("proposal_text_context", str())),
		"Project":                               schema("object", prop("ID", uintSchema()), prop("OwnerID", uintSchema()), prop("ClientName", str()), prop("ProjectAddress", str()), prop("StreetName", str()), prop("Latitude", numSchema()), prop("Longitude", numSchema()), prop("PlaceID", str()), prop("ProposedDevelopment", str()), prop("ComplianceStatus", boolSchema())),
		"ProjectsEnvelope":                      schema("object", prop("projects", array(ref("Project")))),
		"ProjectEnvelope":                       schema("object", prop("message", str()), prop("project", ref("Project"))),
		"ReportTopic":                           schema("object", prop("ID", uintSchema()), prop("ProjectID", uintSchema()), prop("Title", str()), prop("Order", intSchema()), prop("IsSelected", boolSchema()), prop("IsCustom", boolSchema()), prop("SubTopics", array(ref("SubTopic")))),
		"SubTopic":                              schema("object", prop("ID", uintSchema()), prop("TopicID", uintSchema()), prop("Title", str()), prop("Order", intSchema())),
		"TopicsEnvelope":                        schema("object", prop("topics", array(ref("ReportTopic")))),
		"TopicEnvelope":                         schema("object", prop("topic", ref("ReportTopic"))),
		"SubTopicEnvelope":                      schema("object", prop("subtopic", ref("SubTopic"))),
		"SubTopicsEnvelope":                     schema("object", prop("subtopics", array(ref("SubTopic")))),
		"CreateTopicRequest":                    schema("object", required("title"), prop("title", str()), prop("order", intSchema())),
		"BulkUpdateTopicItem":                   schema("object", prop("id", uintSchema()), prop("title", str()), prop("order", intSchema()), prop("is_selected", boolSchema())),
		"BulkUpdateTopicsRequest":               schema("object", required("topics"), prop("topics", array(ref("BulkUpdateTopicItem")))),
		"CreateSubTopicRequest":                 schema("object", required("topic_id", "title"), prop("topic_id", uintSchema()), prop("title", str()), prop("order", intSchema())),
		"GenerateReportRequest":                 schema("object", required("title"), prop("title", str())),
		"BulkUpdateSubTopicItem":                schema("object", prop("id", uintSchema()), prop("title", str()), prop("order", intSchema())),
		"BulkUpdateSubTopicsRequest":            schema("object", required("subtopics"), prop("subtopics", array(ref("BulkUpdateSubTopicItem")))),
		"BulkCreateSubTopicItem":                schema("object", prop("title", str()), prop("order", intSchema())),
		"BulkReplaceSubTopicsRequest":           schema("object", required("subtopics"), prop("subtopics", array(ref("BulkCreateSubTopicItem")))),
		"Report":                                schema("object", prop("ID", uintSchema()), prop("ProjectID", uintSchema()), prop("Title", str()), prop("Status", str()), prop("Sections", array(schema("object")))),
		"ReportEnvelope":                        schema("object", prop("message", str()), prop("report", ref("Report"))),
		"AssessmentRequirement":                 schema("object", prop("ID", uintSchema()), prop("ProjectID", uintSchema()), prop("Title", str()), prop("Description", str())),
		"AssessmentRequirementRequest":          schema("object", required("title", "description"), prop("title", str()), prop("description", str())),
		"UpdateAssessmentRequirementRequest":    schema("object", prop("title", str()), prop("description", str())),
		"AssessmentRequirementEnvelope":         schema("object", prop("assessment_requirement", ref("AssessmentRequirement"))),
		"AssessmentRequirementsEnvelope":        schema("object", prop("assessment_requirements", array(ref("AssessmentRequirement")))),
		"BulkCreateAssessmentRequirementItem":   schema("object", required("title"), prop("title", str()), prop("description", str())),
		"BulkCreateAssessmentRequirementsInput": schema("object", required("requirements"), prop("requirements", array(ref("BulkCreateAssessmentRequirementItem")))),
		"BulkAssessmentRequirementsEnvelope":    schema("object", prop("requirements", array(ref("AssessmentRequirement")))),
		"ReportSettings":                        schema("object", prop("ID", uintSchema()), prop("abn_number", str()), prop("acn_number", str()), prop("email", str()), prop("phone", str()), prop("fax", str()), prop("address", str()), prop("company_name", str()), prop("website", str()), prop("logo_path", str())),
		"ReportSettingsRequest":                 schema("object", prop("abn_number", str()), prop("acn_number", str()), prop("email", str()), prop("phone", str()), prop("fax", str()), prop("address", str()), prop("company_name", str()), prop("website", str())),
		"ReportSettingsEnvelope":                schema("object", prop("exists", boolSchema()), prop("settings", ref("ReportSettings"))),
		"CreateTopicWithSubTopicsRequest":       schema("object", required("title"), prop("title", str()), prop("order", intSchema()), prop("sub_topics", array(ref("BulkCreateSubTopicItem")))),
		"LocationSearchResponse":                schema("object", prop("results", array(schema("object")))),
		"LocationReverseResponse":               schema("object", prop("result", schema("object"))),
	}
}

type operation struct {
	data map[string]any
}

func op(summary, tag string, secure bool) *operation {
	o := &operation{data: map[string]any{
		"summary":     summary,
		"tags":        []string{tag},
		"produces":    []string{"application/json"},
		"responses":   map[string]any{},
		"parameters":  []any{},
		"description": summary,
	}}
	if secure {
		o.data["security"] = []map[string][]string{{"BearerAuth": []string{}}}
	}
	return o
}

func (o *operation) Build() map[string]any {
	return o.data
}

func (o *operation) Consumes(values ...string) *operation {
	o.data["consumes"] = values
	return o
}

func (o *operation) Produces(values ...string) *operation {
	o.data["produces"] = values
	return o
}

func (o *operation) Response(code int, description string, body any) *operation {
	response := map[string]any{"description": description}
	if body != nil {
		response["schema"] = body
	}
	o.data["responses"].(map[string]any)[itoa(code)] = response
	return o
}

func (o *operation) JSONBody(name string, required bool, body any) *operation {
	o.param(map[string]any{"name": name, "in": "body", "required": required, "schema": body})
	o.Consumes("application/json")
	return o
}

func (o *operation) Path(name, typ string, required bool, description string) *operation {
	return o.param(parameter(name, "path", typ, required, description))
}

func (o *operation) Query(name, typ string, required bool, description string) *operation {
	return o.param(parameter(name, "query", typ, required, description))
}

func (o *operation) Header(name, typ string, required bool, description string) *operation {
	return o.param(parameter(name, "header", typ, required, description))
}

func (o *operation) Form(name, typ string, required bool, description string) *operation {
	return o.param(parameter(name, "formData", typ, required, description))
}

func (o *operation) File(name string, required bool, description string) *operation {
	return o.param(parameter(name, "formData", "file", required, description))
}

func (o *operation) param(p map[string]any) *operation {
	o.data["parameters"] = append(o.data["parameters"].([]any), p)
	return o
}

func pathItem(method string, operation *operation) map[string]any {
	return map[string]any{method: operation.Build()}
}

func pathItemMap(value map[string]any) map[string]any {
	return value
}

func parameter(name, in, typ string, required bool, description string) map[string]any {
	p := map[string]any{"name": name, "in": in, "required": required, "description": description, "type": typ}
	if typ == "integer" {
		p["format"] = "int64"
	}
	if typ == "number" {
		p["format"] = "double"
	}
	return p
}

func ref(name string) map[string]any {
	return map[string]any{"$ref": "#/definitions/" + name}
}

func fileSchema() map[string]any {
	return map[string]any{"type": "file"}
}

func schema(typ string, parts ...map[string]any) map[string]any {
	s := map[string]any{"type": typ}
	props := map[string]any{}
	for _, part := range parts {
		for key, value := range part {
			if key == "required" {
				s[key] = value
				continue
			}
			props[key] = value
		}
	}
	if len(props) > 0 {
		s["properties"] = props
	}
	return s
}

func prop(name string, value any) map[string]any {
	return map[string]any{name: value}
}

func required(names ...string) map[string]any {
	return map[string]any{"required": names}
}

func str() map[string]any {
	return map[string]any{"type": "string"}
}

func strExample(example string) map[string]any {
	return map[string]any{"type": "string", "example": example}
}

func boolSchema() map[string]any {
	return map[string]any{"type": "boolean"}
}

func intSchema() map[string]any {
	return map[string]any{"type": "integer", "format": "int64"}
}

func uintSchema() map[string]any {
	return map[string]any{"type": "integer", "format": "uint64"}
}

func numSchema() map[string]any {
	return map[string]any{"type": "number", "format": "double"}
}

func array(items any) map[string]any {
	return map[string]any{"type": "array", "items": items}
}

func pagination(item any) map[string]any {
	return schema("object", prop("data", array(item)), prop("page", intSchema()), prop("limit", intSchema()), prop("total", intSchema()), prop("total_pages", intSchema()))
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	buf := [20]byte{}
	i := len(buf)
	for n > 0 {
		i--
		buf[i] = byte('0' + n%10)
		n /= 10
	}
	return string(buf[i:])
}
