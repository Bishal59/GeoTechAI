"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft } from "lucide-react";

interface StepThreeProps {
  value: string;
  onChange: (value: string) => void;
  onNext: () => void;
  onBack: () => void;
}

export function StepThree({ value, onChange, onNext, onBack }: StepThreeProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value.trim()) {
      onNext();
    }
  };

  const handlePhoneChange = (rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, "");
    onChange(digitsOnly);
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
      <div className="flex flex-col items-center gap-2 text-center pt-8">
        <h1 className="text-2xl font-bold text-white">
          What is your phone number?
        </h1>
      </div>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="phoneNumber" className="text-white">
            Phone Number
          </Label>
          <Input
            id="phoneNumber"
            placeholder="9841234567"
            value={value}
            onChange={(e) => handlePhoneChange(e.target.value)}
            inputMode="numeric"
            pattern="[0-9]*"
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
