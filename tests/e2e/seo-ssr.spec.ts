import { test, expect } from "@playwright/test";

test("SEO: the automation catalogue is in the server-rendered HTML (not only after JavaScript)", async ({ request }) => {
  for (const [p, title] of [["/en/automations", "Lead-to-meeting routing"], ["/fr/automations", "Du prospect au rendez-vous"]]) {
    const html = (await (await request.get(p)).text()).replace(/<script[\s\S]*?<\/script>/g, "");
    expect(html, p).toContain(title);
    expect(html, p).not.toMatch(/animate-pulse/); // no skeleton placeholders in place of the cards
  }
});
