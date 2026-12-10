/**
 * Website enquiry -> HubSpot (Free) sync logic, V2.1.1. Runs inside n8n (paste into a Code node, or import as a
 * module) and in tests with a mocked fetch. No credential lives here: the caller passes the token from an n8n
 * credential. Design and rules: docs/v2.1.1/CRM-INTEGRATION-SPEC.md.
 *
 *   parseIbMeta(emailText)        -> fields from the "--- ib-meta v1 ---" block of the T01 email
 *   normalizeLead(fields)         -> validated lead (or { error })
 *   syncLead(lead, deps)          -> { status: "synced" | "duplicate" | "skipped", ... } ; throws after retries
 *
 * Rules: dedupe by reference (store) and by email (contact upsert); company only for business domains, searched
 * by domain before any create; lifecycle "lead" only on create (never downgrade); Lead Status NEW on create, OPEN on
 * a returning contact; free text only in the note; a human task to reply; NO deal is created (deals are manual at
 * "Discovery call booked"; the task flags enquiries that meet the opportunity criteria); NO email to the visitor;
 * NO marketing subscription is ever set.
 */

export const PATHS = {
  // HubSpot v3/v4 object APIs. Verify against the account at go-live (contract test in the spec).
  upsertContacts: "/crm/v3/objects/contacts/batch/upsert",
  searchContacts: "/crm/v3/objects/contacts/search",
  searchCompanies: "/crm/v3/objects/companies/search",
  createCompany: "/crm/v3/objects/companies",
  createNote: "/crm/v3/objects/notes",
  createTask: "/crm/v3/objects/tasks",
  associate: (from, fromId, to, toId) => `/crm/v4/objects/${from}/${fromId}/associations/default/${to}/${toId}`,
};

const FREE_MAIL = new Set(["gmail.com", "googlemail.com", "outlook.com", "outlook.fr", "hotmail.com", "hotmail.fr", "live.com", "live.fr", "msn.com", "yahoo.com", "yahoo.fr", "icloud.com", "me.com", "proton.me", "protonmail.com", "gmx.com", "gmx.fr", "gmx.de", "laposte.net", "orange.fr", "free.fr", "sfr.fr", "wanadoo.fr", "aol.com", "topnet.tn", "planet.tn"]);

// request_key (V2 intake) -> ib_requested_service option labels (marketing's dropdown; new options pending owner)
export const SERVICE = { automate: "AI Workflow Automation", integrate: "Integration Sprint", product: "MVP Sprint", web: "Website or web app", mobile: "Mobile app", consulting: "Advice or scoping", training: "Training" };

/** Opportunity criteria (spec §3): a human creates the deal; the task says when the enquiry qualifies. */
export function meetsOpportunityCriteria(lead) {
  return lead.leadType !== "newsletter" && !!lead.domain && !!lead.service && lead.message.length >= 40;
}

export function parseIbMeta(text) {
  const m = /---\s*ib-meta v1\s*---([\s\S]*?)---\s*end ib-meta\s*---/i.exec(String(text || ""));
  if (!m) return null;
  const out = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

const clip = (s, n) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);

export function normalizeLead(f, extra = {}) {
  const email = clip(f.reply_to, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) return { error: "invalid_email" };
  const reference = clip(f.reference, 20);
  if (!/^IB-\d{6}-[A-HJ-NP-Z2-9]{5}$/.test(reference)) return { error: "invalid_reference" };
  const name = clip(f.from_name, 120);
  const [firstname, ...rest] = name && name.toLowerCase() !== email ? name.split(/\s+/) : [""];
  const domain = email.split("@")[1];
  return {
    email, reference, firstname: firstname || "", lastname: rest.join(" "),
    company: clip(f.company, 120),
    domain: FREE_MAIL.has(domain) ? "" : domain,
    language: f.lang_fr === "1" ? "fr" : f.lang_en === "1" ? "en" : "",
    leadType: clip(f.lead_type || "request", 20),
    service: SERVICE[clip(f.request_key, 32)] || "",
    topic: clip(f.request_topic, 80), timeline: clip(f.timeline, 80),
    message: clip(extra.message ?? f.message, 5000),
    attribution: ["utm_source", "utm_medium", "utm_campaign", "utm_content", "referrer", "landing_page", "page", "submitted_at"]
      .map((k) => [k, clip(f[k], 200)]).filter(([, v]) => v),
  };
}

