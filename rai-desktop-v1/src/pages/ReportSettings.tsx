import { useEffect, useState, useRef } from "react";
import {
  Menu,
  Save,
  ArrowLeft,
  LayoutGrid,
  FileText,
  Map,
  ListTodo,
  Zap,
  Upload,
  Trash2,
  Image as ImageIcon,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import FetchClient from "@/api/utils/FetchClient";
import { useNavigate } from "react-router-dom";
import GeoTechSidebar from "@/components/GeoTech/GeoTechSidebar";
import { useToast } from "@/hooks/use-toast";

const apiClient = FetchClient.create();

const GEOTECH_STEPS = [
  {
    id: "project-info",
    label: "Project Info",
    icon: <LayoutGrid className="h-5 w-5" />,
  },
  {
    id: "proposed-dev",
    label: "Proposed Development",
    icon: <FileText className="h-5 w-5" />,
  },
  { id: "field-work", label: "Field Work", icon: <Map className="h-5 w-5" /> },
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

export default function ReportSettings() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    company_name: "",
    abn_number: "",
    acn_number: "",
    email: "",
    phone: "",
    fax: "",
    address: "",
    website: "",
    logo: "",
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const response = await apiClient.get("/report/settings");
      const json = await response.json();

      // The API returns data wrapped in a "settings" object
      const settings = json?.settings;

      if (settings) {
        setFormData({
          company_name: settings.company_name || settings.CompanyName || "",
          abn_number: settings.abn_number || settings.ABNNumber || "",
          acn_number: settings.acn_number || settings.ACNNumber || "",
          email: settings.email || settings.Email || "",
          phone: settings.phone || settings.Phone || "",
          fax: settings.fax || settings.Fax || "",
          address: settings.address || settings.Address || "",
          website: settings.website || settings.Website || "",
          logo: "", // Will be fetched separately below
        });
      }

      // Fetch Logo separately from the dedicated endpoint
      try {
        const logoBlob = await apiClient.getBlob(
          "/report/report-settings/logo",
        );
        if (logoBlob && logoBlob.size > 0) {
          const reader = new FileReader();
          reader.onloadend = () => {
            setFormData((prev) => ({
              ...prev,
              logo: reader.result as string,
            }));
          };
          reader.readAsDataURL(logoBlob);
        }
      } catch (logoError) {
        console.error(
          "Failed to fetch logo from dedicated endpoint:",
          logoError,
        );
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load report settings.",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
  };

  const handleSave = async () => {
    setSaving(true);

    try {
      const form = new FormData();

      form.append("company_name", formData.company_name);
      form.append("abn_number", formData.abn_number);
      form.append("acn_number", formData.acn_number);
      form.append("email", formData.email);
      form.append("phone", formData.phone);
      form.append("fax", formData.fax);
      form.append("address", formData.address);
      form.append("website", formData.website);

      if (fileInputRef.current?.files?.[0]) {
        form.append("logo", fileInputRef.current.files[0]);
      }

      const response = await apiClient.post("/report/settings", form);

      if (response.ok) {
        toast({
          title: "Success",
          description: "Report settings saved successfully.",
          type: "success",
        });
      } else {
        throw new Error("Failed to save settings");
      }
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: "Failed to save report settings.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        toast({
          title: "Invalid file",
          description: "Please upload an image file.",
          type: "error",
        });
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setFormData((prev) => ({
          ...prev,
          logo: event.target?.result as string,
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setFormData((prev) => ({ ...prev, logo: "" }));
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Sidebar */}
      <GeoTechSidebar
        items={GEOTECH_STEPS}
        activeStep=""
        onStepChange={() => navigate("/geotech-report")}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* Content Area */}
      <div className="flex flex-1 flex-col overflow-y-auto p-6 bg-muted/20">
        <div className="">
          <div className="flex items-center gap-4 mb-6">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate(-1)}
              className="rounded-full cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Report Settings
            </h1>
          </div>

          <Card className="border-gray-700 bg-background shadow-xl overflow-hidden">
            <CardHeader className="relative pb-0">
              <div className="flex flex-col md:flex-row gap-6 items-center">
                {/* Circular Logo Upload */}
                <div className="relative group">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className={`h-48 w-48 rounded-full border-4 border-background bg-muted shadow-2xl flex items-center justify-center overflow-hidden cursor-pointer transition-all ${
                      !formData.logo ?
                        "border-dashed border-gray-600 hover:border-primary"
                      : ""
                    }`}
                  >
                    {formData.logo ?
                      <img
                        src={formData.logo}
                        alt="Company Logo"
                        className="h-full w-full object-cover"
                      />
                    : <div className="flex flex-col items-center justify-center text-muted-foreground">
                        <ImageIcon className="h-10 w-10 mb-1" />
                        <span className="text-[10px] font-medium uppercase tracking-wider">
                          Upload
                        </span>
                      </div>
                    }

                    {/* Hover Overlay */}
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="text-white flex flex-col items-center gap-1">
                        <Upload className="h-6 w-6" />
                        <span className="text-[10px] font-bold uppercase tracking-tighter">
                          Change
                        </span>
                      </div>
                    </div>
                  </div>

                  {formData.logo && (
                    <Button
                      variant="destructive"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveLogo();
                      }}
                      className="absolute -top-1 -right-1 h-8 w-8 rounded-full border-2 border-background shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                </div>

                <div className="flex-1 space-y-1 mb-2">
                  <CardTitle className="text-3xl font-bold">
                    Company Settings
                  </CardTitle>
                  <CardDescription className="text-base">
                    Manage your company branding and identification details.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-6">
              {loading ?
                <div className="flex justify-center py-12">
                  <p className="text-muted-foreground animate-pulse">
                    Loading settings...
                  </p>
                </div>
              : <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                    <div className="space-y-2">
                      <Label
                        htmlFor="company_name"
                        className="text-sm font-semibold"
                      >
                        Company Name
                      </Label>
                      <Input
                        id="company_name"
                        placeholder="Himalayan GeoTech Consultancy Pvt. Ltd."
                        value={formData.company_name}
                        onChange={handleInputChange}
                        className="bg-muted/30 border-gray-700 focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label
                        htmlFor="abn_number"
                        className="text-sm font-semibold"
                      >
                        PAN Number
                      </Label>
                      <Input
                        id="abn_number"
                        placeholder="601234567"
                        value={formData.abn_number}
                        onChange={handleInputChange}
                        className="bg-muted/30 border-gray-700 focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label
                        htmlFor="acn_number"
                        className="text-sm font-semibold"
                      >
                        Registration Number
                      </Label>
                      <Input
                        id="acn_number"
                        placeholder="123456/078/079"
                        value={formData.acn_number}
                        onChange={handleInputChange}
                        className="bg-muted/30 border-gray-700 focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email" className="text-sm font-semibold">
                        Email Address
                      </Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="info@company.com.np"
                        value={formData.email}
                        onChange={handleInputChange}
                        className="bg-muted/30 border-gray-700 focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone" className="text-sm font-semibold">
                        Phone Number
                      </Label>
                      <Input
                        id="phone"
                        placeholder="+977-1-4412345"
                        value={formData.phone}
                        onChange={handleInputChange}
                        className="bg-muted/30 border-gray-700 focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fax" className="text-sm font-semibold">
                        Fax Number
                      </Label>
                      <Input
                        id="fax"
                        placeholder="+977-1-4412346"
                        value={formData.fax}
                        onChange={handleInputChange}
                        className="bg-muted/30 border-gray-700 focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label
                        htmlFor="website"
                        className="text-sm font-semibold"
                      >
                        Website
                      </Label>
                      <Input
                        id="website"
                        placeholder="www.company.com.np"
                        value={formData.website}
                        onChange={handleInputChange}
                        className="bg-muted/30 border-gray-700 focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label
                        htmlFor="address"
                        className="text-sm font-semibold"
                      >
                        Business Address
                      </Label>
                      <Input
                        id="address"
                        placeholder="Pulchowk, Lalitpur 44700, Nepal"
                        value={formData.address}
                        onChange={handleInputChange}
                        className="bg-muted/30 border-gray-700 focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                  </div>
                </div>
              }
            </CardContent>

            <CardFooter className="flex justify-end border-t border-gray-700 bg-muted/5 py-6">
              <Button
                onClick={handleSave}
                disabled={saving || loading}
                size="lg"
                className="bg-primary hover:bg-primary/90 text-white font-semibold shadow-lg min-w-[160px]"
              >
                {saving ?
                  <>
                    <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                    Saving...
                  </>
                : <>
                    <Save className="h-5 w-5 mr-2" />
                    Save Settings
                  </>
                }
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
