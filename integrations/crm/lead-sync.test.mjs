// node --test integrations/crm/  (mocked HubSpot: no network, no credentials)
import test from "node:test";
import assert from "node:assert/strict";
import { parseIbMeta, normalizeLead, syncLead, hubspot, meetsOpportunityCriteria } from "./lead-sync.mjs";

const EMAIL = `New enquiry...
--- ib-meta v1 ---
reference: IB-261210-ABCDE
reply_to: Ada.Lovelace@Analytical.example
from_name: Ada Lovelace
company: Analytical Engines
lang_fr:
lang_en: 1
lead_type: request
request_key: automate
request_topic: Automate a workflow
timeline: Within a month
utm_source: linkedin
utm_medium: social
utm_campaign: c1
landing_page: /en/
--- end ib-meta ---`;
const MESSAGE = "We route inbound demo requests by hand and lose about a day per lead. We want it automated.";

function mockHubSpot({ existingContact = null, existingCompany = null, failures = {} } = {}) {
  const calls = [];
  let n = 100;
  const fetch = async (url, init) => {
    const path = url.replace("https://api.hubapi.com", "");
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ method: init.method, path, body, auth: init.headers.authorization });
    const key = `${init.method} ${path.split("/").slice(0, 5).join("/")}`;
    if (failures[key]?.length) { const status = failures[key].shift(); return { ok: false, status, headers: new Map([["retry-after", "0"]]), json: async () => ({}) }; }
    const ok = (json, status = 200) => ({ ok: true, status, headers: new Map(), json: async () => json });
    if (path.endsWith("/contacts/search")) return ok({ results: existingContact ? [existingContact] : [] });
    if (path.endsWith("/contacts/batch/upsert")) return ok({ results: [{ id: existingContact?.id || "c1" }] });
    if (path.endsWith("/companies/search")) return ok({ results: existingCompany ? [existingCompany] : [] });
    if (init.method === "PUT") return ok(null, 204);
    return ok({ id: String(n++) }, 201);
  };
  return { fetch, calls };
}
const deps = (fetch, seen = new Set(), logs = []) => ({ call: hubspot({ token: "test-token", fetch, sleep: async () => {} }), seen, log: (e, d) => logs.push([e, d]), now: () => Date.UTC(2026, 11, 10) });

test("parses the ib-meta block and normalizes the lead", () => {
  const lead = normalizeLead(parseIbMeta(EMAIL), { message: MESSAGE });
  assert.equal(lead.email, "ada.lovelace@analytical.example");
  assert.deepEqual([lead.firstname, lead.lastname, lead.language, lead.service, lead.domain], ["Ada", "Lovelace", "en", "AI Workflow Automation", "analytical.example"]);
  assert.ok(lead.attribution.some(([k, v]) => k === "utm_campaign" && v === "c1"));
  assert.equal(parseIbMeta("no block"), null);
  assert.equal(normalizeLead({ reply_to: "nope", reference: "IB-261210-ABCDE" }).error, "invalid_email");
});

test("new contact: lead + NEW + source, company searched then created and associated, note + task, no deal", async () => {
  const { fetch, calls } = mockHubSpot();
  const logs = [];
  const r = await syncLead(normalizeLead(parseIbMeta(EMAIL), { message: MESSAGE }), deps(fetch, new Set(), logs));
  assert.equal(r.status, "synced");
  const up = calls.find((c) => c.path.endsWith("/batch/upsert")).body.inputs[0];
  assert.equal(up.idProperty, "email");
  assert.deepEqual([up.properties.lifecyclestage, up.properties.hs_lead_status, up.properties.ib_acquisition_source], ["lead", "NEW", "Website form"]);
  assert.ok(calls.some((c) => c.path.endsWith("/companies/search")) && calls.some((c) => c.method === "POST" && c.path === "/crm/v3/objects/companies"));
  assert.ok(!calls.some((c) => /deals/.test(c.path)), "never creates a deal");
  assert.ok(!JSON.stringify(up).includes("subscri"), "never subscribes anyone to marketing");
  assert.ok(calls.every((c) => c.auth === "Bearer test-token"));
  assert.equal(r.qualifies, true);
  assert.ok(!JSON.stringify(logs).includes("ada"), "logs carry no personal data");
});

test("returning contact: OPEN, lifecycle and source untouched; existing company reused", async () => {
  const { fetch, calls } = mockHubSpot({ existingContact: { id: "c9", properties: { lifecyclestage: "opportunity" } }, existingCompany: { id: "co7" } });
  const r = await syncLead(normalizeLead(parseIbMeta(EMAIL), { message: MESSAGE }), deps(fetch));
  const p = calls.find((c) => c.path.endsWith("/batch/upsert")).body.inputs[0].properties;
  assert.equal(p.hs_lead_status, "OPEN");
  assert.equal(p.lifecyclestage, undefined);
  assert.equal(p.ib_acquisition_source, undefined);
  assert.equal(r.companyId, "co7");
  assert.ok(!calls.some((c) => c.method === "POST" && c.path === "/crm/v3/objects/companies"));
});

test("free-mail domain: no company; same reference twice: second is a no-op", async () => {
  const { fetch, calls } = mockHubSpot();
  const seen = new Set();
  const lead = normalizeLead({ ...parseIbMeta(EMAIL), reply_to: "ada@gmail.com" }, { message: MESSAGE });
  assert.equal((await syncLead(lead, deps(fetch, seen))).status, "synced");
  assert.ok(!calls.some((c) => c.path.includes("companies")));
  const before = calls.length;
  assert.equal((await syncLead(lead, deps(fetch, seen))).status, "duplicate");
  assert.equal(calls.length, before);
  assert.equal(meetsOpportunityCriteria(lead), false, "no business domain: not flagged as an opportunity");
});

test("429 and 5xx are retried; a persistent failure is logged with the step and thrown (n8n alert path)", async () => {
  const ok = mockHubSpot({ failures: { "POST /crm/v3/objects/contacts": [429, 503] } });
  assert.equal((await syncLead(normalizeLead(parseIbMeta(EMAIL), { message: MESSAGE }), deps(ok.fetch))).status, "synced");
  const bad = mockHubSpot({ failures: { "POST /crm/v3/objects/notes": [500, 500, 500, 500] } });
  const logs = [], seen = new Set();
  await assert.rejects(syncLead(normalizeLead(parseIbMeta(EMAIL), { message: MESSAGE }), deps(bad.fetch, seen, logs)), /notes -> 500/);
  assert.deepEqual(logs.at(-1), ["failed", { reference: "IB-261210-ABCDE", step: "create_note", status: 500 }]);
  assert.equal(seen.has("IB-261210-ABCDE"), false, "a failed sync is not marked done, so a retry can complete it");
  const auth = mockHubSpot({ failures: { "POST /crm/v3/objects/contacts": [401] } });
  await assert.rejects(syncLead(normalizeLead(parseIbMeta(EMAIL), { message: MESSAGE }), deps(auth.fetch)), /-> 401/);
});
