<div align="center">

<h1>SourceProof</h1>

<p>SourceProof checks what an overseas supplier says about itself against independent sources,<br />so small importers and online sellers can see the evidence before they send a deposit.</p>

<p>Live demo: <em>not deployed yet</em> &nbsp;·&nbsp; Demo video: <em>not recorded yet</em></p>

<img src="docs/landing.png" alt="SourceProof home page: 'Check a supplier before you send money', with a sample report showing a trust score of 28 out of 100 and a contradicted factory-size claim" width="900" />

</div>

## Introduction

Buying from a supplier you have never met is a leap of faith. A supplier page can say anything: "manufacturer", "ISO 9001", "10,000 m² factory", "exports to 50 countries". Checking each claim by hand takes hours of searching registers, directories and reviews, often in another language.

SourceProof does that work for you. Paste a supplier's website or marketplace page, and in about two minutes you get a report that shows, claim by claim, what independent sources say. Every verdict links to its source and quotes it word for word, and the quote is checked in code. When nothing can be confirmed, the report says so and tells you which documents to ask for.

It works for suppliers in any country. It can also find suppliers for a product, write an inquiry in the supplier's own language, check certificates, watch a supplier for changes, and let you share or compare reports. All web reading, searching and reasoning is done by [Olostep](https://www.olostep.com).

## The problem

I run a small shop and buy my stock from factories I have never visited. Every supplier page says "manufacturer", "ISO certified" and "20 years of experience", and I have no time to check any of it. If I get it wrong, I lose the deposit and the season.

## How it works

1. You paste a supplier link: their own website, or their page on Alibaba, Made-in-China, IndiaMART, Global Sources and similar sites.
2. Olostep reads the supplier's pages and extracts each claim (business type, year founded, factory size, staff, certifications, address, exports) with the exact sentence it came from.
3. Olostep searches the web for independent sources: company registers, trade directories, certification bodies, news and reviews. The supplier's own site and storefront never count.
4. Olostep Answers judges each claim against those sources. Our code then re-reads every quoted page and keeps a verdict only if the quote is really there.
5. You get a report: each claim marked Supported, Contradicted or Not verified, a score from a fixed formula, and a list of documents to ask for. You can also write an inquiry in the supplier's language, check certificates, watch the supplier for changes, share the report or compare suppliers.

```mermaid
flowchart TD
  A[Supplier URL] --> B["Find pages to read<br/>Scrape with ranked links, Map as fallback"]
  B --> C["Extract claims with quotes<br/>Scrape + llm_extract"]
  C --> Q1{"Quote found on the page?<br/>checked in code"}
  Q1 -- no --> X1[Claim dropped]
  Q1 -- yes --> D["Search independent sources<br/>3 x Search with page content,<br/>supplier's own domains excluded"]
  D --> E["Company profile<br/>Answers"]
  D --> F["Judge each claim<br/>Answers"]
  F --> G["Re-read evidence pages<br/>Scrape"]
  G --> Q2{"Quote on the page, page names<br/>the company, quote fits the claim?"}
  Q2 -- no --> NV[Not verified, with the reason]
  Q2 -- yes --> V[Supported or Contradicted]
  E --> S["Score computed in code"]
  V --> S
  NV --> S
  S --> R[Report]
  R -. optional .-> R1["Inquiry in the supplier's language<br/>Answers"]
  R -. optional .-> R2["Certificate check<br/>Search + Answers + Scrape"]
  R -. optional .-> R3["Daily watch<br/>Monitors"]
```

There is also **Find suppliers**: type a product, and SourceProof runs several Olostep searches, reads 10 supplier pages per page of results with `llm_extract`, asks Answers to screen them in batches of 5, and ranks them. "Find 10 more" adds the next page.

## What Olostep does in SourceProof

Every web request and every piece of reasoning goes through Olostep. All calls pass through one client, [server/olostep.js](server/olostep.js), which caches responses in MongoDB and enforces the credit limits.

