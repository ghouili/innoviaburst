import { AlertCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

const INBOX = "contact@innoviaburst.com";

interface LeadFailureNoticeProps {
  /** What the visitor entered, so the email they send is the same request. */
  subject: string;
  lines: [string, string | undefined][];
  className?: string;
}

/**
 * Shown when a lead could not be sent. It stays on screen (a toast disappears), says so plainly
 * and offers the same request by email, pre-filled, so the visitor never has to type it again.
 * Same rule as the V2 contact page: never a silent failure.
 */
export function LeadFailureNotice({ subject, lines, className }: LeadFailureNoticeProps) {
  const { t } = useTranslation();
  const body = lines.filter(([, v]) => v && v.trim()).map(([k, v]) => `${k}: ${v}`).join("\n");
  const href = `mailto:${INBOX}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return (
    <p role="alert" className={`flex items-start gap-1.5 text-sm text-destructive-strong ${className ?? ""}`}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        {t("leadFailure.message", "That did not go through. You can send the same request by email:")}{" "}
        <a href={href} className="font-semibold underline underline-offset-2">
          {INBOX}
        </a>
      </span>
    </p>
  );
}
