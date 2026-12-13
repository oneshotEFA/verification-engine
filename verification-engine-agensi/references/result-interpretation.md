# Result Interpretation & Error Handling

## Actual Engine Return Type (`VerifyResult`)

`VerificationEngine.verify()` never throws under normal operation; it catches errors and returns one of two shapes:

```ts
type VerifyResult =
  | {
      status: "SUCCESS";
      receipt: {
        bank: string;
        receipt: {
          transactionNumber: string;
          date: string;
          amount: string;
          receiverAccount: string;
          receiverName: string;
        };
      };
    }
  | { status: "FAIL"; reason: string };
```

> **Note on nesting**: On `SUCCESS`, the receipt fields are at `result.receipt.receipt` (e.g. `result.receipt.receipt.transactionNumber` and `result.receipt.receipt.amount`).

## Mapping Engine Results to Agent Outcomes

Because the engine itself only returns `"SUCCESS"` or `"FAIL"`, an AI agent must classify `"FAIL"` reasons accurately into `FAILED`, `INCONCLUSIVE`, or `UNSUPPORTED`:

| Agent Outcome | Engine Status | Condition / Exact `reason` Patterns | Required Agent Action |
|---|---|---|---|
| **`VERIFIED`** | `SUCCESS` | `result.status === "SUCCESS"` (and business checks like `receiverAccount` / `receiverName` / `date` pass if applicable) | Confirm transaction using `result.receipt.receipt` fields. |
| **`UNSUPPORTED`** | `FAIL` | `No parser registered for bank: ...` or `Unsupported verification method: ...` | Inform user the bank or method is not supported. Do not guess or manually verify. |
| **`INCONCLUSIVE`** | `FAIL` | `Fetch failed for ...` (`FetchError` / network timeout / DNS / connection error), `Cannot find module 'puppeteer'`, browser launch failure, `Could not extract link from OCR result`, `Parser returned no receipt data`, unparseable bank response (`Server returned HTML instead of PDF`, `Response is not a valid PDF`, `Failed to parse ...`, `Invalid Telebirr receipt: ...`, `Expected at least 3 info-table`, `Could not extract amount from ...`), or `No URL validator registered for bank: ...` | Do **not** confirm or reject payment permanently. Report technical/transient reason and ask for clearer proof, proxy configuration, or retry later. |
| **`FAILED`** | `FAIL` | `Receipt amount ... does not match expected amount ...`, `Only HTTPS URLs are allowed.`, `Unrecognized receipt domain.`, `Invalid URL format.`, `No URL provided.`, bank-specific URL validation errors, `Could not extract link from SMS`, `Could not build link from transaction reference`, `No valid CBE transaction link found in SMS`, or HTTP 404/403 receipt not found/expired | Reject the proof with the exact `reason` from the engine. Never override into `VERIFIED`. |

## Additional Business Checks (Agent Responsibility)

`VerificationEngine.verify()` checks:
1. URL protocol/domain/structure (`validateReceiptUrl`).
2. Successful fetch and parsing of the bank receipt.
3. Numeric amount match (`|actual - expected| <= amountTolerance`).

It does **not** automatically verify:
- Whether `receipt.receipt.receiverAccount` or `receipt.receipt.receiverName` matches your merchant/beneficiary account.
- Whether `receipt.receipt.transactionNumber` was already used in a previous order (replay protection).
- Whether `receipt.receipt.date` is within an acceptable time window.

Agents handling order/settlement workflows should validate receiver account, replay uniqueness, and date freshness on top of `result.status === "SUCCESS"`.
