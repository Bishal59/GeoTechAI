"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface StepTwoProps {
  fullName: string;
  onFullNameChange: (value: string) => void;
  geotechReport: boolean;
  pdfAnnotator: boolean;
  onToolPreferenceChange: (geotechReport: boolean, pdfAnnotator: boolean) => void;
  onNext: () => void;
  onBack: () => void;
}

export function StepTwo({
  fullName,
  onFullNameChange,
  geotechReport,
  onToolPreferenceChange,
  onNext,
  onBack,
}: StepTwoProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim()) {
      onNext();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 relative">
      <div>
        <Button
          type="button"
          variant="ghost"
          className="cursor-pointer text-gray-400 hover:text-white"
          onClick={onBack}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          <span>Back</span>
        </Button>
      </div>
      <div className="flex flex-col items-center gap-2 text-center pt-4">
        <h1 className="text-2xl font-bold text-white">
          About Yourself
        </h1>
        <p className="text-sm text-gray-400">
          Tell us your name and role preference.
        </p>
      </div>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="fullName" className="text-white">
            Full Name
          </Label>
          <Input
            id="fullName"
            placeholder="Aarav Shrestha"
            value={fullName}
            onChange={(e) => onFullNameChange(e.target.value)}
            autoFocus
            required
            className="bg-zinc-900 border-zinc-800 text-white"
          />
        </div>

        <div className="grid gap-2 mt-4">
          <Label htmlFor="toolPreference" className="text-white">
            Engineer Role / Primary Tool
          </Label>
          <Select
            value={geotechReport ? "geotech_report" : "pdf_annotator"}
            onValueChange={(val) => {
              if (val === "geotech_report") {
                onToolPreferenceChange(true, false);
              } else {
                onToolPreferenceChange(false, true);
              }
            }}
          >
            <SelectTrigger id="toolPreference" className="bg-zinc-900 border-zinc-800 text-white focus:border-blue-600 focus:ring-1 focus:ring-blue-600">
              <SelectValue placeholder="Select role preference" />
            </SelectTrigger>
            <SelectContent className="bg-zinc-950 border-zinc-800 text-white">
              <SelectItem value="geotech_report" className="cursor-pointer focus:bg-zinc-900 focus:text-white">
                Geotech Report Editor (Geotechnical Engineering)
              </SelectItem>
              <SelectItem value="pdf_annotator" className="cursor-pointer focus:bg-zinc-900 focus:text-white">
                PDF Annotator (Structural & Markup Review)
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button
          type="submit"
          className="w-full bg-blue-700 hover:bg-blue-800 text-white mt-2"
          disabled={!fullName.trim()}
        >
          Continue
        </Button>
      </div>
    </form>
  );
}
