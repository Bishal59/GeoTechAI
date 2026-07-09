"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { StepOne } from "./step-one";
import { StepTwo } from "./step-two";
import { StepThree } from "./step-three";
import { RegisterForm } from "./register-form";

export function MultiStepRegister({
  onTermsStepChange,
  onCompleted,
  onSwitchToLogin,
}: {
  onTermsStepChange?: (isTerms: boolean) => void;
  onCompleted?: (completed: boolean) => void;
  onSwitchToLogin?: () => void;
}) {
  const [step, setStep] = useState(1);
  const [isTermsStep, setIsTermsStep] = useState(false);
  const [formData, setFormData] = useState({
    organizationName: "",
    fullName: "",
    phoneNumber: "",
    geotechReport: true,
    pdfAnnotator: false,
  });

  const updateFormData = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleTermsStepChange = (isTerms: boolean) => {
    setIsTermsStep(isTerms);
    onTermsStepChange?.(isTerms);
  };

  const variants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 50 : -50,
      opacity: 0,
    }),
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1,
    },
    exit: (direction: number) => ({
      zIndex: 0,
      x: direction < 0 ? 50 : -50,
      opacity: 0,
    }),
  };

  const [[page, direction], setPage] = useState([1, 0]);

  const paginate = (newDirection: number) => {
    const nextPage = page + newDirection;
    setPage([nextPage, newDirection]);
    setStep(nextPage);
    if (nextPage !== 4) {
      handleTermsStepChange(false);
    }
  };

  return (
    <div
      className={`relative flex flex-col justify-center ${isTermsStep ? "" : "overflow-hidden min-h-[400px]"}`}
    >
      <AnimatePresence mode="wait" custom={direction}>
        {step === 1 && (
          <motion.div
            key="step1"
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              x: { type: "spring", stiffness: 300, damping: 30 },
              opacity: { duration: 0.2 },
            }}
          >
            <StepOne
              value={formData.organizationName}
              onChange={(val) => updateFormData("organizationName", val)}
              onNext={() => paginate(1)}
            />
          </motion.div>
        )}
        {step === 2 && (
          <motion.div
            key="step2"
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              x: { type: "spring", stiffness: 300, damping: 30 },
              opacity: { duration: 0.2 },
            }}
          >
            <StepTwo
              fullName={formData.fullName}
              onFullNameChange={(val) => updateFormData("fullName", val)}
              geotechReport={formData.geotechReport}
              pdfAnnotator={formData.pdfAnnotator}
              onToolPreferenceChange={(geotech, pdf) => {
                setFormData((prev) => ({
                  ...prev,
                  geotechReport: geotech,
                  pdfAnnotator: pdf,
                }));
              }}
              onNext={() => paginate(1)}
              onBack={() => paginate(-1)}
            />
          </motion.div>
        )}
        {step === 3 && (
          <motion.div
            key="step3"
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              x: { type: "spring", stiffness: 300, damping: 30 },
              opacity: { duration: 0.2 },
            }}
          >
            <StepThree
              value={formData.phoneNumber}
              onChange={(val) => updateFormData("phoneNumber", val)}
              onNext={() => paginate(1)}
              onBack={() => paginate(-1)}
            />
          </motion.div>
        )}
        {step === 4 && (
          <motion.div
            key="step4"
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              x: { type: "spring", stiffness: 300, damping: 30 },
              opacity: { duration: 0.2 },
            }}
          >
            <RegisterForm
              organizationName={formData.organizationName}
              fullName={formData.fullName}
              phoneNumber={formData.phoneNumber}
              geotechReport={formData.geotechReport}
              pdfAnnotator={formData.pdfAnnotator}
              onBack={() => paginate(-1)}
              onTermsStepChange={handleTermsStepChange}
              onCompleted={onCompleted}
              onSwitchToLogin={onSwitchToLogin}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