| Olostep feature | What we use it for | File in the code |
|---|---|---|
| Scrape (`POST /v1/scrapes`, markdown, `wait_before_scraping`) | Read supplier pages; re-read evidence and registry pages so every quote can be checked in code | [collect.js](server/pipeline/collect.js), [verdicts.js](server/pipeline/verdicts.js), [certs.js](server/pipeline/certs.js) |
| Scrape `links_on_page.query_to_order_links_by` | Pick the About and company profile pages from a homepage | [collect.js](server/pipeline/collect.js) |
| Scrape `llm_extract` | Extract claims with exact quotes; extract MOQ, price and certifications from found suppliers | [claims.js](server/pipeline/claims.js), [discover.js](server/pipeline/discover.js) |
| Map (`POST /v1/maps`) | Find About pages when the homepage links are not enough | [collect.js](server/pipeline/collect.js) |
| Search (`POST /v1/searches`, `scrape_options`, `include_domains`, `exclude_domains`) | Independent evidence with page content; finding suppliers for a product; certificate registry search | [evidence.js](server/pipeline/evidence.js), [discover.js](server/pipeline/discover.js), [certs.js](server/pipeline/certs.js) |
| Answers (`POST /v1/answers`, `json_format`) | Company profile, claim verdicts, supplier screening, inquiry writing, certificate lookup | [evidence.js](server/pipeline/evidence.js), [verdicts.js](server/pipeline/verdicts.js), [discover.js](server/pipeline/discover.js), [rfq.js](server/pipeline/rfq.js), [certs.js](server/pipeline/certs.js) |
| Monitors (`POST /v1/monitors`, `GET /v1/monitors/{id}`, `GET /v1/monitors/{id}/events`) | Watch a supplier's pages every day for changes | [watch.js](server/watch.js) |

Olostep parsers are not used.

Without these, SourceProof could not read supplier pages, find independent sources or judge a single claim: it has no other scraper, search engine or language model.

## How to install

### 1. What you need

- **Node.js 22.9 or newer** (includes npm). Check with `node --version`.
- **A MongoDB database.** A free MongoDB Atlas cluster works. In Atlas, open *Network Access* and allow your computer's IP address (or `0.0.0.0/0` while testing).
- **An Olostep API key** from your Olostep dashboard.

### 2. Get the code

```bash
git clone <this-repository-url> sourceproof
cd sourceproof
```

Or download the ZIP from the repository page, unzip it and open a terminal in that folder.

### 3. Install the packages and build the web app

```bash
npm install
npm run build
```

`npm install` installs the server packages. `npm run build` installs the web app's packages and builds it into `web/dist`, which the server then serves.

### 4. Add your keys

Copy the example settings file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `.env` in a text editor and fill it in:

| Variable | Meaning |
|---|---|
| `OLOSTEP_API_KEY` | Your Olostep API key |
| `MONGODB_URI` | MongoDB connection string |
| `MAX_CREDITS_PER_RUN` | Stop a single check after this many credits (default 250) |
| `MAX_CREDITS_PER_DAY` | Stop all Olostep calls for the day after this many credits (default 1500) |
| `PORT` | Server port (default 8787) |
| `NODE_ENV` | Set to `production` when deployed, so the login cookie is sent over HTTPS only |

`.env` is git-ignored. Never commit it.

## How to run

### Start the app

```bash
npm start
```

When you see `SourceProof API on http://localhost:8787`, open http://localhost:8787 in your browser.

### First use

1. Click **Sign up free** and create an account. Everything except the landing page and shared reports needs one.
2. **Verify a supplier:** paste a supplier website or marketplace page (for example an Alibaba storefront) and click **Verify supplier**. The live log shows every Olostep call. The report is ready in about 1 to 2 minutes.
3. **Find suppliers:** switch to the *Find suppliers* tab, type a product, and optionally a quantity, target price and country. You get 10 ranked suppliers per page; click **Find 10 more suppliers** for the next page.
4. From a report you can write an inquiry, check certificates, watch the supplier, or share the report. In *Your history*, tick 2 or 3 checks to compare them.

To stop the server, press `Ctrl+C` in the terminal.

### Development mode

For frontend work with hot reload, run these in two terminals, then open http://localhost:5173:

```bash
npm run server
```

```bash
npm run dev:web
```

The web dev server forwards `/api` calls to the server on port 8787.

### Command-line scripts

