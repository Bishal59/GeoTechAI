import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import FetchClient from "@/api/utils/FetchClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import {
  Brain,
  Save,
  Upload,
  Trash2,
  Image as ImageIcon,
  LogOut,
} from "lucide-react";

const apiClient = FetchClient.create();

export default function SetupSettings() {
  const { checkSettingsExist, logout } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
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
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.company_name.trim()) {
      toast({
        title: "Validation Error",
        description: "Company Name is required.",
        type: "error",
      });
      return;
    }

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
        
        // Update the context settings status
        const exists = await checkSettingsExist();
        if (exists) {
          navigate("/");
        }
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

  const handleLogout = () => {
    logout();
    navigate("/auth");
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-zinc-950 p-4 md:p-6 overflow-y-auto">
      {/* Top right logout option */}
      <div className="absolute top-4 right-4">
        <Button
          variant="ghost"
          onClick={handleLogout}
          className="text-gray-400 hover:text-white flex items-center gap-2 hover:bg-zinc-900"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </Button>
      </div>

      <div className="w-full max-w-4xl py-8">
        <div className="flex flex-col items-center mb-8">
          <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 mb-3 shadow-lg">
            <Brain className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Geotech AI</h1>
          <p className="text-sm text-gray-400 mt-1">Set up your company profile to get started</p>
        </div>

        <form onSubmit={handleSave}>
          <Card className="border-gray-800 bg-zinc-900/50 backdrop-blur-md shadow-2xl overflow-hidden">
            <CardHeader className="border-b border-gray-800/60 pb-6">
              <div className="flex flex-col md:flex-row gap-6 items-center">
                {/* Circular Logo Upload */}
                <div className="relative group">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className={`h-40 w-40 rounded-full border-4 border-zinc-800 bg-zinc-900/50 shadow-inner flex items-center justify-center overflow-hidden cursor-pointer transition-all ${
                      !formData.logo ? "border-dashed border-gray-600 hover:border-primary" : ""
                    }`}
                  >
                    {formData.logo ? (
                      <img
                        src={formData.logo}
                        alt="Company Logo"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-gray-500 hover:text-gray-400">
                        <ImageIcon className="h-8 w-8 mb-1" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">
                          Upload Logo
                        </span>
                      </div>
                    )}

                    {/* Hover Overlay */}
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="text-white flex flex-col items-center gap-1">
                        <Upload className="h-5 w-5" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">
                          Change
                        </span>
                      </div>
                    </div>
                  </div>

                  {formData.logo && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveLogo();
                      }}
                      className="absolute -top-1 -right-1 h-8 w-8 rounded-full border border-zinc-950 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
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

                <div className="flex-1 space-y-1 text-center md:text-left">
                  <CardTitle className="text-2xl font-bold text-white">Company Profile Settings</CardTitle>
                  <CardDescription className="text-sm text-gray-400">
                    Your company details are used to brand and customize generated report templates.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="pt-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
                <div className="space-y-2">
                  <Label htmlFor="company_name" className="text-sm font-semibold text-gray-300">
                    Company Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="company_name"
                    placeholder="Himalayan GeoTech Consultancy Pvt. Ltd."
                    value={formData.company_name}
                    onChange={handleInputChange}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="abn_number" className="text-sm font-semibold text-gray-300">
                    PAN Number
                  </Label>
                  <Input
                    id="abn_number"
                    placeholder="601234567"
                    value={formData.abn_number}
                    onChange={handleInputChange}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="acn_number" className="text-sm font-semibold text-gray-300">
                    Registration Number
                  </Label>
                  <Input
                    id="acn_number"
                    placeholder="123456/078/079"
                    value={formData.acn_number}
                    onChange={handleInputChange}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-semibold text-gray-300">
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="info@company.com.np"
                    value={formData.email}
                    onChange={handleInputChange}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-sm font-semibold text-gray-300">
                    Phone Number
                  </Label>
                  <Input
                    id="phone"
                    placeholder="+977-1-4412345"
                    value={formData.phone}
                    onChange={handleInputChange}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fax" className="text-sm font-semibold text-gray-300">
                    Fax Number
                  </Label>
                  <Input
                    id="fax"
                    placeholder="+977-1-4412346"
                    value={formData.fax}
                    onChange={handleInputChange}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="website" className="text-sm font-semibold text-gray-300">
                    Website
                  </Label>
                  <Input
                    id="website"
                    placeholder="www.company.com.np"
                    value={formData.website}
                    onChange={handleInputChange}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address" className="text-sm font-semibold text-gray-300">
                    Business Address
                  </Label>
                  <Input
                    id="address"
                    placeholder="Pulchowk, Lalitpur 44700, Nepal"
                    value={formData.address}
                    onChange={handleInputChange}
                    className="bg-zinc-900/60 border-gray-800 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                  />
                </div>
              </div>
            </CardContent>

            <CardFooter className="flex justify-end border-t border-gray-800/60 bg-zinc-900/20 py-5">
              <Button
                type="submit"
                disabled={saving}
                size="lg"
                className="bg-primary hover:bg-primary/95 text-white font-semibold shadow-lg min-w-[180px] cursor-pointer"
              >
                {saving ? (
                  <>
                    <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                    Saving profile...
                  </>
                ) : (
                  <>
                    <Save className="h-5 w-5 mr-2" />
                    Save & Continue
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </form>
      </div>
    </div>
  );
}
