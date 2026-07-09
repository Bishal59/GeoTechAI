import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import DROPDOWN_OPTIONS from "@/constants/dropdown-options";

interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate?: (data: {
    name: string;
    taskType: string;
    fileName: string;
    domain: string;
    system: string;
    asset: string;
  }) => void;
  mode?: "create" | "upload";
  existingDomain?: string;
}

export default function CreateProjectDialog({
  open,
  onOpenChange,
  onCreate,
  mode = "create",
  existingDomain = "",
}: CreateProjectDialogProps) {
  const [projectName, setProjectName] = useState("");
  const [taskType, setTaskType] = useState("");
  const [domain, setDomain] = useState("");
  const [fileName, setFileName] = useState("");
  const [system, setSystem] = useState("");
  const [asset, setAsset] = useState("");

  // Update domain when existingDomain prop changes
  useEffect(() => {
    if (existingDomain) {
      setDomain(existingDomain);
    }
  }, [existingDomain]);

  // Get domain list from DROPDOWN_OPTIONS
  const domainList = Object.keys(DROPDOWN_OPTIONS);

  // Get system list based on selected domain
  const systemList = domain
    ? Object.keys(
        DROPDOWN_OPTIONS[domain as keyof typeof DROPDOWN_OPTIONS] || {},
      )
    : [];

  // Get asset list based on selected domain and system
  const systemsForDomain = domain
    ? DROPDOWN_OPTIONS[domain as keyof typeof DROPDOWN_OPTIONS]
    : undefined;

  const assetList =
    domain && system
      ? (systemsForDomain as Record<string, string[]>)?.[system] || []
      : [];

  const handleSubmit = () => {
    // Validation based on mode
    if (mode === "create" && !projectName.trim()) return;
    if (mode === "upload" && !system) return;

    if (onCreate) {
      onCreate({
        name: projectName,
        taskType,
        domain,
        fileName,
        system,
        asset,
      });
    }

    onOpenChange(false);
  };

  const handleCancel = () => {
    setProjectName("");
    setTaskType("");
    setDomain("");
    setSystem("");
    setAsset("");
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          handleCancel();
        }
        onOpenChange(isOpen);
      }}
    >
      <DialogContent className="rounded-xl border-gray-500 bg-black sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Create New Project" : "Upload Resource"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Enter project details to get started."
              : "Select system and asset for your resource."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* CREATE MODE: Show Project Name, Task Type, Domain */}
          {mode === "create" && (
            <>
              {/* Project Name */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Project Name</label>
                <Input
                  placeholder="Enter project name..."
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Domain</label>
                <Select
                  value={domain}
                  onValueChange={(value) => {
                    setDomain(value);
                    setSystem("");
                    setAsset("");
                  }}
                >
                  <SelectTrigger className="border-gray-500">
                    <SelectValue placeholder="Select domain" />
                  </SelectTrigger>
                  <SelectContent className="border-gray-500 bg-black">
                    {domainList.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {mode === "upload" && (
            <>
              {/* Project Name */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Name</label>
                <Input
                  placeholder="Enter project name..."
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                />
              </div>
              {/* System */}
              <div className="space-y-2">
                <label className="text-sm font-medium">System</label>
                <Select
                  disabled={!domain}
                  value={system}
                  onValueChange={(value) => {
                    setSystem(value);
                    setAsset("");
                  }}
                >
                  <SelectTrigger className="border-gray-500">
                    <SelectValue placeholder="Select system" />
                  </SelectTrigger>
                  <SelectContent className="border-gray-500 bg-black">
                    {systemList.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Asset</label>
                <Select
                  disabled={!system}
                  value={asset}
                  onValueChange={setAsset}
                >
                  <SelectTrigger className="border-gray-500">
                    <SelectValue placeholder="Select asset" />
                  </SelectTrigger>
                  <SelectContent className="border-gray-500 bg-black">
                    {assetList.map((a) => (
                      <SelectItem key={a} value={a}>
                        {a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            Cancel
          </Button>
          <Button
            className="cursor-pointer bg-blue-700 text-white hover:bg-blue-800"
            onClick={handleSubmit}
            disabled={
              mode === "create"
                ? !projectName.trim() || !domain
                : !system
            } 
          >
            {mode === "create" ? "Create Project" : "Upload Resource"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
