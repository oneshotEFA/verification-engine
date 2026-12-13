# Example: Failed Verification

## Scenario A — Amount Mismatch
A user submits a valid `AWASH` receipt link for `100` ETB, but the expected order amount is `500` ETB.

```bash
node scripts/verify-receipt.mjs \
  --bank AWASH \
  --amount 500 \
  --method LINK \
  --proof "https://awashpay.awashbank.com:8225/-2KDL95Z0NR-4U61O6"
```

### Engine Output
```json
{
  "outcome": "FAILED",
  "engineResult": {
    "status": "FAIL",
    "reason": "Receipt amount 100 does not match expected amount 500"
  }
}
```

## Scenario B — Untrusted Domain (Security Rejection)
A user submits a phishing or non-bank URL:

```bash
node scripts/verify-receipt.mjs \
  --bank DASHEN \
  --amount 1600 \
  --method LINK \
  --proof "https://evil.example/receipt/641OBTS2518100WH"
```

### Engine Output
```json
{
  "outcome": "FAILED",
  "engineResult": {
    "status": "FAIL",
    "reason": "Unrecognized receipt domain."
  }
}
```

## Agent Action
- Report **`FAILED`** with the exact `reason`.
- Do **not** make a direct HTTP request to the rejected URL.
- Do **not** confirm the payment.
