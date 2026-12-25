---
name: alphaspread-statements
description: Capture ten annual income statements, balance sheets and cash flow statements from Alpha Spread using standalone Node.js Playwright Chromium. Save response HTML, display-value JSON and a validation manifest, or replay saved responses offline.
---

# Alpha Spread annual statements

Use a separate Chromium process. Never attach to the Codex browser, a personal profile or a signed-in session.

## Prepare

Confirm the exchange, ticker including leading zeros, and requested issuer. Nongshim Co Ltd is KRX 004370. Use Node 20+ with Playwright and Chromium. Copy scripts/capture.mjs into a private workspace outside the repository where Node resolves playwright. Use an existing installation if available. Otherwise install with npm install playwright in that workspace and npx playwright install chromium, or set CHROMIUM_PATH to installed Chromium.

## Capture

Run from the private workspace. Replace the exchange and ticker as needed and select a fresh output directory.

```sh
CHROMIUM_PATH=/usr/bin/chromium node capture.mjs krx 004370 ./private-run
```

Use one public document per statement. The script disables site scripts and subresources and uses no clicks, scrolling, logins or trend requests. It saves the response bodies after transport decoding and parses them with DOMParser. Stop on access restrictions, challenges, redirects, schema changes or insufficient history. Do not circumvent controls.

## Replay without network requests

When the three HTML bodies are already available, copy only income-statement.html, balance-sheet.html and cash-flow-statement.html into a fresh private directory. Run the same command with that directory and --offline. The script never overwrites files. The fileModified timestamp reflects the local copy, not the publication date.

## Verify and deliver

- Require successful exit and manifest.json. Check statement titles against the issuer, exact fiscal year range, consecutive annual columns, aligned dates and currency, and key line items. The public English default view must expose ten annual periods.
- Each JSON retains source labels, display strings, missing flags and notes. Monetary abbreviations and per-share metrics can be rounded. Never infer exact precision or replace missing marks with zero.
- Report account counts and missing cells. Describe any gaps if capture is incomplete. Package the three original HTML documents, three JSON files and manifest for private handoff. Raw HTML may include transient page tokens. Keep raw HTML, tokens and collection archives private. For companies requested on this repository’s Pages site, commit the validated public statement fields, source references, rules and derived review artifacts. Use the documented import and build commands in README.md.
- Stop after collection unless mapping or modeling is explicitly requested.
