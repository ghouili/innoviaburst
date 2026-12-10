import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Calendar,
  Clock,
  MapPin,
  Mail,
  CalendarPlus,
} from "lucide-react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/metrics";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Stepper,
  ModalHeader,
  FormField,
  NavigationButtons,
  SuccessState,
  TrustBadge,
} from "@/components/ui/modal-primitives";
import { useToast } from "@/hooks/use-toast";
import { submitLead } from "@/lib/submit-lead";
import { trackLpConversion } from "@/lib/lp-tracking";
import { cn } from "@/lib/utils";
import { Honeypot } from "@/components/Honeypot";
import { isHoneypotFilled } from "@/lib/honeypot";
import { useReturnFocus } from "@/hooks/useReturnFocus";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Scheduling link, offered on the success screen AFTER the enquiry is sent.
 *
 * It is deliberately NOT embedded. An iframe brings the vendor's layout, type
 * and focus rings into the middle of our modal, and no amount of configuration
 * fixes that: Calendly's free embed exposes one colour knob, and Cal.com's
 * Atoms — the only product that would have matched — is closed to new
 * customers. So the scheduler is a destination, never a frame.
 *
 * Empty or unset simply hides the button; the form still works and we reply by
 * email. Vite inlines this at BUILD time, so changing it needs a redeploy.
 */
const SCHEDULING_URL = (import.meta.env.VITE_SCHEDULING_URL as string | undefined) ?? "";

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefilledAutomation?: string;
}

interface FormData {
  name: string;
  email: string;
  company: string;
  role: string;
  goal: string;
  notes: string;
}

interface FormErrors {
  name?: string;
  email?: string;
}

type FormStep = 1 | 2 | "success";

