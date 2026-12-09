import React, { useRef } from "react";

export interface RevisionRow {
  statusCode: string;
  revision: string;
  author: string;
  reviewerName: string;
  reviewerSignature: string;
  approverName: string;
  approverSignature: string;
  date: string;
}

export interface DocumentControlData {
  projectName: string;
  documentTitle: string;
  projectNumber: string;
  fileName: string;
  revisions: RevisionRow[];
}

export interface CompanySettings {
  CompanyName?: string;
  company_name?: string;
  ABNNumber?: string;
  abn_number?: string;
  ACNNumber?: string;
  acn_number?: string;
  Email?: string;
  email?: string;
  Phone?: string;
  phone?: string;
  Fax?: string;
  fax?: string;
  Address?: string;
  address?: string;
  Website?: string;
  website?: string;
}

export const defaultDocumentControlData: DocumentControlData = {
  projectName: "",
  documentTitle: "",
  projectNumber: "",
  fileName: "",
  revisions: Array(1)
    .fill(null)
    .map((_, i) => ({
      statusCode: i === 0 ? "S3" : "",
      revision: "",
      author: "",
      reviewerName: "",
      reviewerSignature: "",
      approverName: "",
      approverSignature: "",
      date: "",
    })),
};

interface DocumentControlPageProps {
  data: DocumentControlData;
  onChange: (data: DocumentControlData) => void;
  companySettings?: CompanySettings;
  isPrintMode?: boolean;
}

// Thin editable field — renders a plain contentEditable span
function EditableField({
  value,
  onChange,
  className,
  style,
  placeholder,
  tag = "span",
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  tag?: keyof React.JSX.IntrinsicElements;
}) {
  const ref = useRef<HTMLElement>(null);

  const handleBlur = () => {
    if (ref.current) onChange(ref.current.innerText);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      (e.target as HTMLElement).blur();
    }
  };

  const Component = tag as any;

  return (
    <Component
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      data-placeholder={placeholder}
      className={className}
      style={{ ...style, outline: "none" }}
      dangerouslySetInnerHTML={{ __html: value }}
    />
  );
}

