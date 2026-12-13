# Security & Reliability Guidelines

## 1. Untrusted Input Handling
- Treat all user-supplied **URLs, SMS texts, transaction references, screenshots, and PDFs** as untrusted input.
- Never bypass, disable, or weaken `validateReceiptUrl()` (`https:` protocol enforcement, strict domain allowlist, and bank-specific structural checks).
- Never pass user-supplied URLs directly to arbitrary HTTP clients (`curl`, `fetch`, `axios`) outside `VerificationEngine` / `BankFetchService`, as that bypasses domain allowlisting and creates SSRF risk.

## 2. No Visual-Only or AI-Guessed Verification
- Never mark a transaction as `VERIFIED` based on:
  - Reading a screenshot with a vision model without running `VerificationEngine`.
  - Pattern-matching an SMS or transaction reference without fetching the bank's authoritative receipt.
  - Network timeouts, OCR failures, or inconclusive errors.

## 3. Secrets & Credentials
- `@localpay/verification-engine` does not read environment variables directly (`process.env` is unused in `src/`).
- If the host application provides a `ProxyResolver` returning proxy URLs with embedded credentials (e.g. `http://user:pass@proxy.host:8080`), **never** log, echo, or include `ProxyConfig.url` in agent responses or error messages.

## 4. Data Minimization
- Avoid persisting or logging full raw SMS bodies, receipt images, or customer account numbers beyond what is strictly required for the verification call and audit trail.
- Never fabricate bank responses, transaction numbers, or synthetic `SUCCESS` payloads for real customer requests.
- In automated tests, use only synthetic/mock data—never real customer financial data.
