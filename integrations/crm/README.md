# Website enquiries → HubSpot (preparation, V2.1.1)

**Status:** logic ready and tested against a mocked HubSpot (`node --test integrations/crm/lead-sync.test.mjs`, run in CI). **Not connected:**
- no credential exists yet;
- the HubSpot session is expired;
- nothing has been imported or synced.

Spec: `docs/v2.1.1/CRM-INTEGRATION-SPEC.md` (branch `v2.1.1/docs`). It builds on marketing's inactive n8n draft. Reuse that draft, and replace its parser and HubSpot nodes with `lead-sync.mjs`.

## What `lead-sync.mjs` guarantees (each one is tested)

- **Dedupe:**
  - by reference: the same `IB-…` twice is a no-op;
  - by email: contact upsert with `idProperty=email`;
  - by company domain: search before create, and free-mail domains never create a company.
- **No downgrade:**
  - lifecycle `lead` and `ib_acquisition_source` are set only when the contact is created;
  - a returning contact gets Lead Status `OPEN`.
- **No deal and no marketing subscription are ever created.**
  - Opportunity criteria: a business domain, a known service, and a real description.
  - These only raise the reply task's priority and remind the human to create the deal at "Discovery call booked".
- **No outbound message to the visitor.**
- **Retries:** 429 and 5xx are retried with backoff (Retry-After honoured). A persistent failure is logged as `{reference, step, status}`, with no personal data, and thrown, so n8n's error workflow alerts contact@. The reference is *not* marked done, so a re-run completes it.
- **Free text** (the message) goes only into the note. The reCAPTCHA token is never stored.

## Ingestion (decision for the owner)

The spec's original path, a Zoho filter then **IMAP**, is **not available**: the free Zoho plan has no IMAP (dashboard report, 2026-12-10).

**Recommended free path: the Gmail "Sent" copy.**
- EmailJS sends T01 through the connected Gmail account, so every enquiry that was *actually sent* (after reCAPTCHA, once enforced) is in that account's Sent mail.
- An n8n **Gmail trigger** (OAuth, read-only scope, label `SENT`, subject starts with `New `) reads it.
- It needs no site change and no public webhook, and keeps reCAPTCHA protection.
- Email stays the system of record.

Prerequisite: add an `ib-meta v1` block to T01 so parsing never depends on the HTML layout. Paste the block below at the end of the template, in a small grey font. It must stay in the template exactly:

```
--- ib-meta v1 ---
reference: {{reference}}
reply_to: {{reply_to}}
from_name: {{from_name}}
company: {{company}}
lang_fr: {{lang_fr}}
lang_en: {{lang_en}}
lead_type: {{lead_type}}
request_key: {{request_key}}
request_topic: {{request_topic}}
timeline: {{timeline}}
page: {{page}}
submitted_at: {{submitted_at}}
utm_source: {{utm_source}}
utm_medium: {{utm_medium}}
utm_campaign: {{utm_campaign}}
utm_content: {{utm_content}}
referrer: {{referrer}}
landing_page: {{landing_page}}
--- end ib-meta ---
```

The message body stays where it is. The n8n flow passes it to `normalizeLead(fields, { message })` from the email's message section.

## Go-live checklist (owner / Claude Desktop, then this session)

1. Sign in to HubSpot as the CRM owner.
   - Create a Service Key or the n8n HubSpot OAuth2 credential.
   - Store it **only in n8n**.
   - Add the `ib_requested_service` options Mobile app, Advice or scoping, and Training.
2. **Reconcile before syncing anything:**
   - export the current 103 companies and 46 contacts;
   - check for duplicates by domain and by email;
   - fix them in HubSpot by hand.
   - **No bulk import.**
3. Harden n8n.innoviaburst.com: editor login (with 2FA if available), `N8N_ENCRYPTION_KEY`, version noted, export as backup.
4. Contract test: one sync of a **labelled test enquiry** against the real account. Check the `PATHS` endpoints, then delete the test records.
5. Activate. Watch the first 5 real enquiries. The email remains the fallback throughout.