export function DocumentControlPage({
  data,
  onChange,
  companySettings,
}: DocumentControlPageProps) {
  const updateField = (
    field: keyof Omit<DocumentControlData, "revisions">,
    value: string,
  ) => {
    onChange({ ...data, [field]: value });
  };

  const updateRevision = (
    index: number,
    field: keyof RevisionRow,
    value: string,
  ) => {
    const newRevisions = [...data.revisions];
    newRevisions[index] = { ...newRevisions[index], [field]: value };
    onChange({ ...data, revisions: newRevisions });
  };

  const companyName =
    companySettings?.company_name || companySettings?.CompanyName || "";
  const abn = companySettings?.abn_number || companySettings?.ABNNumber || "";
  const acn = companySettings?.acn_number || companySettings?.ACNNumber || "";
  const address = companySettings?.address || companySettings?.Address || "";
  const phone = companySettings?.phone || companySettings?.Phone || "";
  const fax = companySettings?.fax || companySettings?.Fax || "";
  const email = companySettings?.email || companySettings?.Email || "";
  const website = companySettings?.website || companySettings?.Website || "";

  return (
    <div
      className="w-full flex flex-col bg-white px-8 py-12"
      style={{ minHeight: "100%", fontFamily: "Arial, sans-serif" }}
    >
      <style>{`
        .doc-control-table {
          width: 100%;
          border-collapse: collapse;
          border: 1px solid #000;
          font-size: 11px;
        }
        .doc-control-table td, .doc-control-table th {
          border: 1px solid #000;
          padding: 4px 8px;
          vertical-align: middle;
        }
        .doc-control-label {
          background-color: #000;
          color: #fff;
          font-weight: bold;
          width: 120px;
        }
        .doc-control-header-cell {
          background-color: #000;
          color: #fff;
          font-weight: bold;
          text-align: center;
        }
        .doc-editable {
          min-height: 1.2em;
          display: block;
        }
        .doc-editable:hover {
          background-color: rgba(0, 0, 0, 0.05);
        }
        @media print {
          .doc-editable:hover { background-color: transparent; }
        }
      `}</style>

      {/* Main Document Info Table */}
      <table className="doc-control-table mb-0 border-b-0">
        <tbody>
          <tr>
            <td className="">Project name</td>
            <td>
              <EditableField
                value={data.projectName}
                onChange={(v) => updateField("projectName", v)}
                className="doc-editable"
              />
            </td>
          </tr>
          <tr>
            <td className="">Document title</td>
            <td>
              <EditableField
                value={data.documentTitle}
                onChange={(v) => updateField("documentTitle", v)}
                className="doc-editable"
              />
            </td>
          </tr>
          <tr>
            <td className="">Project number</td>
            <td>
              <EditableField
                value={data.projectNumber}
                onChange={(v) => updateField("projectNumber", v)}
                className="doc-editable"
              />
            </td>
          </tr>
          <tr>
            <td className="">File name</td>
            <td>
              <EditableField
                value={data.fileName}
                onChange={(v) => updateField("fileName", v)}
                className="doc-editable"
              />
            </td>
          </tr>
        </tbody>
      </table>

      {/* Revision Table */}
      <table className="doc-control-table flex-grow border-t-0">
        <thead>
          <tr>
            <th rowSpan={2} className="" style={{ width: "80px" }}>
              Status Code
            </th>
            <th rowSpan={2} className="" style={{ width: "70px" }}>
              Revision
            </th>
            <th rowSpan={2} className="text-left">
              Author
            </th>
            <th colSpan={2} className="text-left">
              Reviewer
            </th>
            <th colSpan={3} className="text-left">
              Approved for issue
            </th>
          </tr>
          <tr>
            <th className="text-left" style={{ width: "120px" }}>
              Name
            </th>
            <th className=" text-left" style={{ width: "100px" }}>
              Signature
            </th>
            <th className="text-left" style={{ width: "120px" }}>
              Name
            </th>
            <th className=" text-left" style={{ width: "100px" }}>
              Signature
            </th>
            <th className="text-left" style={{ width: "90px" }}>
              Date
            </th>
          </tr>
        </thead>
        <tbody>
          {data.revisions.map((rev: RevisionRow, idx: number) => (
            <tr key={idx}>
              <td className="text-center font-bold">
                <EditableField
                  value={rev.statusCode}
                  onChange={(v) => updateRevision(idx, "statusCode", v)}
                  className="doc-editable"
                />
              </td>
              <td>
                <EditableField
                  value={rev.revision}
                  onChange={(v) => updateRevision(idx, "revision", v)}
                  className="doc-editable text-center"
                />
              </td>
              <td>
                <EditableField
                  value={rev.author}
                  onChange={(v) => updateRevision(idx, "author", v)}
                  className="doc-editable whitespace-pre-wrap"
                />
              </td>
              <td>
                <EditableField
                  value={rev.reviewerName}
                  onChange={(v) => updateRevision(idx, "reviewerName", v)}
                  className="doc-editable whitespace-pre-wrap"
                />
              </td>
              <td>
                <EditableField
                  value={rev.reviewerSignature}
                  onChange={(v) => updateRevision(idx, "reviewerSignature", v)}
                  className="doc-editable"
                />
              </td>
              <td>
                <EditableField
                  value={rev.approverName}
                  onChange={(v) => updateRevision(idx, "approverName", v)}
                  className="doc-editable whitespace-pre-wrap"
                />
              </td>
              <td>
                <EditableField
                  value={rev.approverSignature}
                  onChange={(v) => updateRevision(idx, "approverSignature", v)}
                  className="doc-editable"
                />
              </td>
              <td>
                <EditableField
                  value={rev.date}
                  onChange={(v) => updateRevision(idx, "date", v)}
                  className="doc-editable text-center"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Footer Section */}
      <div className="mt-auto pt-12 pb-8 text-[11px] leading-relaxed">
        <div className="font-bold mb-1">
          {companyName} | PAN {abn} | Registration No. {acn}
        </div>
        {address &&
          address
            .split("\n")
            .map((line: string, i: number) => <div key={i}>{line}</div>)}
        <div className="flex flex-wrap gap-x-2 mt-1 text-[12px]">
          <span>
            <span className="font-bold">T</span> {phone}
          </span>
          <span>|</span>
          <span>
            <span className="font-bold">F</span> {fax}
          </span>
          <span>|</span>
          <span>
            <span className="font-bold">E</span> {email}
          </span>
          <span>|</span>
          <span className="font-bold">{website}</span>
        </div>

        <div className="mt-4 italic">© {companyName.split(" ")[0]} {new Date().getFullYear()}</div>

        <div className="mt-4 max-w-[600px] text-[12px] text-gray-600">
          This document is and shall remain the property of {companyName}. The
          document may only be used for the purpose for which it was
          commissioned and in accordance with the Terms of Engagement for the
          commission. Unauthorised use of this document in any form whatsoever
          is prohibited.
        </div>
      </div>
    </div>
  );
}
