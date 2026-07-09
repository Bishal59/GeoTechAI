import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, CheckCircle2 } from "lucide-react";
import { AssessmentItem } from "@/pages/GeoTechReport";

export default function AssessmentRequirementsStep({
  assessments,
  setAssessments,
  onDelete,
}: {
  assessments: AssessmentItem[];
  setAssessments: (newAssessments: AssessmentItem[]) => void;
  onDelete?: (id?: number) => void;
}) {
  const handleUpdate = (
    index: number,
    key: keyof AssessmentItem,
    value: string,
  ) => {
    const updated = [...assessments];
    updated[index] = { ...updated[index], [key]: value };
    setAssessments(updated);
  };

  const handleRemove = (index: number) => {
    const item = assessments[index];
    if (item.ID && onDelete) {
      onDelete(item.ID);
    }
    const updated = assessments.filter((_, i) => i !== index);
    setAssessments(updated);
  };

  const handleAdd = () => {
    setAssessments([...assessments, { Title: "", Description: "" }]);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-foreground font-semibold text-sm">STEP 04</p>
        <h1 className="text-3xl font-bold mt-2">Assessment Requirements</h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          Review, modify, or add assessment requirements generated from your
          project details. These will govern structural compliance.
        </p>
      </div>

      <div className="space-y-4">
        {assessments.length === 0 && (
          <div className="text-center py-12 text-muted-foreground bg-muted/10 border border-dashed border-gray-700 rounded-xl">
            No assessment requirements found. Add one manually.
          </div>
        )}

        {assessments.map((item, index) => (
          <div
            key={item.ID || `new-${index}`}
            className="bg-background border border-gray-700 rounded-xl p-6 shadow-sm flex flex-col gap-4 relative animate-in fade-in slide-in-from-bottom-2"
          >
            <div className="absolute top-4 right-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleRemove(index)}
                className="text-muted-foreground hover:text-red-500"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex items-start gap-4 pr-8">
              <div className="mt-1 bg-blue-500/10 p-2 rounded-lg shrink-0">
                <CheckCircle2 className="w-5 h-5 text-blue-500" />
              </div>
              <div className="flex-1 space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Title
                  </label>
                  <Input
                    value={item.Title}
                    onChange={(e) =>
                      handleUpdate(index, "Title", e.target.value)
                    }
                    className="bg-muted/20 border-gray-700 focus-visible:ring-blue-500 font-medium"
                    placeholder="e.g., Structural Design Analysis"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Description
                  </label>
                  <textarea
                    value={item.Description}
                    onChange={(e) =>
                      handleUpdate(index, "Description", e.target.value)
                    }
                    className="w-full min-h-[80px] p-3 rounded-lg bg-muted/20 border border-gray-700 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
                    placeholder="Explain the technical scope and objective..."
                  />
                </div>
              </div>
            </div>
          </div>
        ))}

        <Button
          onClick={handleAdd}
          variant="outline"
          className="w-full border-dashed border-gray-600 bg-muted/10 hover:bg-muted/20 py-8 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <Plus className="w-5 h-5 mr-2" /> Add Assessment Requirement
        </Button>
      </div>
    </div>
  );
}
