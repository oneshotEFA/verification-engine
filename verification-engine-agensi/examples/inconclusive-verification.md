# Example: Inconclusive & Unsupported Verification

## Scenario A — Network Timeout / Geo-Blocking (`INCONCLUSIVE`)
When verifying a `TELEBIRR` receipt from an environment without an Ethiopian IP or proxy, `BankFetchService` retries twice and throws `FetchError`, which `VerificationEngine.verify()` catches:

```json
{
  "outcome": "INCONCLUSIVE",
  "engineResult": {
    "status": "FAIL",
    "reason": "Fetch failed for ET — https://transactioninfo.ethiotelecom.et/receipt/DEV6HKJX7K: timeout of 60000ms exceeded"
  }
}
```

### Agent Action
- Classify as **`INCONCLUSIVE`** (not `VERIFIED`, and not a definitive fraud rejection).
- Explain that the bank endpoint could not be reached within the timeout (a `ProxyResolver` with an Ethiopian proxy may be required).

## Scenario B — Blurry Screenshot / OCR Failure (`INCONCLUSIVE`)
When `OCR` or `SCREENSHOT` cannot extract a valid link or transaction reference:

```json
{
  "outcome": "INCONCLUSIVE",
  "engineResult": {
    "status": "FAIL",
    "reason": "Could not extract link from OCR result"
  }
}
```

### Agent Action
- Classify as **`INCONCLUSIVE`**.
- Ask the user for the raw bank SMS text, receipt URL, or transaction reference (and `accountNumber` if CBE).

## Scenario C — Unsupported Bank (`UNSUPPORTED`)
When a user asks to verify a Kenyan bank or an unregistered bank key (e.g. `MPESA`):

```bash
node scripts/verify-receipt.mjs \
  --bank MPESA \
  --amount 500 \
  --method TRANSACTION_REF \
  --proof "QWE123RTY4"
```

```json
{
  "outcome": "UNSUPPORTED",
  "engineResult": {
    "status": "FAIL",
    "reason": "No parser registered for bank: MPESA"
  }
}
```

### Agent Action
- Classify as **`UNSUPPORTED`**. Do not attempt manual or visual verification.