export function BookingModal({ isOpen, onClose, prefilledAutomation }: BookingModalProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [step, setStep] = useState<FormStep>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    name: "",
    email: "",
    company: "",
    role: "",
    goal: prefilledAutomation || "",
    notes: "",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // booking clicks (privacy-first measurement: event only, nothing typed)
  useEffect(() => { if (isOpen) track("booking_open", { k: prefilledAutomation ? "automation" : "call" }); }, [isOpen, prefilledAutomation]);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useReturnFocus(isOpen);
  const firstStep2InputRef = useRef<HTMLInputElement>(null);
  const honeypotRef = useRef<HTMLInputElement>(null);

  // Move focus to the first field of a NEW step. Opening the modal is handled by
  // Radix (onOpenAutoFocus below), so no timer races the dialog's own focus.
  const focusedStep = useRef<FormStep>(step);
  useEffect(() => {
    if (!isOpen || focusedStep.current === step) {
      focusedStep.current = step;
      return;
    }
    focusedStep.current = step;
    if (step === 1) {
      nameInputRef.current?.focus();
    } else if (step === 2) {
      firstStep2InputRef.current?.focus();
    }
  }, [step, isOpen]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setFormData({
        name: "",
        email: "",
        company: "",
        role: "",
        goal: prefilledAutomation || "",
        notes: "",
      });
      setTouched({});
    }
  }, [isOpen, prefilledAutomation]);

  // Update goal if prefilledAutomation changes
  useEffect(() => {
    if (prefilledAutomation) {
      setFormData(prev => ({ ...prev, goal: prefilledAutomation }));
    }
  }, [prefilledAutomation]);

  // Errors are derived from the current values on every render, so a message
  // goes away the moment the value becomes valid, however it got there (typing,
  // paste, browser autofill). They are only SHOWN after a first submit attempt.
  const errors = useMemo<FormErrors>(() => {
    const next: FormErrors = {};
    if (!formData.name.trim()) next.name = t("booking.errors.nameRequired");
    if (!formData.email.trim()) next.email = t("booking.errors.emailRequired");
    else if (!EMAIL_RE.test(formData.email.trim())) next.email = t("booking.errors.emailInvalid");
    return next;
  }, [formData.name, formData.email, t]);

  const handleNext = () => {
    setTouched({ name: true, email: true });
    if (errors.name) return nameInputRef.current?.focus();
    if (errors.email) return emailInputRef.current?.focus();
    setStep(2);
  };

  const handleBack = () => {
    setStep(1);
  };

  const handleSubmit = async () => {
    // Honeypot: a filled decoy field means a script. Show the usual confirmation
    // and send nothing.
    if (isHoneypotFilled(honeypotRef.current)) {
      setStep("success");
      return;
    }

    setIsSubmitting(true);

    try {
      // Analytics event
      window.dispatchEvent(
        new CustomEvent("analytics", {
          detail: {
            event: "booking_request",
            formData: {
              name: formData.name,
              email: formData.email,
              company: formData.company,
              role: formData.role,
              hasGoal: !!formData.goal,
            },
          },
        })
      );

      const result = await submitLead({
        type: "booking",
        name: formData.name.trim(),
        email: formData.email.trim(),
        company: formData.company.trim() || undefined,
        role: formData.role.trim() || undefined,
        goal: formData.goal.trim() || undefined,
        interestedIn: prefilledAutomation,
        source: "booking_modal",
      });

      // Only claim success once the lead is actually accepted. This used to
      // resolve a setTimeout and show "You're booked!" regardless.
      if (!result.ok) throw new Error(result.reason);

      setStep("success");
    } catch {
      toast({
        title: t("booking.toast.errorTitle"),
        description: t("booking.toast.errorDesc"),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (step === 1) handleNext();
    else if (step === 2) void handleSubmit();
  };

  const handleClose = () => {
    onClose();
  };

  /**
   * The visitor clicked through to the scheduler. This is INTENT, not a booking
   * — without the embed we never learn whether they picked a slot, so nothing
   * here may report "Schedule".
   */
  const handlePickTime = useCallback(() => {
    trackLpConversion("booking_click", { source: "booking_modal" });
  }, []);

  const invalid = (hasError: boolean) => cn(hasError && "border-destructive");

  const stepFields =
    step === 1 ? (
      <div className="space-y-5">
        <FormField
          label={t("booking.fields.nameLabel")}
          htmlFor="booking-name"
          required
          error={errors.name}
          touched={touched.name}
        >
          <Input
            ref={nameInputRef}
            id="booking-name"
            type="text"
            autoComplete="name"
            required
            value={formData.name}
            onChange={(e) => handleInputChange("name", e.target.value)}
            className={invalid(!!errors.name && !!touched.name)}
            placeholder={t("booking.fields.namePlaceholder")}
            aria-invalid={errors.name && touched.name ? "true" : "false"}
            aria-describedby={errors.name && touched.name ? "booking-name-error" : undefined}
          />
        </FormField>

        <FormField
          label={t("booking.fields.emailLabel")}
          htmlFor="booking-email"
          required
          error={errors.email}
          touched={touched.email}
        >
          <Input
            ref={emailInputRef}
            id="booking-email"
            autoComplete="email"
            type="email"
            required
            value={formData.email}
            onChange={(e) => handleInputChange("email", e.target.value)}
            className={invalid(!!errors.email && !!touched.email)}
            placeholder={t("booking.fields.emailPlaceholder")}
            aria-invalid={errors.email && touched.email ? "true" : "false"}
            aria-describedby={errors.email && touched.email ? "booking-email-error" : undefined}
          />
        </FormField>

        {prefilledAutomation && (
          <div className="rounded-lg border border-secondary/20 bg-secondary/10 p-3">
            <p className="text-sm font-medium text-secondary">
              {t("booking.fields.interestedIn", { topic: prefilledAutomation })}
            </p>
          </div>
        )}
      </div>
    ) : (
      <div className="space-y-5">
        <FormField label={t("booking.fields.companyLabel")} htmlFor="booking-company" hint={t("common.optional", "Optional")}>
          <Input
            ref={firstStep2InputRef}
            id="booking-company"
            type="text"
            value={formData.company}
            onChange={(e) => handleInputChange("company", e.target.value)}
            placeholder={t("booking.fields.companyPlaceholder")}
          />
        </FormField>

        <FormField label={t("booking.fields.roleLabel")} htmlFor="booking-role" hint={t("common.optional", "Optional")}>
          <Input
            id="booking-role"
            type="text"
            value={formData.role}
            onChange={(e) => handleInputChange("role", e.target.value)}
            placeholder={t("booking.fields.rolePlaceholder")}
          />
        </FormField>

        <FormField label={t("booking.fields.goalLabel")} htmlFor="booking-goal" hint={t("common.optional", "Optional")}>
          <Textarea
            id="booking-goal"
            value={formData.goal}
            onChange={(e) => handleInputChange("goal", e.target.value)}
            rows={3}
            className="min-h-[80px] resize-none"
            placeholder={t("booking.fields.goalPlaceholder")}
          />
        </FormField>
      </div>
    );

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        size="lg"
        onCloseAutoFocus={returnFocus}
        onOpenAutoFocus={(event) => {
          // Land on the first field rather than the close button.
          if (step === 1 && nameInputRef.current) {
            event.preventDefault();
            nameInputRef.current.focus();
          }
        }}
      >
        {step === "success" ? (
          <>
            <DialogHeader className="sr-only">
              <DialogTitle>{t("booking.success.title")}</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <SuccessState
                title={t("booking.success.title")}
                // No scheduling link configured: this is an email request, so the
                // copy must not promise a calendar slot or an invite.
                description={t(SCHEDULING_URL ? "booking.success.description" : "booking.success.descriptionEmail")}
                details={
                  t(SCHEDULING_URL ? "booking.success.checklist" : "booking.success.checklistEmail", {
                    returnObjects: true,
                  }) as string[]
                }
              />
            </DialogBody>
            <DialogFooter>
              <Button variant="outline" size="lg" onClick={handleClose}>
                {t("booking.cta.back")}
              </Button>
              {SCHEDULING_URL && (
                <Button variant="hero" size="lg" asChild>
                  <a
                    href={SCHEDULING_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handlePickTime}
                  >
                    <CalendarPlus className="mr-2 h-4 w-4" />
                    {t("booking.cta.pickTime")}
                  </a>
                </Button>
              )}
            </DialogFooter>
          </>
        ) : (
          <>
            <ModalHeader
              icon={<Calendar className="h-6 w-6 text-accent" />}
              title={t("booking.title")}
              description={t("booking.description")}
            />

            <form onSubmit={handleFormSubmit} noValidate className="contents">
            <DialogBody className="relative space-y-6">
              <Stepper
                currentStep={step as number}
                totalSteps={2}
                labels={[t("booking.stepper.step1"), t("booking.stepper.step2")]}
              />

              <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                <div className="flex items-center justify-center gap-2 text-muted-foreground">
                  <Clock className="h-4 w-4 text-accent" />
                  <span>{t("booking.benefits.duration")}</span>
                </div>
                <div className="flex items-center justify-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4 text-accent" />
                  <span>{t("booking.benefits.timezone")}</span>
                </div>
                <div className="flex items-center justify-center gap-2 text-muted-foreground">
                  <Mail className="h-4 w-4 text-accent" />
                  <span>{t("booking.benefits.privacy")}</span>
                </div>
              </div>

              {stepFields}

              {step === 1 && (
                <div className="border-t border-border pt-6">
                  <h3 className="mb-4 text-sm font-semibold text-foreground">
                    {t("booking.whatNext.title")}
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    {(t("booking.whatNext.steps", { returnObjects: true }) as string[]).map((label, idx) => (
                      <div key={idx} className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/20 text-sm font-bold text-accent-strong">
                          {idx + 1}
                        </div>
                        <p className="text-sm text-muted-foreground">{label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="border-t border-border pt-4">
                  <TrustBadge items={t("booking.trustBadges", { returnObjects: true }) as string[]} />
                </div>
              )}
              {/* Last child, so it never shifts the spacing of the real fields */}
              <Honeypot ref={honeypotRef} />
            </DialogBody>

            <DialogFooter>
              {step === 1 ? (
                <NavigationButtons
                  showBack={false}
                  nextLabel={t("booking.cta.continue")}
                />
              ) : (
                <NavigationButtons
                  onBack={handleBack}
                  loading={isSubmitting}
                  showBack={true}
                  isLastStep={true}
                  submitLabel={t("booking.cta.submit")}
                />
              )}
            </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
