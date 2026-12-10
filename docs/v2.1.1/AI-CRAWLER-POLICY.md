# AI Crawler Policy for innoviaburst.com

Date: 2026-12-10. This is research only. Nothing in the repo or in Cloudflare was changed.

**Goal.** Stay visible in classic search (Google, Bing, Apple, DuckDuckGo) and in AI answer engines (ChatGPT search, Claude, Perplexity, Gemini/AI Overviews, Copilot, Meta AI, Mistral). Refuse use of the content for AI model training. This matches what `public/llms.txt` already says ("Do not use the content for model training or dataset creation without written consent").

**Current state.**
- `v2.1/public/robots.txt` allows everything. It explicitly allows `GPTBot`, which is OpenAI's training crawler, so it contradicts llms.txt.
- It lists `Claude-Web`, which Anthropic has deprecated.
- It has no admin or private `Disallow` rules, so there are none to carry over. The only other robots.txt is `labs/v2/public/robots.txt`, and `scripts/integrate-v2.mjs` never copies it.
- Cloudflare returns 403 to `PerplexityBot`, `GPTBot` and `ClaudeBot` (see TECHNICAL-SEO-AUDIT F4/F5).

---

## 1. What changed in late 2026

1. **A shared training opt-out token exists: `__usage_ai-training`.**
   - It comes from IETF Internet-Draft `draft-kelley-aipref-training-preference-signal-01` (16 Nov 2026; an individual draft with no formal IETF standing).
   - A group `User-Agent: __usage_ai-training` with `Disallow: /` states "no AI training" to every vendor that honours the token.
   - The `User-agent: *` group must not be treated as matching it.
   - The token controls content use only. It is not a crawl directive.
   - Who honours it and from when:
     - **Anthropic:** since 30 Oct 2026. A rule that names ClaudeBot wins over the shared signal.
     - **Microsoft Bing:** honoured as pages are crawled from 1 Feb 2027.
     - **Google:** support announced for early 2027. With no explicit Google-Extended rule, Google treats the token as a Google-Extended disallow.
     - **OpenAI:** its bots page does not mention the token.
2. **Microsoft now separates training from grounding.**
   - Training: the shared robots.txt token, or a page-level `<meta name="bingbot" content="ai-training:disallow">`.
   - Grounding (Copilot answers): page-level only, with the values `Allow` (default), `DisallowExtended` and `Disallow`.
   - `NoArchive` and `NoCache` stop meaning anything for training or grounding after 1 Mar 2027.
   - None of this changes eligibility for normal Bing results. Bingbot has no separate AI crawler, so **never block Bingbot**.
3. **Google has two separate controls.**
   - `Google-Extended` (robots token) covers Gemini model training **and Gemini-app grounding outside Search**.
   - AI Overviews and AI Mode are governed by a separate toggle in Search Console, the "Search generative AI control", now available worldwide.
   - Neither control affects ranking.
4. **Cloudflare replaced "Block AI Bots" and "Managed robots.txt"** (blog, 15 Sep 2026).
   - The replacement is per-domain **Search / Training / Agent** policies with the values Allow, *Disallow AI Training* (Training only), Block on pages with ads, and Block.
   - These are paired with **Bot Preference Sync**.

---

## 2. User-agent table

