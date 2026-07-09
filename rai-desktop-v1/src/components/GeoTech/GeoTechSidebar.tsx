// import { Button } from "@/components/ui/button";
// import { HelpCircle, MessageSquare } from "lucide-react";

import { FolderKanban, Settings, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface SidebarItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

interface GeoTechSidebarProps {
  items: SidebarItem[];
  activeStep: string;
  onStepChange: (stepId: string) => void;
  isOpen: boolean;
  onClose: () => void;
  highestReachedIndex?: number;
}

export default function GeoTechSidebar({
  items,
  activeStep,
  onStepChange,
  isOpen,
  onClose,
  highestReachedIndex = 0,
}: GeoTechSidebarProps) {
  const navigate = useNavigate();
  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <div
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-gray-700 bg-background transition-transform duration-300 ease-in-out md:static md:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="flex items-center justify-between p-4 md:hidden border-b border-gray-700 mb-2">
          <span className="font-bold text-foreground mx-2">Menu</span>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="rounded-full"
          >
            <X className="h-5 w-5 text-muted-foreground" />
          </Button>
        </div>
        {/* Top Section - Navigation Items */}
        <div className="flex-1 overflow-y-auto p-4">
          <nav className="space-y-2">
            {items.map((item, index) => {
              const isDisabled = index > highestReachedIndex;
              return (
                <button
                  key={item.id}
                  disabled={isDisabled}
                  onClick={() => {
                    if (!isDisabled) {
                      onStepChange(item.id);
                      onClose();
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-all ${activeStep === item.id ?
                    "bg-foreground text-background"
                    : isDisabled ?
                      "text-muted-foreground/30 cursor-not-allowed"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground cursor-pointer"
                    }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
        <div className="border-t border-gray-700 p-4 space-y-2">
          <button
            onClick={() => {
              navigate("/geotech-projects");
              if (onClose) onClose();
            }}
            className="flex w-full cursor-pointer items-center gap-2 px-4 py-2 text-sm text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/60 transition-all"
          >
            <FolderKanban className="h-4 w-4" />
            <span>Get Projects</span>
          </button>
          <button
            onClick={() => {
              navigate("/report-settings");
              if (onClose) onClose();
            }}
            className="flex w-full cursor-pointer items-center gap-2 px-4 py-2 text-sm text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/60 transition-all"
          >
            <Settings className="h-4 w-4" />
            <span>Report Settings</span>
          </button>
        </div>
      </div>
    </>
  );
}