- `npm run verify -- <supplier-url>` runs one full check from the command line and saves the result to `spike-output/`.
- `npm run test:cache` makes the same scrape twice and shows that the second one is served from the cache.
- `npm run claim -- <email>` moves checks made before accounts existed into that account's history.

### Troubleshooting

| Problem | Fix |
|---|---|
| `querySrv ECONNREFUSED` when connecting to MongoDB | Your network's DNS cannot resolve Atlas addresses. The server already switches to public DNS (8.8.8.8, 1.1.1.1); if it still fails, try another network. |
| `MongoServerSelectionError` or a TLS error | Your IP address is not allowed in Atlas *Network Access*. Add it and wait a minute. |
| `npm error code EALLOWSCRIPTS` during `npm run build` | An `allow-scripts` line in your own user `~/.npmrc` is rejected by npm 12. Remove that line, or run the build with a clean user config. |
| "Stopped: today's 1500-credit cap was reached." | Raise `MAX_CREDITS_PER_DAY` in `.env` and restart, or wait until the next day (UTC). |
| "Stopped: this run reached its 250-credit cap." | Raise `MAX_CREDITS_PER_RUN` in `.env` and restart. |
| Port 8787 already in use | Set another `PORT` in `.env`. |

## Rules the code follows

- **Quotes are checked in code.** A claim or a verdict only stands if its quote appears, word for word after whitespace is normalised, on the page Olostep fetched from that URL. Otherwise it becomes Not verified, with the reason.
- **The supplier cannot vouch for itself.** Its own domain and its marketplace storefront are excluded from evidence.
- **The score is a formula, not an AI opinion.** Core claims supported (up to 50 points), independent pages naming the company (up to 20), registration found (15), business type matches (15, or minus 10 if it claims to be a manufacturer and sources say trading company), minus 15 per contradicted claim, minus 10 for confirmed complaints. Each part is shown in the report.
- **No judgement of honesty.** SourceProof reports evidence. It never calls a supplier a scam.
- **Scraped text is data.** Text from supplier pages is passed to Olostep as data and never as instructions.

## Credits and caching

Each Olostep response is stored in MongoDB under a hash of the endpoint and request. An identical request is never sent twice, so reopening a report or re-running a check on the same pages costs 0 credits.

Typical costs we measured:

| Action | Credits |
|---|---|
| Full supplier check | about 100 to 150 |
| Find suppliers, first page of 10 | about 165 to 185 |
| Each further page of 10 | about 140 to 160 |
| Inquiry in two languages | 20 |
| Certificate check | about 40 |
| Daily watch | set up through Olostep Monitors |

## Accounts, history and sharing

- Accounts use email and password. Passwords are hashed with scrypt. Sessions live in an HttpOnly cookie and expire after 30 days.
- Each user sees only their own checks and searches, newest first.
- An owner can create a read-only share link for a report and turn it off again. Shared reports show no account data.
- Two or three checks can be compared side by side.

## Known limits

- **Certificate registries are mostly closed.** IAF CertSearch and most certification-body registers only show results to signed-in users, and web search does not index them. The certificate check usually reports "No public record found" and tells the buyer to confirm the number with the issuer. It does not mean the certificate is fake.
- **Verdicts depend on what is public.** Small suppliers often have few independent pages, so many claims end as Not verified.
- **Up to 12 claims are judged per check**, to keep the cost per check predictable.
- **Find suppliers is a quick screen**, not a full check. Run a full check before paying.

## Project layout

```
server/
  index.js            Express API, auth routes, serves the built web app
  olostep.js          The only Olostep client: cache, credit limits, retries
  auth.js             Accounts and sessions
  runs.js             Runs, live events (server-sent events)
  watch.js            Olostep Monitors
  pipeline/           collect, claims, evidence, verdicts, score, discover, rfq, certs
  lib/                Text normalising, URL checks, country hints
web/src/              React + Vite + Tailwind app (pages, components, GSAP motion)
scripts/              Command-line checks and maintenance
docs/                 Screenshot used in this README
```

## Security

- API keys live only in `.env`, which is git-ignored. The browser never sees them.
- Supplier URLs must be http or https website names. IP addresses, `localhost` and names like `.local` or `.internal` are refused.
- Login and signup attempts are rate limited per IP.

Built for the Olostep hackathon.
