import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StickyNextStepProps {
  onRequestClick: () => void;
  onBookClick: () => void;
}

export function StickyNextStep({
  onRequestClick,
  onBookClick,
}: StickyNextStepProps) {
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Show after scrolling past the hero (approximately 600px)
    const handleScroll = () => setIsVisible(window.scrollY > 600);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (!isVisible) return null;

  // .above-cookie-banner: the bar sits on top of the cookie banner, never under it.
  return (
    <div
      className="above-cookie-banner fixed left-0 right-0 z-[80] bg-card/95 backdrop-blur-md border-t border-border shadow-lg animate-fade-in"
      role="navigation"
      aria-label={t("stickyBar.label")}
    >
      <div className="container mx-auto px-4 py-3">
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="hero"
            size="default"
            onClick={onRequestClick}
            className="min-h-[44px] gap-2"
          >
            {t("stickyBar.primaryCta")}
            <ArrowRight className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="default"
            onClick={onBookClick}
            className="min-h-[44px] gap-2 hidden sm:inline-flex"
          >
            <Calendar className="w-4 h-4" />
            {t("stickyBar.secondaryCta")}
          </Button>
        </div>
      </div>
    </div>
  );
}
