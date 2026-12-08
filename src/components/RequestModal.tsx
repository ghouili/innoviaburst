import { useState, useRef, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  FileText,
  Zap,
  Bot,
  Rocket,
  Sparkles,
  Clock,
  Shield,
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Stepper,
  ModalHeader,
  FormField,
  NavigationButtons,
  SuccessState,
  TrustBadge,
  RadioCardGroup,
} from "@/components/ui/modal-primitives";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { submitLead } from "@/lib/submit-lead";
import { cn } from "@/lib/utils";
import { Honeypot } from "@/components/Honeypot";
import { isHoneypotFilled } from "@/lib/honeypot";
import { useReturnFocus } from "@/hooks/useReturnFocus";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefilledInterest?: string;
  /**
   * Handles the "book a call" CTA on the success step. When omitted the CTA is
   * not rendered: it previously dispatched an `openBookingModal` event that had
   * no listener anywhere, so the button was a dead end.
   */
  onBookCall?: () => void;
  source?: string;
  /** Modal title for the page it opens on, e.g. "Request your MVP scope". */
  title?: string;
  /** Where focus goes on close when the opening control no longer exists. */
  returnFocusTo?: () => HTMLElement | null;
}

interface FormData {
  email: string;
  company: string;
  role: string;
  primaryGoal: string;
  tools: string[];
  timeline: string;
  notes: string;
}

interface FormErrors {
  email?: string;
  primaryGoal?: string;
}

const primaryGoalOptions = [
  {
    value: "reduce-ops",
    labelKey: "request.primaryGoals.reduceOps.title",
    descriptionKey: "request.primaryGoals.reduceOps.description",
    icon: <Zap className="w-4 h-4" />,
  },
  {
    value: "lead-handling",
    labelKey: "request.primaryGoals.leadHandling.title",
    descriptionKey: "request.primaryGoals.leadHandling.description",
    icon: <Sparkles className="w-4 h-4" />,
  },
  {
    value: "reporting",
    labelKey: "request.primaryGoals.reporting.title",
    descriptionKey: "request.primaryGoals.reporting.description",
    icon: <FileText className="w-4 h-4" />,
  },
  {
    value: "ai-assistant",
    labelKey: "request.primaryGoals.aiAssistant.title",
    descriptionKey: "request.primaryGoals.aiAssistant.description",
    icon: <Bot className="w-4 h-4" />,
  },
  {
    value: "mvp",
    labelKey: "request.primaryGoals.mvp.title",
    descriptionKey: "request.primaryGoals.mvp.description",
    icon: <Rocket className="w-4 h-4" />,
  },
  {
    value: "custom",
    labelKey: "request.primaryGoals.custom.title",
    descriptionKey: "request.primaryGoals.custom.description",
    icon: <Sparkles className="w-4 h-4" />,
  },
];

const toolOptionsList = [
  { value: "HubSpot", translationKey: "request.toolOptions.hubspot" },
  { value: "Salesforce", translationKey: "request.toolOptions.salesforce" },
  { value: "Slack", translationKey: "request.toolOptions.slack" },
  { value: "Microsoft 365", translationKey: "request.toolOptions.microsoft365" },
  { value: "Google Workspace", translationKey: "request.toolOptions.googleWorkspace" },
  { value: "Notion", translationKey: "request.toolOptions.notion" },
  { value: "Airtable", translationKey: "request.toolOptions.airtable" },
  { value: "Zapier/Make", translationKey: "request.toolOptions.zapierMake" },
  { value: "Zendesk", translationKey: "request.toolOptions.zendesk" },
  { value: "Intercom", translationKey: "request.toolOptions.intercom" },
  { value: "Xero", translationKey: "request.toolOptions.xero" },
  { value: "QuickBooks", translationKey: "request.toolOptions.quickbooks" },
  { value: "Other", translationKey: "request.toolOptions.other" },
];

const timelineOptions = [
  { value: "urgent", labelKey: "request.timelineOptions.urgent" },
  { value: "soon", labelKey: "request.timelineOptions.soon" },
  { value: "planning", labelKey: "request.timelineOptions.planning" },
  { value: "exploring", labelKey: "request.timelineOptions.exploring" },
];

type FormStep = 1 | 2 | "success";

