import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { SiteLink as Link } from "@/components/SiteLink";
import { SeoHead, buildAlternates, siteUrl } from "@/components/SeoHead";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CookieConsent } from "@/components/CookieConsent";
import { BookingModal } from "@/components/BookingModal";
import { SkipLink } from "@/components/SkipLink";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { breadcrumbJsonLd, orgJsonLd, websiteJsonLd } from "@/seo/jsonld";

// Vendor names are brand names and stay literal; the i18n key references the
// `subprocessorsPage.vendors.<key>` object for purpose/dataCategories/location/notes.
//
// Only vendors this website actually uses are listed, each one verifiable in the
// code: EmailJS carries every form (src/lib/submit-lead.ts) and the Meta Pixel
// loads only with marketing consent (src/lib/meta-pixel.ts). Vendors used on a
// client project are listed in that project's DPA, not here. Add a row only when
// the site really starts using the vendor.
const subprocessors = [
  { name: "EmailJS", key: "emailjs" },
  // loaded only when a visitor sends a form (src/lib/human-check.ts, labs/v2/src/human-check.js)
  { name: "Google reCAPTCHA", key: "recaptcha" },
  { name: "Meta Platforms (Meta Pixel)", key: "metaPixel" },
  // The host is not named anywhere in this repository, so the row does not
  // name it either. Its label comes from the translations.
  { name: null, key: "hosting" },
];

export default function SubprocessorsPage() {
  const { t } = useTranslation();
  const [bookingOpen, setBookingOpen] = useState(false);

  const jsonLd = useMemo(
    () => [
      orgJsonLd(),
      websiteJsonLd(),
      breadcrumbJsonLd([
        { name: "Home", url: siteUrl },
        { name: "Trust", url: `${siteUrl}/trust` },
        { name: "Sub-processors", url: `${siteUrl}/subprocessors` },
      ]),
    ],
    []
  );

  return (
    <>
      <SeoHead
        title={t("seo.subprocessors.title")}
        description={t("seo.subprocessors.description")}
        canonicalPath="/subprocessors"
        alternates={buildAlternates("/subprocessors")}
        jsonLd={jsonLd}
      />

      <SkipLink />
      <Navbar onBookingClick={() => setBookingOpen(true)} />

      <main id="main-content" className="page-main min-h-screen">
        <section className="section-y">
          <div className="container mx-auto px-4 lg:px-6 max-w-5xl">
            <Link to="/trust" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
              <ArrowLeft className="w-4 h-4" />
              {t("subprocessorsPage.back")}
            </Link>

            <p className="eyebrow mb-5">{t("sectionLabels.legal")}</p>
            <h1 className="display-1 mb-6">{t("subprocessorsPage.title")}</h1>
            <p className="lede mb-12 max-w-2xl">
              {t("subprocessorsPage.intro")}
            </p>

            {/* Sub-processors Table */}
            <div className="overflow-x-auto mb-6" tabIndex={0} role="region" aria-label={t("subprocessorsPage.title")}>
              <table className="w-full text-sm border-t border-input">
                <thead>
                  <tr>
                    <th className="py-4 px-4 text-left font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground">{t("subprocessorsPage.table.vendor")}</th>
                    <th className="py-4 px-4 text-left font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground">{t("subprocessorsPage.table.purpose")}</th>
                    <th className="py-4 px-4 text-left font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground">{t("subprocessorsPage.table.dataCategories")}</th>
                    <th className="py-4 px-4 text-left font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground">{t("subprocessorsPage.table.location")}</th>
                    <th className="py-4 px-4 text-left font-mono text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground">{t("subprocessorsPage.table.notes")}</th>
                  </tr>
                </thead>
                <tbody>
                  {subprocessors.map((sp, i) => (
                    <tr key={i} className="border-t border-border hover:bg-muted/30 transition-colors">
                      <td className="py-4 px-4 font-medium text-foreground">{sp.name ?? t(`subprocessorsPage.vendors.${sp.key}.name`)}</td>
                      <td className="py-4 px-4 text-muted-foreground">{t(`subprocessorsPage.vendors.${sp.key}.purpose`)}</td>
                      <td className="py-4 px-4 text-muted-foreground">{t(`subprocessorsPage.vendors.${sp.key}.dataCategories`)}</td>
                      <td className="py-4 px-4 text-muted-foreground">{t(`subprocessorsPage.vendors.${sp.key}.location`)}</td>
                      <td className="py-4 px-4 text-muted-foreground text-xs">{t(`subprocessorsPage.vendors.${sp.key}.notes`)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mb-12 text-sm font-medium text-foreground">
              {t("subprocessorsPage.projectNote")}
            </p>

            {/* Notes */}
            <div className="space-y-4">
              <div className="row-top pb-4">
                <h2 className="display-3 mb-3">{t("subprocessorsPage.updates.title")}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("subprocessorsPage.updates.body")}
                </p>
              </div>

              <div className="row-top pb-4">
                <h2 className="display-3 mb-3">{t("subprocessorsPage.fullList.title")}</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  {t("subprocessorsPage.fullList.body")}
                </p>
                {/* An email request, like the Trust Pack buttons. Not the call form. */}
                <Button variant="outline" size="sm" asChild>
                  <a href={`mailto:contact@innoviaburst.com?subject=${encodeURIComponent(t("subprocessorsPage.fullList.mailSubject"))}`}>
                    {t("subprocessorsPage.fullList.cta")}
                    <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
      <CookieConsent />
      <BookingModal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} />
    </>
  );
}