/** HubSpot HTTP with retries: 429 and 5xx are retried with backoff (Retry-After honoured), others fail at once. */
export function hubspot({ token, fetch: f = globalThis.fetch, base = "https://api.hubapi.com", retries = 3, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  return async function call(method, path, body) {
    for (let attempt = 0; ; attempt++) {
      const res = await f(base + path, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      if (res.ok) return res.status === 204 ? null : res.json();
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= retries) {
        const err = new Error(`HubSpot ${method} ${path.split("?")[0]} -> ${res.status}`);
        err.status = res.status; throw err;
      }
      const ra = Number(res.headers?.get?.("retry-after"));
      await sleep(Number.isFinite(ra) && ra > 0 ? ra * 1000 : 500 * 2 ** attempt);
    }
  };
}

/**
 * deps: { call (from hubspot()), seen: { has(ref), add(ref) } (n8n static data), log(event, detail), now() }
 * log never receives the message or the email address: only the reference and the step.
 */
export async function syncLead(lead, { call, seen, log = () => {}, now = () => Date.now() }) {
  if (lead.error) { log("skipped", { reason: lead.error }); return { status: "skipped", reason: lead.error }; }
  if (seen.has(lead.reference)) { log("duplicate", { reference: lead.reference }); return { status: "duplicate" }; }
  const step = async (name, fn) => { try { return await fn(); } catch (e) { log("failed", { reference: lead.reference, step: name, status: e.status }); throw e; } };

  // contact: exists? (decides NEW vs OPEN and whether lifecycle may be set)
  const found = await step("search_contact", () => call("POST", PATHS.searchContacts, { filterGroups: [{ filters: [{ propertyName: "email", operator: "EQ", value: lead.email }] }], properties: ["lifecyclestage"], limit: 1 }));
  const existing = found?.results?.[0];
  const props = { email: lead.email, hs_lead_status: existing ? "OPEN" : "NEW" };
  if (lead.firstname) props.firstname = lead.firstname;
  if (lead.lastname) props.lastname = lead.lastname;
  if (lead.company) props.company = lead.company;
  if (lead.language) props.hs_language = lead.language;
  if (lead.service) props.ib_requested_service = lead.service;
  if (!existing) { props.lifecyclestage = "lead"; props.ib_acquisition_source = "Website form"; }
  const up = await step("upsert_contact", () => call("POST", PATHS.upsertContacts, { inputs: [{ idProperty: "email", id: lead.email, properties: props }] }));
  const contactId = up?.results?.[0]?.id;
  if (!contactId) throw Object.assign(new Error("HubSpot upsert returned no id"), { status: 0 });

  // company: business domains only, search before create (API-created companies are not deduplicated)
  let companyId = null;
  if (lead.domain) {
    const c = await step("search_company", () => call("POST", PATHS.searchCompanies, { filterGroups: [{ filters: [{ propertyName: "domain", operator: "EQ", value: lead.domain }] }], limit: 1 }));
    companyId = c?.results?.[0]?.id || (await step("create_company", () => call("POST", PATHS.createCompany, { properties: { domain: lead.domain, name: lead.company || lead.domain } }))).id;
    await step("associate_company", () => call("PUT", PATHS.associate("contact", contactId, "company", companyId)));
  }

  // note (free text lives only here) + human task to reply
  const body = [`Website enquiry ${lead.reference}`, lead.topic && `Topic: ${lead.topic}`, lead.timeline && `Timeline: ${lead.timeline}`, "", lead.message, "",
    lead.attribution.length ? "Attribution:\n" + lead.attribution.map(([k, v]) => `${k}: ${v}`).join("\n") : ""].filter((x) => x !== false && x !== undefined).join("\n");
  const note = await step("create_note", () => call("POST", PATHS.createNote, { properties: { hs_timestamp: new Date(now()).toISOString(), hs_note_body: body } }));
  await step("associate_note", () => call("PUT", PATHS.associate("note", note.id, "contact", contactId)));
  const qualifies = meetsOpportunityCriteria(lead);
  const task = await step("create_task", () => call("POST", PATHS.createTask, { properties: {
    hs_timestamp: new Date(now() + 24 * 3600e3).toISOString(), hs_task_status: "NOT_STARTED", hs_task_priority: qualifies ? "HIGH" : "MEDIUM",
    hs_task_subject: `Reply to website enquiry ${lead.reference}`,
    hs_task_body: qualifies ? "Meets the opportunity criteria: if a discovery call is booked, create the deal at \"Discovery call booked\"." : "Reply by hand. Create a deal only when a discovery call is booked.",
  } }));
  await step("associate_task", () => call("PUT", PATHS.associate("task", task.id, "contact", contactId)));

  seen.add(lead.reference);
  log("synced", { reference: lead.reference, returning: !!existing, company: !!companyId, qualifies });
  return { status: "synced", contactId, companyId, noteId: note.id, taskId: task.id, returning: !!existing, qualifies };
}
