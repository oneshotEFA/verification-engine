# Supported Providers

All providers below are verified directly against `src/parsers/ethiopia/index.ts`, `src/parsers/kenya/index.ts`, `src/validation/registry.ts`, and `src/index.ts` in `@localpay/verification-engine` v0.1.8.

## Registered Ethiopian Providers (`ETHIOPIA_PARSER_REGISTRY`)

| `parserKey` | Parser Class | URL Validator Key | Allowed Domain(s) | Fetch Mechanism | `puppeteer` Required |
|---|---|---|---|---|---|
| `CBE` | `CbeParser` | `CBE` | `apps.cbe.com.et` (port `100`), `mbreciept.cbe.com.et` | `axios` (JSON / PDF / SSR HTML fallback) | No |
| `TELEBIRR` | `TelebirrParser` | `TELEBIRR` | `transactioninfo.ethiotelecom.et` | `fetchBrowserPage` + `cheerio` | **Yes** |
| `ABYSSINIA` | `AbyssiniaParser` | `ABYSSINIA` (and `BOA`) | `cs.bankofabyssinia.com` | `fetchBrowserPage` + `jsdom` | **Yes** |
| `EBIRR` | `EBirrParser` | `EBIRR` | `my.ebirr.com`, `transactioninfo.ebirr.com` | `axios` + `jsdom` | No |
| `AWASH` | `AwashParser` | `AWASH` | `awashpay.awashbank.com` (port `8225`) | `axios` + `jsdom` | No |
| `DASHEN` | `DashenParser` | `DASHEN` | `receipt.dashensuperapp.com` | `axios` + `pdf-parse` | No |
| `ZEMEN` | `ZemenParser` | `ZEMEN` | `share.zemenbank.com` | `axios` + `pdf-parse` | No |

## Provider-Specific Details

### 1. `CBE` — Commercial Bank of Ethiopia
- **Supported URL formats**:
  - Old PDF format: `https://apps.cbe.com.et:100/?id={FT_REF}{ACCOUNT_LAST_8}` (falls back to JSON API on HTTP 404).
  - Legacy new JSON format: `https://mbreciept.cbe.com.et/{FT_REF}-{ACCOUNT_SUFFIX}` (queries `https://mb.cbe.com.et/api/v1/transactions/public/transaction-detail/{txnId}`).
  - v2 format: `https://mbreciept.cbe.com.et/v2-{TOKEN}` (queries the JSON API and falls back to Nuxt SSR HTML parsing if the API fails).
- **SMS / `TRANSACTION_REF` extraction**:
  - Matches `mbreciept.cbe.com.et/v2-...`, `mbreciept.cbe.com.et/{REF}-{SUFFIX}`, `apps.cbe.com.et:100/?id=...`, `id=...`, or `FT...` references.
  - When a reference is `<= 19` chars (such as a 12-char `FT...` base ref) and `accountNumber` (`>= 8` chars) is provided, appends `accountNumber.slice(-8)`.
- **Note**: If `extract()` finds nothing, `CbeParser.extract()` throws `"No valid CBE transaction link found in SMS"`, which `VerificationEngine.verify()` catches and returns as `{ status: "FAIL", reason: "No valid CBE transaction link found in SMS" }`.

### 2. `TELEBIRR` — Telebirr (Ethio Telecom)
- **URL format**: `https://transactioninfo.ethiotelecom.et/receipt/{TRX}` (must contain `"receipt"` path segment).
- **SMS / `TRANSACTION_REF` extraction**:
  - Matches `"your transaction number is {TRX}"` or `"Transaction Number: {TRX}"` (8–12 alphanumeric chars).
  - `transactionRef()` strips non-alphanumeric characters and uppercases.
- **Runtime requirements**: Requires optional peer dependency `puppeteer`. Often requires an Ethiopian proxy (`ProxyResolver`) when accessed from outside Ethiopia.

### 3. `ABYSSINIA` — Bank of Abyssinia
- **URL format built by `AbyssiniaParser`**: `https://cs.bankofabyssinia.com/slip/?trx={TRX}` (appends `accountNumber.slice(-5)` when `trx` is 12 chars and `accountNumber.length >= 5`).
- **URL validation**: `URL_VALIDATION_REGISTRY` maps both `ABYSSINIA` and `BOA` to `BOA_CONFIG` (`cs.bankofabyssinia.com`, accepting `/receipt` paths or `/slip/?trx={8+ alphanumeric chars}`).
- **SMS extraction**: Normalizes OCR typo `hitps` → `https`, matches `trx=...`, `Transaction [Reference] ...`, or `FT\d{5}[A-Z0-9]{4,}`.
- **Runtime requirements**: Requires `puppeteer`.

### 4. `EBIRR` — E-Birr
- **URL format built by `EBirrParser`**: `https://transactioninfo.ebirr.com/kaafimf-Ebirr/receipt/{TRX}` (matched from `https://transactioninfo.ebirr.com/[\w-]+/receipt/([A-Z0-9]{8,})`).
- **URL validation**: `EBIRR_CONFIG` allows `my.ebirr.com` and `transactioninfo.ebirr.com` over HTTPS with a `/receipt` path segment.

### 5. `AWASH` — Awash Bank
- **URL format**: `https://awashpay.awashbank.com:8225/-{BASE36_TXN_ID}-{COUNTER}` (token pattern `/^[A-Za-z0-9]{6,14}-[A-Za-z0-9]{5,6}$/`).
- **SMS / `TRANSACTION_REF` extraction**: Matches full URL or token pattern `\b([A-Z0-9]{6,14}-[A-Z0-9]{5,6})\b`.
- **Error behavior**: Returns HTTP 403 on expired/invalid tokens (`"Awash receipt not found or link has expired (403 Forbidden)"`).

### 6. `DASHEN` — Dashen Bank
- **URL format**: `https://receipt.dashensuperapp.com/receipt/{REFERENCE}` (reference: 14–20 alphanumeric chars, e.g. `641OBTS2518100WH`).
- **SMS / `TRANSACTION_REF` extraction**: Matches full URL or pattern `\b(\d{3}[A-Z]{4}\d{6,10}[A-Z]{2})\b`.
- **Error behavior**: Returns HTTP 404 when not found/expired (`"Dashen receipt not found or link has expired (404)."`).

### 7. `ZEMEN` — Zemen Bank
- **URL format**: `https://share.zemenbank.com/rt/{REFERENCE}/pdf` (reference: 8–20 alphanumeric chars, e.g. `ZM987654321`).
- **SMS / `TRANSACTION_REF` extraction**: Matches full URL or pattern `\b([A-Z]{2}\d{9,15})\b`.
- **Error behavior**: Returns HTTP 404 when not found/expired (`"Zemen receipt not found or link has expired (404)."`).

## Non-Implemented Regions / Stubs
- **Kenya (`KENYA_PARSER_REGISTRY`)**: Currently an empty object `{}` in `src/parsers/kenya/index.ts`. Any Kenyan bank or mobile-money provider (e.g. M-Pesa) is **`UNSUPPORTED`**.
- **Any other bank**: If `bank` is not in `engine.getSupportedBanks()`, treat as **`UNSUPPORTED`**.
