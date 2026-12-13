# Agensi Skill Validation Checklist

## 1. Agensi Specification Compliance
- [x] `SKILL.md` exists at the skill root (`verification-engine-agensi/SKILL.md`).
- [x] YAML frontmatter contains valid `name` (`verification-engine`, <=64 chars, lowercase alphanumeric + hyphens).
- [x] YAML frontmatter contains non-empty `description` (<=1024 chars) stating both capability and trigger conditions.
- [x] `license` (`MIT`), `compatibility`, and `metadata` are present and within character limits.
- [x] Progressive disclosure used: core workflow in `SKILL.md`, detailed tables in `references/`, walkthroughs in `examples/`, deterministic runner in `scripts/verify-receipt.mjs`.

## 2. Source-Code Accuracy
- [x] All 7 implemented Ethiopian providers documented (`CBE`, `TELEBIRR`, `ABYSSINIA`, `EBIRR`, `AWASH`, `DASHEN`, `ZEMEN`).
- [x] `KENYA_PARSER_REGISTRY` accurately documented as an empty stub (`UNSUPPORTED`).
- [x] All 5 verification methods (`LINK`, `SMS`, `TRANSACTION_REF`, `OCR`, `SCREENSHOT`) match `VerificationMethod` in `src/core/verification-engine.ts`.
- [x] `ABYSSINIA` (`ABYSSINIA` validator key + `/slip/?trx=...` support) and `EBIRR` (`transactioninfo.ebirr.com` domain) aligned in `URL_VALIDATION_REGISTRY` and covered by regression tests.
- [x] `SKILL.md`, `result-interpretation.md`, `examples/`, and `verify-receipt.mjs` agree on `VERIFIED` / `FAILED` / `INCONCLUSIVE` / `UNSUPPORTED` classification.
- [x] Nested `VerifyResult` shape (`result.receipt.receipt`) documented accurately.

## 3. Security & Reliability
- [x] Visual-only / AI-guessed verification explicitly prohibited.
- [x] `FAIL`, `INCONCLUSIVE`, and `UNSUPPORTED` never converted into `VERIFIED`.
- [x] URL validation (`validateReceiptUrl`) respected; no bypasses.
- [x] No real customer financial data used in tests or examples.
- [x] Proxy credentials and environment variables never exposed.

## 4. Runtime Verification
- [x] `npm run lint` (`tsc --noEmit`) passes.
- [x] `npm test` (existing + synthetic tests) passes.
- [x] `scripts/verify-receipt.mjs` tested against the built `@localpay/verification-engine` backend using synthetic/mocked inputs.
