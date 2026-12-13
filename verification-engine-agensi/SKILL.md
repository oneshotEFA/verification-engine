---
name: verification-engine
description: Verify Ethiopian bank and mobile-money transfer receipts (CBE, Telebirr, Bank of Abyssinia, E-Birr, Awash Bank, Dashen Bank, Zemen Bank) in real time using the @localpay/verification-engine npm package. Use whenever an agent must verify a payment receipt from a URL, SMS text, transaction reference, or receipt image/screenshot before confirming an order, credit, or settlement.
license: MIT
compatibility: Requires Node.js >=20.19.0, @localpay/verification-engine, terminal execution, and outbound HTTPS access to bank receipt endpoints. Optional puppeteer peer dependency is required for TELEBIRR and ABYSSINIA.
metadata:
  author: LocalPay
  version: "0.1.8"
  package: "@localpay/verification-engine"
---

# Verification Engine Skill

Use `@localpay/verification-engine` as the **sole source of truth** to verify Ethiopian bank and mobile-money transfer receipts. Never mark a transaction as verified based on visual inspection of a screenshot, AI reasoning, or unverified text alone.

## When to Use

Activate this skill when a user or workflow provides payment proof and asks to:
- Confirm that a bank transfer or mobile-money payment actually occurred.
- Verify a receipt URL, bank confirmation SMS, transaction reference, or receipt screenshot.
- Check that the settled amount matches an expected order or invoice amount.

Do **not** use this skill for non-implemented regions (for example, `KENYA_PARSER_REGISTRY` is currently empty) or unsupported banks; report them as `UNSUPPORTED`.

## Supported Providers (`parserKey`)

| Bank / Provider | `parserKey` | Transport | Headless Browser (`puppeteer`) |
|---|---|---|---|
| Commercial Bank of Ethiopia | `CBE` | HTTPS JSON / PDF / SSR HTML | No |
| Telebirr | `TELEBIRR` | Puppeteer + Cheerio | **Yes** |
| Bank of Abyssinia | `ABYSSINIA` | Puppeteer + JSDOM | **Yes** |
| E-Birr | `EBIRR` | HTTPS HTML + JSDOM | No |
| Awash Bank | `AWASH` | HTTPS HTML + JSDOM | No |
| Dashen Bank | `DASHEN` | HTTPS PDF (`pdf-parse`) | No |
| Zemen Bank | `ZEMEN` | HTTPS PDF (`pdf-parse`) | No |

> **Note:** `KENYA_PARSER_REGISTRY` is currently an empty stub (`{}`). Any Kenyan provider is `UNSUPPORTED`. See [supported-providers.md](references/supported-providers.md) for per-provider URL and reference details.

## Verification Workflow

Follow these steps in order:

1. **Identify Provider & Method**:
   - Determine the `bank` (`parserKey`) and `verMethod` (`LINK`, `SMS`, `TRANSACTION_REF`, `OCR`, or `SCREENSHOT`).
   - If the provider is not in the supported list, stop and return `UNSUPPORTED`.
   - For `CBE` (12-char or `<=19`-char refs) and `ABYSSINIA` (12-char refs), collect `accountNumber` if only the base reference is provided.

2. **Treat Input as Untrusted**:
   - Never modify, bypass, or disable `validateReceiptUrl` checks to force a URL through.
   - Never log or persist raw customer financial evidence unnecessarily.
   - See [security.md](references/security.md).

3. **Invoke `@localpay/verification-engine`**:
   - Run the deterministic runner [scripts/verify-receipt.mjs](scripts/verify-receipt.mjs) or invoke `VerificationEngine.verify(payload)` directly in Node.js (`>=20.19.0`).
   - Example CLI invocation:
     ```bash
     node scripts/verify-receipt.mjs \
       --bank CBE \
       --amount 500 \
       --method LINK \
       --proof "https://apps.cbe.com.et:100/?id=FT26093JCD3218872366"
     ```
   - Optional flags: `--account <accountNumber>`, `--country <ISO2>` (valid ISO 3166-1 alpha-2 code, default `ET`), `--tolerance <number>` (default `0.01`).

4. **Interpret the Engine Output Strictly**:
   - `VerificationEngine.verify()` returns **only** `{ status: "SUCCESS", receipt: { bank, receipt } }` or `{ status: "FAIL", reason }`.
   - Map the engine response to one of four agent outcomes using [result-interpretation.md](references/result-interpretation.md):
     - **`VERIFIED`**: `status === "SUCCESS"` (and receiver account/name/date match business expectations if checked).
     - **`FAILED`**: `status === "FAIL"` due to definitive mismatch or invalid proof (amount mismatch, 404/403 receipt not found or expired, invalid URL/domain/protocol, or no valid reference in SMS/transaction ref).
     - **`INCONCLUSIVE`**: `status === "FAIL"` due to transient or technical issues (network timeout / `FetchError`, geo-blocking requiring `ProxyResolver`, missing `puppeteer` or browser launch failure, OCR extraction failure on a noisy image, or unparseable bank response / `Parser returned no receipt data`).
     - **`UNSUPPORTED`**: `No parser registered for bank: ...` or `Unsupported verification method: ...`.
   - **Never** convert `FAIL`, `INCONCLUSIVE`, or `UNSUPPORTED` into `VERIFIED`.

## References & Examples

- Providers & parser details: [supported-providers.md](references/supported-providers.md)
- Input formats & `verMethod` rules: [verification-methods.md](references/verification-methods.md)
- Status mapping & error handling: [result-interpretation.md](references/result-interpretation.md)
- Security & untrusted input rules: [security.md](references/security.md)
- Walkthroughs: [successful-verification.md](examples/successful-verification.md), [failed-verification.md](examples/failed-verification.md), [inconclusive-verification.md](examples/inconclusive-verification.md)
- Pre-submission QA: [validation-checklist.md](tests/validation-checklist.md)
