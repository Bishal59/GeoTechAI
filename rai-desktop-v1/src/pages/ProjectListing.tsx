import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import {
  LayoutGrid,
  FileText,
} from "lucide-react";

export default function Dashboard() {
  const navigate = useNavigate();
  const { geotechReport, pdfAnnotator } = useAuth();

  useEffect(() => {
    if (geotechReport && !pdfAnnotator) {
      navigate("/geotech-report", { replace: true });
    } else if (pdfAnnotator && !geotechReport) {
      navigate("/pdf-annotator", { replace: true });
    }
  }, [geotechReport, pdfAnnotator, navigate]);

  return (
    <div className="flex-1 overflow-auto p-4 md:p-6">
      <div className="flex flex-1 flex-col items-center justify-center pb-20 mt-12 md:mt-24">
        <h2 className="mb-8 text-3xl font-bold tracking-tight text-white">
          Select a Tool
        </h2>
        <div className="grid w-full max-w-4xl grid-cols-1 gap-8 sm:grid-cols-2">
          <div
            className="group relative flex cursor-pointer flex-col items-center overflow-hidden rounded-xl border border-gray-700 bg-card p-8 text-center transition-all hover:border-primary hover:shadow-lg"
            onClick={() => navigate("/pdf-annotator")}
          >
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform group-hover:scale-110">
              <LayoutGrid className="h-10 w-10" />
            </div>
            {/* <h3 className="mb-3 text-2xl font-semibold text-white">PDF Annotator</h3> */}
            <p className="text-muted-foreground">
              View and manage your PDF annotation projects
            </p>
          </div>

          <div
            className="group relative flex cursor-pointer flex-col items-center overflow-hidden rounded-xl border border-gray-700 bg-card p-8 text-center transition-all hover:border-primary hover:shadow-lg"
            onClick={() => navigate("/geotech-report")}
          >
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform group-hover:scale-110">
              <FileText className="h-10 w-10" />
            </div>
            <h3 className="mb-3 text-2xl font-semibold text-white">Geotech Report</h3>
            <p className="text-muted-foreground">
              Generate and manage comprehensive geotechnical reports
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
