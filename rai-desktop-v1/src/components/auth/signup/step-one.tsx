"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface StepOneProps {
  value: string;
  onChange: (value: string) => void;
  onNext: () => void;
}

export function StepOne({ value, onChange, onNext }: StepOneProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim()) {
      onNext();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl font-bold text-white">
          What&apos;s your company name?
        </h1>
      </div>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="orgName" className="text-white">
            Organization Name
          </Label>
          <Input
            id="orgName"
            placeholder="Himalayan GeoConsult Pvt. Ltd."
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoFocus
            required
            className="bg-zinc-900 border-zinc-800 text-white"
          />
        </div>
        <Button
          type="submit"
          className="w-full bg-blue-700 hover:bg-blue-800 text-white"
          disabled={!value.trim()}
        >
          Continue
        </Button>
      </div>
    </form>
  );
}
