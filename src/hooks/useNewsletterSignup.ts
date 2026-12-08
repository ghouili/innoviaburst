import { useState, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { submitLead } from "@/lib/submit-lead";
import { isHoneypotFilled } from "@/lib/honeypot";

// Consent configuration - update version when consent text changes
export const NEWSLETTER_CONSENT_VERSION = "1.0";

// There is no mailing-list tool behind these forms: a signup is one email to the
// studio and the address is added by hand. The wording says so.
export const NEWSLETTER_CONSENT_TEXT =
  "I agree to receive occasional emails from InnoviaBurst about automation, new templates and our services. We add you by hand and you can ask us to stop at any time.";

export const NEWSLETTER_CONSENT_TEXT_SHORT =
  "Send me automation notes and updates. We add you by hand and you can ask us to stop at any time.";

export type NewsletterPlacement = "footer" | "inline" | "library" | "trust-sidebar";

export interface NewsletterFormData {
  email: string;
  name?: string;
  consent: boolean;
}

export interface NewsletterSubmitData extends NewsletterFormData {
  placement: NewsletterPlacement;
  leadMagnet?: string;
  consentVersion: string;
  consentText: string;
  sourcePath: string;
}

export interface UseNewsletterSignupOptions {
  placement: NewsletterPlacement;
  leadMagnet?: string;
  consentText?: string;
}

export interface UseNewsletterSignupReturn {
  formData: NewsletterFormData;
  setFormData: React.Dispatch<React.SetStateAction<NewsletterFormData>>;
  isLoading: boolean;
  isSuccess: boolean;
  error: string | null;
  errorType: string | null;
  /** Which control the current validation error belongs to, if any. */
  errorField: "email" | "consent" | null;
  submit: (e?: React.FormEvent) => Promise<void>;
  reset: () => void;
}

// Email validation regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Analytics helper
function fireAnalyticsEvent(eventName: string, properties: Record<string, unknown>) {
  window.dispatchEvent(
    new CustomEvent("analytics", {
      detail: { event: eventName, ...properties },
    })
  );
}

export function useNewsletterSignup({
  placement,
  leadMagnet,
  consentText = NEWSLETTER_CONSENT_TEXT,
}: UseNewsletterSignupOptions): UseNewsletterSignupReturn {
  const { t } = useTranslation();
  const location = useLocation();
  
  const [formData, setFormData] = useState<NewsletterFormData>({
    email: "",
    name: "",
    consent: false,
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<"email" | "consent" | null>(null);

  const reset = useCallback(() => {
    setFormData({ email: "", name: "", consent: false });
    setIsSuccess(false);
    setError(null);
    setErrorType(null);
    setErrorField(null);
  }, []);

  const validate = useCallback((): { message: string; field: "email" | "consent" } | null => {
    if (!formData.email.trim()) {
      return { message: t("newsletter.errors.emailRequired"), field: "email" };
    }
    if (!EMAIL_REGEX.test(formData.email.trim())) {
      return { message: t("newsletter.errors.emailInvalid"), field: "email" };
    }
    if (!formData.consent) {
      return { message: t("newsletter.errors.consentRequired"), field: "consent" };
    }
    return null;
  }, [formData.email, formData.consent, t]);

  // Once an error is showing, keep it in step with the values: it clears as soon
  // as the form becomes valid, and moves from the email to the consent box (or
  // back) when the first problem is fixed.
  useEffect(() => {
    if (errorType !== "validation") return;
    const current = validate();
    setError(current?.message ?? null);
    setErrorField(current?.field ?? null);
    if (!current) setErrorType(null);
  }, [validate, errorType]);

  const submit = useCallback(async (e?: React.FormEvent) => {
    if (e) {
      e.preventDefault();
    }

    // Validate
    const validationError = validate();
    if (validationError) {
      setError(validationError.message);
      setErrorField(validationError.field);
      setErrorType("validation");
      fireAnalyticsEvent("newsletter_form_error", {
        placement,
        errorType: "validation",
      });
      return;
    }

    // Honeypot: a filled decoy field means a script, not a person. Show the normal
    // success state and send nothing.
    if (isHoneypotFilled(e?.currentTarget as HTMLFormElement | undefined)) {
      setError(null);
      setIsSuccess(true);
      return;
    }

    setIsLoading(true);
    setError(null);
    setErrorType(null);
    setErrorField(null);

    // Fire submit event
    fireAnalyticsEvent("newsletter_form_submit", {
      placement,
      leadMagnet,
    });

    const submitData: NewsletterSubmitData = {
      ...formData,
      placement,
      leadMagnet,
      consentVersion: NEWSLETTER_CONSENT_VERSION,
      consentText,
      sourcePath: location.pathname,
    };

    const result = await submitLead({
      type: "newsletter",
      email: submitData.email.trim(),
      name: submitData.name?.trim() || undefined,
      consent: submitData.consent,
      consentVersion: submitData.consentVersion,
      consentText: submitData.consentText,
      source: submitData.placement,
      // No sourcePath here: submitLead adds the "Page" row itself, once.
      extra: { leadMagnet: submitData.leadMagnet },
    });

    if (result.ok) {
      setIsSuccess(true);
      fireAnalyticsEvent("newsletter_form_success", {
        placement,
        requiresConfirmation: false, // single opt-in: no confirmation email is sent
      });
    } else {
      // Every failure is shown. This used to fake success on a network error,
      // which meant a subscriber who never subscribed saw a confirmation.
      setError(t("newsletter.errors.generic"));
      setErrorType(result.reason);
      fireAnalyticsEvent("newsletter_form_error", {
        placement,
        errorType: result.reason,
      });
    }

    setIsLoading(false);
  }, [formData, validate, placement, leadMagnet, consentText, location.pathname, t]);

  return {
    formData,
    setFormData,
    isLoading,
    isSuccess,
    error,
    errorType,
    errorField,
    submit,
    reset,
  };
}
