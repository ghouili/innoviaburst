export { onRenderClient };

import { hydrateRoot } from "react-dom/client";
import { captureAttribution } from "@/lib/attribution";
import { startMetrics } from "@/lib/metrics";
import { HelmetProvider } from "react-helmet-async";
import { BrowserRouter } from "react-router-dom";
import type { OnRenderClientAsync } from "vike/types";
import i18n from "@/i18n";
import { basenameFor, getLocaleFromPath } from "@/lib/i18n-routing";

const onRenderClient: OnRenderClientAsync = async (pageContext) => {
  captureAttribution(); // first page of the visit: utm_* and referring host, sessionStorage only
  startMetrics(); // privacy-first page views, form starts and email clicks (src/lib/metrics.ts)
  const Page = (pageContext as { Page?: () => JSX.Element }).Page;
  if (!Page) return;

  const locale = getLocaleFromPath(window.location.pathname);
  if (i18n.language !== locale) {
    await i18n.changeLanguage(locale);
  }

  const root = document.getElementById("root");
  if (!root) return;

  hydrateRoot(
    root,
    <HelmetProvider>
      <BrowserRouter
        basename={basenameFor(locale)}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Page />
      </BrowserRouter>
    </HelmetProvider>,
  );
};