"Purpose" uses these labels: Search index, User fetch (a fetch triggered by a person's question), Training, Mixed. "robots.txt" records what the vendor's own docs say.

| Vendor | Token | Purpose | Honours robots.txt? (vendor statement) | Official doc | Decision |
|---|---|---|---|---|---|
| (shared) | `__usage_ai-training` | Training preference signal only (no crawler) | It is a robots.txt policy token. Anthropic honours it now, Bing from 2027-02-01, Google from early 2027 | IETF draft; Bing blog; Google blog | **Disallow** |
| Google | `Googlebot` | Search index (Search, Images, News, Discover) | Yes | developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers | Allow |
| Google | `Google-Extended` | Control token, not a crawler. Covers **training + Gemini-app grounding** outside Search. **MIXED** | Yes (token read on Googlebot/GoogleOther fetches) | developers.google.com/crawling/docs/google-extended | **Disallow** (see cost note) |
| Google | `GoogleOther` / `-Image` / `-Video` | Generic R&D crawls; affects no product | Yes | google-common-crawlers | Allow (default `*`). Training use is still governed by Google-Extended |
| Google | `Google-CloudVertexBot` | Crawls only when the site owner sets up a Vertex AI Agent | Yes | google-common-crawlers | Allow (default `*`), inert |
| Microsoft | `Bingbot` | Search index **and** Copilot grounding **and** (default-allowed) training. **MIXED**, one crawler | Yes. Training and grounding are separate use preferences (shared token / meta), not crawl rules | blogs.bing.com/search/2026/10/your-content-your-choice-clearer-preferences-for-training-and-grounding/ | Allow. Training refused through `__usage_ai-training` |
| OpenAI | `OAI-SearchBot` | Search index for ChatGPT search | Yes. "Sites that are opted out of OAI-SearchBot will not be shown in ChatGPT search answers" | developers.openai.com/api/docs/bots | Allow |
| OpenAI | `ChatGPT-User` | User fetch (ChatGPT, Custom GPTs, GPT Actions) | **"robots.txt rules may not apply"** | same | Allow |
| OpenAI | `GPTBot` | Training. "Disallowing GPTBot indicates a site's content should not be used in training" | Yes | same | **Disallow** |
| OpenAI | `OAI-AdsBot` | Checks landing pages submitted as ads; not used for training | Not stated | same | Allow (default `*`), irrelevant |
| Anthropic | `ClaudeBot` | Training | Yes (also Crawl-delay). A ClaudeBot rule overrides the shared signal | support.claude.com/en/articles/8896518 (page dated 4 Nov 2026) | **Disallow** |
| Anthropic | `Claude-SearchBot` | Search index | Yes | same | Allow |
| Anthropic | `Claude-User` | User fetch | **Yes.** Anthropic's general statement covers all its bots, unlike OpenAI/Perplexity. Blocking it reduces visibility in user-directed search | same | Allow |
| Anthropic | `Claude-Web`, `anthropic-ai` | Obsolete | No longer in use. The current help article does not list them | Not on current docs (deprecation reported by SEJ) | Remove from file |
| Perplexity | `PerplexityBot` | Search index. "not used to crawl content for AI foundation models" | Yes (vendor recommends allowing it) | docs.perplexity.ai/guides/bots | Allow |
| Perplexity | `Perplexity-User` | User fetch; not used for training | **"generally ignores robots.txt rules"** | same | Allow |
| Apple | `Applebot` | Search (Spotlight, Siri, Safari). Data "may" also train Apple foundation models. **MIXED** | Yes. Falls back to Googlebot rules if Applebot isn't named. Ignores crawl-delay | support.apple.com/en-us/119829 | Allow |
| Apple | `Applebot-Extended` | Control token, does not crawl. Opts Applebot data out of foundation-model training | N/A (token). "Webpages that disallow Applebot-Extended can still be included in search results" | same | **Disallow** |
| Common Crawl | `CCBot` | Open web archive, widely reused for training datasets. **MIXED** (research + training) | Yes | commoncrawl.org/ccbot | **Disallow** |
| Meta | `meta-externalagent` | Product indexing **and** "training foundation AI models". **MIXED** | Yes | developers.facebook.com/docs/sharing/webmasters/web-crawlers/ | **Disallow** |
| Meta | `meta-webindexer` | AI search for Meta AI. "helps us cite and link to your content in Meta's AI products" | Yes | same | Allow |
| Meta | `meta-externalfetcher` | User fetch for agentic features | "may bypass robots.txt rules" | same | Allow |
| Meta | `facebookexternalhit` | Link previews when shared on Meta apps | Mostly. May bypass for security/integrity checks | same | Allow (existing rule) |
| Meta | `FacebookBot` | Not on Meta's current doc (historically a speech-model training crawler) | Unknown | none current | **Disallow** (no cost) |
| Meta | `meta-externalads` | Ads products | Yes | same | Allow (default `*`) |
| Amazon | `Amazonbot` | Improves Amazon products; "may be used to train Amazon AI models". **MIXED** | Yes. Honours page-level `noarchive` as "do not train" | developer.amazon.com/amazonbot | **Disallow** |
| Amazon | `Amzn-SearchBot` | Search (Alexa, etc.). "does not crawl content for generative AI model training" | Yes. If not named, copies rules given to other search bots | same | Allow |
| Amazon | `Amzn-User` | User fetch (Alexa live answers); no training | "may not follow all robots.txt directives" | same | Allow |
| ByteDance | `Bytespider` | Toutiao search + ByteDance AI training (per secondary sources). **MIXED** | Claimed in ByteDance docs (zhanzhang.toutiao.com, **not fetched**). Third parties report violations | (not verified) | **Disallow** + enforce at Cloudflare |
| Cohere | `cohere-training-data-crawler`, `cohere-ai` | Cohere says it currently runs **no** web crawlers ("N/A" table). These tokens come from third-party lists | Cohere policy: crawlers must respect robots.txt | docs.cohere.com/docs/cohere-web-crawlers | **Disallow** (precautionary, no cost) |
| DuckDuckGo | `DuckAssistBot` | Real-time fetch for AI-assisted answers. "This data is not used in any way to train AI models" | Yes (opt-out within 72 h) | duckduckgo.com/duckduckgo-help-pages/results/duckassistbot | Allow |
| DuckDuckGo | `DuckDuckBot` | Search index | (not re-checked; standard) | duckduckgo.com help | Allow |
| Mistral | `MistralAI-User` | User fetch in Vibe; not training | Its rules "govern which sites these user requests can be made to" (i.e. honoured) | docs.mistral.ai/robots | Allow |
| Mistral | `MistralAI-Index` | Search index for Mistral search; "not used for generative AI training of any kind" | Not addressed | same | Allow |
| Mistral | `MistralAI-Training` | Training | Yes ("Webmasters can disallow this user agent") | same | **Disallow** |
| X | `Twitterbot` | Link cards | (not re-checked) | n/a | Allow (existing rule) |

### Mixed-purpose tokens: what blocking costs

- **Google-Extended (Disallow).**
  - Costs: Gemini-app grounding citations and clicks. Google's Oct 2026 blog: "Sites that explicitly allow Google-Extended are eligible to appear in Gemini Apps responses and receive clicks through grounding."
  - Does **not** cost Google Search, AI Overviews or AI Mode. Those stay on as long as the Search Console "Search generative AI control" is left at its default (opted in).
  - This is the one real trade-off in the policy. If Gemini-app citations matter more than the training refusal, flip it to Allow. Google offers no way to allow grounding while refusing training.
- **Bingbot (Allow).** Blocking it would remove the site from Bing, Yahoo, DuckDuckGo's Bing-sourced results and Copilot all at once. Refuse training through `__usage_ai-training` instead. Do **not** use `noarchive`/`nocache`: until 1 Mar 2027 Bing reads those as grounding opt-outs too.
- **Applebot (Allow) / Applebot-Extended (Disallow).** No cost. Apple says the Extended rules are not considered in search ranking.
- **Amazonbot (Disallow).** This may reduce use of the content in some Amazon answer features that Amazonbot feeds. Amzn-SearchBot (search, Alexa) and Amzn-User stay allowed, so the main visibility paths remain.
- **meta-externalagent (Disallow).** May reduce use in non-search Meta product features. meta-webindexer (Meta AI citations), meta-externalfetcher and facebookexternalhit (link previews) stay allowed.
- **CCBot (Disallow).** The site leaves the public Common Crawl corpus. Some research and smaller search projects use it. No mainstream search or answer engine depends on it.
- **Bytespider (Disallow).** Loses Toutiao/Douyin search, which is irrelevant for an EU/Africa audience.

### User-initiated fetchers and robots.txt

| Token | Vendor's position |
|---|---|
| ChatGPT-User | "Because these actions are initiated by a user, robots.txt rules may not apply." |
| Perplexity-User | "Since a user requested the fetch, this fetcher generally ignores robots.txt rules." |
| Claude-User | Anthropic says its bots honour robots.txt, and does not carve out Claude-User. |
| meta-externalfetcher | "may bypass robots.txt rules." |
| Amzn-User | "may not follow all robots.txt directives." |
| MistralAI-User | robots.txt "governs which sites these user requests can be made to." |

We allow all of them, so this does not matter for this site. It would only matter if they were blocked, in which case the block would have to be enforced at Cloudflare.

---

## 3. Recommended Cloudflare dashboard changes

Cloudflare docs (fetched 2026-12-10) give this path: **Dashboard → select domain → Security → Settings → filter "Bot traffic" → "AI Crawler and Agent access policies"**. Set:

| Policy | Setting | Why |
|---|---|---|
| **Search** | **Allow** | Unblocks PerplexityBot, OAI-SearchBot, Claude-SearchBot, etc. This fixes audit finding F4. |
| **Agent** | **Allow** | User fetchers (ChatGPT-User, Claude-User, Perplexity-User…) are how answer engines read a page on demand. |
| **Training** | **Disallow AI Training** | Cloudflare blocks training-only crawlers (GPTBot, ClaudeBot, CCBot, Bytespider…) at the edge. Accountable mixed-use crawlers (Googlebot, Bingbot, Applebot) stay allowed for search. This matches the robots.txt. Do **not** pick "Block": that applies to mixed-use crawlers too and would remove the site from Google/Bing/Apple search. |
| **Enable Bot Preference Sync** | **Off** (recommended) | When on, Cloudflare *prepends* its own managed block to our robots.txt. That block includes `User-Agent: *` / `Content-signal: search=yes, ai-train=no, use=reference` / `Allow: /` and Disallow groups for Amazonbot, Applebot-Extended, Bytespider, CCBot, ClaudeBot, Google-Extended, GPTBot and meta-externalagent. That content is compatible with ours, but it duplicates groups and creates two sources of truth. Google Search Console may also flag `Content-signal` as "Syntax not understood" (harmless, per Cloudflare). Leave it off and keep the repo file as the only source. If the owner prefers Cloudflare to maintain the training list, turn it on and accept the merged file. |

Also check:

1. **Legacy "Block AI Bots" toggle** (Security → Bots, or AI Crawl Control): it is deprecated in favour of the policies above. If it still shows as on, turn it **off**. It is the most likely cause of the current 403s.
2. **AI Crawl Control → Crawlers tab.** Check per-crawler **Action**:
   - Allow: PerplexityBot, Perplexity-User, OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, DuckAssistBot, meta-webindexer, MistralAI-User/Index, Amzn-SearchBot.
   - Block (optional, matches robots.txt): GPTBot, ClaudeBot, CCBot, Bytespider, meta-externalagent, Amazonbot.
   - Note that Google-Extended and Applebot-Extended never send requests, so they cannot be blocked at the edge. robots.txt is the only lever for them.
3. **Security → Events.** Filter on the PerplexityBot user agent to confirm which rule produced the 403: a managed AI rule, Bot Fight Mode, or a WAF custom rule. Bot Fight Mode can also challenge verified bots. If it is the source, use the Search policy or a WAF skip rule rather than disabling security wholesale.
4. Keep `/robots.txt` reachable (HTTP 200) for every agent, as it is now.

Outside Cloudflare, so the owner knows what to leave alone:
- **Google Search Console → "Search generative AI control":** leave at default (not opted out) to stay in AI Overviews and AI Mode.
- **Bing Webmaster Tools:** set no grounding restriction (default Allow keeps Copilot citations). The temporary grounding setting that opens 15 Dec 2026 applies only to sites using NoArchive/NoCache, which this site does not.

---

## 4. Proposed complete robots.txt

```
# robots.txt for https://innoviaburst.com
# Policy (reviewed 2026-12-10): search engines, AI search/answer engines and
# user-initiated AI fetchers are welcome. Use of this site's content for AI
# model training or dataset creation is NOT permitted without written consent.
# See https://innoviaburst.com/llms.txt
#
# NOTE: a crawler obeys only the most specific group that names it. If you ever
# add a private-path Disallow, add it to EVERY Allow group below, not only to *.

# ---------------------------------------------------------------------------
# Default: all other crawlers may crawl.
# ---------------------------------------------------------------------------
User-agent: *
Allow: /

# ---------------------------------------------------------------------------
# Shared AI-training preference (IETF AIPREF draft token).
# Honoured by Anthropic (since 2026-10-30), Microsoft Bing (from 2027-02-01)
# and Google (announced for early 2027). Not a crawl rule.
# ---------------------------------------------------------------------------
User-agent: __usage_ai-training
Disallow: /

# ---------------------------------------------------------------------------
# Search engines and AI search / answer engines: allowed.
# ---------------------------------------------------------------------------
User-agent: Googlebot
User-agent: Bingbot
User-agent: Applebot
User-agent: DuckDuckBot
User-agent: DuckAssistBot
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Amzn-SearchBot
User-agent: Amzn-User
User-agent: meta-webindexer
User-agent: meta-externalfetcher
User-agent: MistralAI-Index
User-agent: MistralAI-User
Allow: /

# Link previews when pages are shared.
User-agent: facebookexternalhit
User-agent: Twitterbot
Allow: /

# ---------------------------------------------------------------------------
# AI model training: not permitted.
# Google-Extended and Applebot-Extended are control tokens only; blocking them
# does not affect Google Search, AI Overviews or Apple search.
# ---------------------------------------------------------------------------
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: meta-externalagent
User-agent: FacebookBot
User-agent: Amazonbot
User-agent: Bytespider
User-agent: MistralAI-Training
User-agent: cohere-training-data-crawler
User-agent: cohere-ai
Disallow: /

Sitemap: https://innoviaburst.com/sitemap.xml
```

Notes on the file:
- Grouping several `User-agent` lines over one rule set is valid under RFC 9309 and is the form the IETF draft uses.
- `Claude-Web` and `GPTBot: Allow` are gone. The obsolete `Googlebot`/`Bingbot` single-line groups are merged into the allow group. Behaviour for search engines is unchanged.
- The old free-text comment "please do not use for model training" is replaced by machine-readable rules. llms.txt needs no change, since its "Indexing policy" already matches.
- Optional, for Bing page-level redundancy: `<meta name="bingbot" content="ai-training:disallow">`. It is not needed once the robots.txt token is live.

---

## 5. Sources (all fetched 2026-12-10)

| Source | URL |
|---|---|
| OpenAI: Overview of OpenAI crawlers | https://developers.openai.com/api/docs/bots (redirect from platform.openai.com/docs/bots) |
| Anthropic: robots.txt controls / ClaudeBot (page dated 4 Nov 2026) | https://support.claude.com/en/articles/8896518 and https://privacy.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-claudebot-crawler |
| Anthropic deprecation of Claude-Web/anthropic-ai (secondary) | https://www.searchenginejournal.com/anthropics-claude-bots-make-robots-txt-decisions-more-granular/ |
| Perplexity crawlers | https://docs.perplexity.ai/guides/bots |
| Google common crawlers | https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers |
| Google-Extended | https://developers.google.com/crawling/docs/google-extended |
| Google blog: shared AI training control (30 Oct 2026) | https://developers.google.com/search/blog/2026/10/ai-training-control |
| Google Search generative AI control (Search Console) | https://blog.google/products-and-platforms/products/search/new-controls-website-owners/ (plus searchengineland coverage) |
| Bing: training and grounding preferences (Oct 2026) | https://blogs.bing.com/search/2026/10/your-content-your-choice-clearer-preferences-for-training-and-grounding/ |
| Bing AI preferences help doc (page returned no body text to the fetcher) | https://www.bing.com/webmasters/help/new-ai-preferences-2t1cc16d |
| IETF draft (training preference signal, -01, 16 Nov 2026) | https://datatracker.ietf.org/doc/draft-kelley-aipref-training-preference-signal/ |
| Apple: About Applebot | https://support.apple.com/en-us/119829 |
| Common Crawl CCBot | https://commoncrawl.org/ccbot |
| Meta web crawlers | https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/ |
| Amazonbot / Amzn-SearchBot / Amzn-User | https://developer.amazon.com/amazonbot |
| Cohere web crawlers | https://docs.cohere.com/docs/cohere-web-crawlers |
| DuckAssistBot | https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot |
| Mistral crawlers | https://docs.mistral.ai/robots |
| Cloudflare: mixed-use crawlers, Search/Training/Agent, deprecations (15 Sep 2026) | https://blog.cloudflare.com/accountable-mixed-use-ai-crawlers/ |
| Cloudflare: managed robots.txt / Bot Preference Sync | https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/ |
| Cloudflare: AI Crawl Control, manage AI crawlers | https://developers.cloudflare.com/ai-crawl-control/features/manage-ai-crawlers/ |

Not verified from a primary source:
- ByteDance (Bytespider): zhanzhang.toutiao.com was not fetched.
- FacebookBot: absent from Meta's docs.
- Cohere tokens `cohere-ai` / `cohere-training-data-crawler`: third-party lists only.
- DuckDuckBot and Twitterbot: not re-checked.
- Bing's general crawler list: the help page rendered empty.
