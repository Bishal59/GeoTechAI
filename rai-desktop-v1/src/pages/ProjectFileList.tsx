import { Button } from "@/components/ui/button";
import { useParams, useNavigate } from "react-router-dom";
import {
  Brain,
  LayoutGrid,
  Plus,
  FileText,
  File,
  ArrowLeft,
  Menu,
} from "lucide-react";
import { useEffect, useState } from "react";
import { pickPdfPath } from "@/utils/pdfIO";
import { useStoreActions } from "@/store/hooks";
import CreateProjectDialog from "@/components/create-task-dialog";
import { projectAPI } from "@/api/endpoints/authApi";

interface NavItemProps {
  icon: React.ReactNode;
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}

function NavItem({ icon, children, active = false, onClick }: NavItemProps) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${active ?
        "bg-muted text-foreground"
        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        }`}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}

interface FileCardProps {
  id: number;
  name: string;
  path: string;
  metadata: string;
  onClick: (id: number, path: string) => void;
}

function FileCard({ id, name, path, metadata, onClick }: FileCardProps) {
  return (
    <div
      className="group relative block cursor-pointer overflow-hidden rounded-lg border border-gray-700 transition hover:shadow"
      onClick={() => onClick(id, path)}
      role="button"
      tabIndex={0}
    >
      <div className="p-4">
        <div className="mb-2 flex items-center gap-2">
          <FileText className="h-5 w-5 text-muted-foreground" />
          <h3 className="font-medium">{name}</h3>
        </div>
        <p className="text-sm text-muted-foreground">{metadata}</p>
      </div>
    </div>
  );
}

function EmptyState({ onOpenDialog }: { onOpenDialog: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <File className="mb-4 h-20 w-20 text-muted-foreground" />
      <h2 className="mb-2 text-xl font-semibold">No Resources Attached</h2>
      <p className="mb-6 text-muted-foreground">
        You have not uploaded any Resources yet. Upload a resource and add your
        PDF drawing
      </p>
      <Button onClick={onOpenDialog} className="gap-2 bg-blue-700 text-white">
        <Plus className="h-4 w-4" />
        Upload Resource
      </Button>
    </div>
  );
}

export default function ProjectFileListing() {
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    const handleInsufficientCredits = () => {
      setIsDialogOpen(false);
    };
    window.addEventListener("insufficient-credits", handleInsufficientCredits);
    return () => {
      window.removeEventListener(
        "insufficient-credits",
        handleInsufficientCredits,
      );
    };
  }, []);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { getSingleProject, getPaginatedFilesByProject } = projectAPI;
  const { id } = useParams();
  interface FilesList {
    id: number;
    name: string;
    path: string;
    metadata: string;
    date: string;
  }
  interface ProjectData {
    id: number;
    name: string;
    domain: string;
  }
  // Static sample data
  const [files, setFiles] = useState<FilesList[]>([]);

  const [projectData, setProjectData] = useState<ProjectData | null>();

  const getProjectDetail = async () => {
    try {
      const response = await getSingleProject(id as string);
      setProjectData(response);
      const fileResponses = await getPaginatedFilesByProject(id as string);
      setFiles(fileResponses.data);
    } catch (e) {
      console.log(e);
    }
  };
  useEffect(() => {
    getProjectDetail();
  }, []);

  const handleFileClick = (id: number, path: string) => {
    const naviationUrl = "/pdf-viewer/" + id;
    addPath(path as string);
    console.log("Opening file:", naviationUrl);
    navigate(naviationUrl);
  };

  const addPath = useStoreActions((a) => a.addPath);
  const addFileDetails = useStoreActions((a) => a.addFileDetails);
  const handleOpenPdf = async (data: {
    name?: string;
    taskType?: string;
    fileName?: string;
    domain?: string;
    system: any;
    asset: any;
  }) => {
    const selectedPath = await pickPdfPath();
    if (!selectedPath) return;
    const payload = {
      id: id as string,
      name: data.fileName as string,
      system: data.system as string,
      asset: data.asset as string,
    };
    addFileDetails(payload);
    addPath(selectedPath as string);
    await navigate("/pdf-viewer");
  };

  return (
    <div className="flex flex-1 w-full overflow-hidden">
      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-50 flex w-64 transform flex-col border-r border-gray-700 bg-background transition-transform duration-200 ease-in-out md:relative md:translate-x-0 ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="cursor-pointer p-4" onClick={() => navigate("/")}>
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Brain className="h-6 w-6" />
            </div>
            <div>
              <span className="text-xl font-bold">Geotech AI</span>
              <div className="-mt-1 text-xs text-muted-foreground">
                Markup Assistant
              </div>
            </div>
          </div>
        </div>
        <nav className="space-y-1 px-2">
          <NavItem
            icon={<LayoutGrid className="h-4 w-4" />}
            active={activeView === "all"}
            onClick={() => setActiveView("all")}
          >
            All content
          </NavItem>
          <NavItem
            icon={<FileText className="h-4 w-4" />}
            active={activeView === "recent"}
            onClick={() => setActiveView("recent")}
          >
            Recent files
          </NavItem>
        </nav>
      </div>

      {/* Main content */}
      <div className="flex flex-1 flex-col">
        <div className="flex-1 overflow-auto p-4 md:p-6">
          <Button
            onClick={() => navigate("/pdf-annotator")}
            variant="default"
            className="mb-3 flex w-fit items-center justify-center rounded-full bg-black text-white shadow-md hover:bg-gray-800"
          >
            <ArrowLeft className="h-5 w-5 text-white mr-1" />
            All Projects
          </Button>
          <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 md:hidden p-0 h-8 w-8 hover:bg-zinc-900 text-gray-400 hover:text-white"
                onClick={() => setIsMobileMenuOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </Button>
              <div>
                <h2 className="text-xl font-semibold text-white">{projectData?.name}</h2>
                <p className="text-gray-400 text-sm">{projectData?.domain}</p>
              </div>
            </div>
            <Button
              className="w-full gap-2 bg-blue-700 text-white sm:w-auto"
              // onClick={handleOpenPdf}
              onClick={() => setIsDialogOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Upload Resource
            </Button>
          </div>
          {!files || files.length === 0 ?
            <EmptyState onOpenDialog={() => setIsDialogOpen(true)} />
            : <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {files.map((file) => (
                <FileCard
                  key={file.id}
                  id={file.id}
                  name={file.name}
                  path={file.path}
                  metadata={file.metadata}
                  onClick={handleFileClick}
                />
              ))}
            </div>
          }
        </div>
      </div>
      <CreateProjectDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        mode="upload" // NEW
        existingDomain={projectData?.domain}
        onCreate={(data) => handleOpenPdf(data)}
      />
    </div>
  );
}