export function RequestModal({
  isOpen,
  onClose,
  prefilledInterest,
  onBookCall,
  source,
  title,
  returnFocusTo,
}: RequestModalProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [step, setStep] = useState<FormStep>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    email: "",
    company: "",
    role: "",
    primaryGoal: "",
    tools: [],
    timeline: "",
    notes: prefilledInterest || "",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const emailInputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useReturnFocus(isOpen, returnFocusTo);
  const honeypotRef = useRef<HTMLInputElement>(null);

  // Step 2: land on the outcome choice. Opening the modal is handled by Radix
  // (onOpenAutoFocus below).
  const focusedStep = useRef<FormStep>(step);
  useEffect(() => {
    if (!isOpen || focusedStep.current === step) {
      focusedStep.current = step;
      return;
    }
    focusedStep.current = step;
    if (step === 1) emailInputRef.current?.focus();
    else if (step === 2) focusGoalGroup();
  }, [step, isOpen]);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      setStep(1);
      setFormData({
        email: "",
        company: "",
        role: "",
        primaryGoal: "",
        tools: [],
        timeline: "",
        notes: prefilledInterest || "",
      });
      setTouched({});
    }
  }, [isOpen, prefilledInterest]);

  // Update notes if prefilledInterest changes
  useEffect(() => {
    // Follows the prop both ways: an empty value clears a previous prefill.
    setFormData((prev) => ({ ...prev, notes: prefilledInterest || "" }));
  }, [prefilledInterest]);

  const goalOptions = useMemo(
    () =>
      primaryGoalOptions.map((option) => ({
        ...option,
        label: t(option.labelKey),
        description: t(option.descriptionKey),
      })),
    [t]
  );

  const localizedTimelineOptions = useMemo(
    () => timelineOptions.map((option) => ({ ...option, label: t(option.labelKey) })),
    [t]
  );

  const localizedTools = useMemo(
    () =>
      toolOptionsList.map((tool) => ({
        ...tool,
        label: t(tool.translationKey),
      })),
    [t]
  );

  const successDetails = useMemo(
    () => t("request.success.details", { returnObjects: true }) as string[],
    [t]
  );

  const trustBadges = useMemo(
    () => t("request.trustBadges", { returnObjects: true }) as string[],
    [t]
  );

  const whatNextItems = useMemo(
    () => t("request.whatNext.items", { returnObjects: true }) as string[],
    [t]
  );

  // Derived on every render: a message disappears as soon as the value is valid
  // (typing, paste or autofill). Shown only after a first submit attempt.
  const errors = useMemo<FormErrors>(() => {
    const next: FormErrors = {};
    if (!formData.email.trim()) next.email = t("request.errors.emailRequired");
    else if (!EMAIL_RE.test(formData.email.trim())) next.email = t("request.errors.emailInvalid");
    if (!formData.primaryGoal) next.primaryGoal = t("request.errors.primaryGoalRequired");
    return next;
  }, [formData.email, formData.primaryGoal, t]);

  const focusGoalGroup = () =>
    document.getElementById("request-primary-goal")?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus();

  const handleNext = () => {
    setTouched({ email: true });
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

    setTouched((prev) => ({ ...prev, primaryGoal: true }));
    if (errors.primaryGoal) return focusGoalGroup();

    setIsSubmitting(true);

    try {
      // Analytics event
      window.dispatchEvent(
        new CustomEvent("analytics", {
          detail: {
            event: "lead_request",
            source: source || "modal",
            goal: formData.primaryGoal,
            interest: prefilledInterest,
          },
        })
      );

      const result = await submitLead({
        type: "request",
        email: formData.email.trim(),
        company: formData.company.trim() || undefined,
        role: formData.role.trim() || undefined,
        goal: formData.primaryGoal,
        interestedIn: prefilledInterest,
        message: formData.notes.trim() || undefined,
        source: source || "request_modal",
        extra: {
          tools: formData.tools.join(", ") || undefined,
          timeline: formData.timeline || undefined,
        },
      });

      if (!result.ok) throw new Error(result.reason);

      setStep("success");
    } catch {
      toast({
        title: t("request.toast.errorTitle"),
        description: t("request.toast.errorDesc"),
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleTool = (tool: string) => {
    setFormData((prev) => ({
      ...prev,
      tools: prev.tools.includes(tool)
        ? prev.tools.filter((t) => t !== tool)
        : [...prev.tools, tool],
    }));
  };

  const handleClose = () => {
    onClose();
  };

  const invalid = (hasError: boolean) => cn(hasError && "border-destructive");

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        size="lg"
        onCloseAutoFocus={returnFocus}
        onOpenAutoFocus={(event) => {
          // Land on the first field rather than the close button.
          if (step === 1 && emailInputRef.current) {
            event.preventDefault();
            emailInputRef.current.focus();
          }
        }}
      >
        {step === "success" ? (
          <>
            <DialogHeader className="sr-only">
              <DialogTitle>{t("request.success.title")}</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <SuccessState
                title={t("request.success.title")}
                description={t("request.success.description")}
                details={successDetails}
              />
            </DialogBody>
            <DialogFooter>
              <Button variant="outline" size="lg" onClick={handleClose}>
                {t("request.cta.backToSite")}
              </Button>
              {onBookCall && (
                <Button
                  variant="hero"
                  size="lg"
                  onClick={() => {
                    handleClose();
                    onBookCall();
                  }}
                >
                  <CalendarPlus className="mr-2 h-4 w-4" />
                  {t("request.cta.bookCall")}
                </Button>
              )}
            </DialogFooter>
          </>
        ) : (
          <>
            <ModalHeader
              icon={<FileText className="h-6 w-6 text-secondary" />}
              title={title ?? t("request.title")}
              description={t("request.description")}
            />

            <form
              noValidate
              className="contents"
              onSubmit={(e) => {
                e.preventDefault();
                if (isSubmitting) return;
                if (step === 1) handleNext();
                else if (step === 2) void handleSubmit();
              }}
            >
            <DialogBody className="relative space-y-6">
              <Stepper
                currentStep={step as number}
                totalSteps={2}
                labels={[t("request.stepper.step1"), t("request.stepper.step2")]}
              />

              {step === 1 ? (
                /* Step 1: Contact Info */
                <div className="space-y-5">
                  <FormField
                    label={t("request.fields.emailLabel")}
                    htmlFor="request-email"
                    required
                    error={errors.email}
                    touched={touched.email}
                  >
                    <Input
                      ref={emailInputRef}
                      id="request-email"
                      type="email"
                      required
                      value={formData.email}
                      autoComplete="email"
                      onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                      className={invalid(!!errors.email && !!touched.email)}
                      placeholder={t("request.fields.emailPlaceholder")}
                      aria-invalid={
                        errors.email && touched.email ? "true" : "false"
                      }
                      aria-describedby={
                        errors.email && touched.email ? "request-email-error" : undefined
                      }
                    />
                  </FormField>

                  <FormField
                    label={t("request.fields.companyLabel")}
                    htmlFor="request-company"
                    hint={t("common.optional")}
                  >
                    <Input
                      id="request-company"
                      type="text"
                      value={formData.company}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          company: e.target.value,
                        }))
                      }
                      placeholder={t("request.fields.companyPlaceholder")}
                    />
                  </FormField>

                  <FormField
                    label={t("request.fields.roleLabel")}
                    htmlFor="request-role"
                    hint={t("common.optional")}
                  >
                    <Input
                      id="request-role"
                      type="text"
                      value={formData.role}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, role: e.target.value }))
                      }
                      placeholder={t("request.fields.rolePlaceholder")}
                    />
                  </FormField>

                  {prefilledInterest && (
                    <p className="text-sm font-medium text-secondary">
                      {t("request.fields.interestedIn", {
                        topic: prefilledInterest,
                      })}
                    </p>
                  )}

                  {/* Trust indicators */}
                  <TrustBadge items={trustBadges} />
                </div>
              ) : (
                /* Step 2: Goal Selection */
                <div className="space-y-6">
                  {/* Primary outcome (keep as the only "required" big choice) */}
                  <FormField
                    label={t("request.fields.primaryGoalLabel")}
                    required
                    error={errors.primaryGoal}
                    touched={touched.primaryGoal}
                  >
                    <RadioCardGroup
                      id="request-primary-goal"
                      label={t("request.fields.primaryGoalLabel")}
                      required
                      invalid={!!(errors.primaryGoal && touched.primaryGoal)}
                      options={goalOptions}
                      value={formData.primaryGoal}
                      onChange={(value) => {
                        setFormData((prev) => ({ ...prev, primaryGoal: value }));
                      }}
                      // calmer density on mobile, still 2 cols on desktop
                      columns={1}
                      className="sm:[&_[data-card]]:max-w-none sm:[&_[data-grid]]:grid-cols-2"
                    />
                  </FormField>

                  {/* Advanced (optional) — collapsible so Step 2 feels smaller */}
                  <Accordion
                    type="single"
                    collapsible
                    className="rounded-lg border border-border bg-muted/20"
                  >
                    <AccordionItem value="optional" className="border-none">
                      <AccordionTrigger className="px-4 py-3 text-sm font-semibold">
                        {t("request.accordion.optionalDetails")}
                      </AccordionTrigger>

                      <AccordionContent className="space-y-5 px-4 pb-4">
                        {/* Tools (chips, but visually lighter) */}
                        <FormField
                          label={t("request.fields.toolsLabel")}
                          hint={t("request.fields.toolsHint")}
                        >
                          <div className="flex flex-wrap gap-2">
                            {localizedTools.map((tool) => {
                              const active = formData.tools.includes(tool.value);
                              return (
                                <button
                                  key={tool.value}
                                  type="button"
                                  onClick={() => toggleTool(tool.value)}
                                  className={cn(
                                    "h-9 rounded-full border px-3 text-xs font-medium transition-colors",
                                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                    active
                                      ? "border-accent/30 bg-accent/15 text-foreground"
                                      : "border-border bg-background/40 text-muted-foreground hover:border-accent/40 hover:text-foreground"
                                  )}
                                  aria-pressed={active}
                                >
                                  {tool.label}
                                </button>
                              );
                            })}
                          </div>
                        </FormField>

                        {/* Timeline (dropdown = less visual noise) */}
                        <FormField
                          label={t("request.fields.timelineLabel")}
                          hint={t("request.fields.timelineHint")}
                        >
                          <Select
                            value={formData.timeline || "none"}
                            onValueChange={(val) =>
                              setFormData((prev) => ({
                                ...prev,
                                timeline: val === "none" ? "" : val,
                              }))
                            }
                          >
                            <SelectTrigger className="h-11 bg-background/40">
                              <SelectValue
                                placeholder={t("request.fields.timelinePlaceholder")}
                              />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">
                                {t("request.timelineOptions.none")}
                              </SelectItem>
                              {localizedTimelineOptions.map((timelineOption) => (
                                <SelectItem
                                  key={timelineOption.value}
                                  value={timelineOption.value}
                                >
                                  {timelineOption.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormField>

                        {/* Notes (still optional, but calmer) */}
                        <FormField
                          label={t("request.fields.notesLabel")}
                          htmlFor="request-notes"
                          hint={t("request.fields.notesHint")}
                        >
                          <Textarea
                            id="request-notes"
                            value={formData.notes}
                            onChange={(e) =>
                              setFormData((prev) => ({
                                ...prev,
                                notes: e.target.value,
                              }))
                            }
                            rows={3}
                            className="min-h-[96px] resize-none"
                            placeholder={t("request.fields.notesPlaceholder")}
                          />
                        </FormField>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              )}

              {/* What happens next - visible on both steps */}
              <div className="border-t border-border pt-6">
                <h3 className="mb-4 text-sm font-semibold text-foreground">
                  {t("request.whatNext.title")}
                </h3>
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/20">
                      <Clock className="h-4 w-4 text-accent" />
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {whatNextItems[0]}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/20">
                      <Shield className="h-4 w-4 text-accent" />
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {whatNextItems[1]}
                    </span>
                  </div>
                </div>
              </div>
              {/* Last child, so it never shifts the spacing of the real fields */}
              <Honeypot ref={honeypotRef} />
            </DialogBody>

            <DialogFooter>
              {step === 1 ? (
                <NavigationButtons
                  showBack={false}
                  nextLabel={t("request.cta.continue")}
                />
              ) : (
                <NavigationButtons
                  onBack={handleBack}
                  loading={isSubmitting}
                  showBack={true}
                  isLastStep={true}
                  backLabel={t("request.cta.back")}
                  submitLabel={t("request.cta.submit")}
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
