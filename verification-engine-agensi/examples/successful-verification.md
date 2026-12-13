# Example: Successful Verification

## Scenario
A user submits a Commercial Bank of Ethiopia (`CBE`) receipt link for an expected transfer of `500` ETB.

## Invocation

```bash
node scripts/verify-receipt.mjs \
  --bank CBE \
  --amount 500 \
  --method LINK \
  --proof "https://apps.cbe.com.et:100/?id=FT26093JCD3218872366"
```

Or programmatically in Node.js:

```js
import { VerificationEngine } from "@localpay/verification-engine";

const engine = new VerificationEngine();
const result = await engine.verify({
  bank: "CBE",
  amount: 500,
  verMethod: "LINK",
  rawProof: "https://apps.cbe.com.et:100/?id=FT26093JCD3218872366",
});
```

## Expected Engine Output (`VerifyResult`)

```json
{
  "outcome": "VERIFIED",
  "engineResult": {
    "status": "SUCCESS",
    "receipt": {
      "bank": "CBE",
      "receipt": {
        "transactionNumber": "FT26093JCD32",
        "date": "3/11/2026, 6:15:00 PM",
        "amount": "500.00",
        "receiverAccount": "1000****2366",
        "receiverName": "EXAMPLE RECEIVER"
      }
    }
  }
}
```

## Agent Action
1. Confirm `engineResult.status === "SUCCESS"`.
2. Read the receipt fields from `engineResult.receipt.receipt`.
3. If the workflow requires beneficiary verification, also check `receiverAccount` / `receiverName` and ensure `transactionNumber` has not been redeemed previously.
4. Report **`VERIFIED`** with the transaction reference and amount.
