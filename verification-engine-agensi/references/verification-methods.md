# Verification Methods & Input Requirements

`VerificationEngine.verify(payload)` accepts `VerifyPayload`:

```ts
interface VerifyPayload {
  bank: string;                    // Required: parserKey (e.g. "CBE", "TELEBIRR", "AWASH", "DASHEN", "ZEMEN")
  amount: number;                  // Required: expected transfer amount
  verMethod: VerificationMethod;   // Required: "LINK" | "SMS" | "TRANSACTION_REF" | "OCR" | "SCREENSHOT"
  rawProof: string | Buffer;       // Required: URL, SMS text, ref, file path, or image Buffer
  accountNumber?: string;          // Optional: required for CBE 12-char refs (and Abyssinia 12-char refs)
  countryCode?: string;            // Optional: ISO 3166-1 alpha-2 country code for ProxyResolver (CLI validates assigned codes, rejecting e.g. "ZZ"). Default: "ET"
  amountTolerance?: number;        // Optional: max allowed difference. Default: 0.01
}
```

## Method Reference

### 1. `LINK`
- **`rawProof` type**: `string` (must be a full `https://` receipt URL).
- **Behavior**: Passed directly to `validateReceiptUrl(link, config)` and then `parser.fetch()`.
- **Common failure**: Passing a non-string (`"LINK verification requires rawProof to be a URL string"`), HTTP instead of HTTPS, or an unrecognized domain.

### 2. `SMS`
- **`rawProof` type**: `string` (raw SMS notification text).
- **Behavior**: Calls `parser.extract(rawProof, accountNumber)` to derive the receipt URL, then validates the URL and fetches the receipt.
- **Note**: Most parsers normalize broken whitespace in URLs (e.g. `https :// ...`).

### 3. `TRANSACTION_REF`
- **`rawProof` type**: `string` (transaction reference or full URL for parsers that pass URLs through).
- **Behavior**: Calls `parser.transactionRef(rawProof, accountNumber)` if defined (all 7 built-in Ethiopian parsers define it), falling back to `parser.extract()`.
- **Account number requirement**:
  - `CBE`: When the reference is `<= 19` chars (such as a 12-char `FT...` base ref), `accountNumber` (`>= 8` chars) is required so the last 8 digits can be appended to build `https://apps.cbe.com.et:100/?id={REF}{LAST8}`.
  - `ABYSSINIA`: When the reference is 12 chars and `accountNumber` (`>= 5` chars) is provided, appends the last 5 digits.

### 4. `OCR` and `SCREENSHOT`
- **`rawProof` type**: `string` (local file path) or `Buffer` (image bytes).
- **Behavior**: `SCREENSHOT` is an exact alias of `OCR`. Runs `ocrReader(rawProof)` (defaults to `tesseract.js` English recognition) and passes the extracted text to `parser.extract(text, accountNumber)`.
- **Important**: OCR only extracts the reference/URL from the image. **The engine still fetches and parses the authoritative bank receipt** and checks the amount against `payload.amount`. Visual inspection of an image alone is never sufficient.

## Amount Matching Rules
- Currency labels (e.g. `ETB`) and commas (e.g. `9,540.00`) are stripped before numeric comparison.
- Default `amountTolerance` is `0.01`.
- If the parsed receipt amount is empty or `|parsedActual - expected| > tolerance`, `verify()` returns `{ status: "FAIL", reason: "Receipt amount ... does not match expected amount ..." }`.

## Date Parsing Utility
- `engine.verify()` returns `receipt.receipt.date` as a raw string.
- Use `safeParsDate(raw)` (returns `Date | null`) or `parseDate(raw)` (throws on unsupported format) to parse `eBirr`, `Telebirr`, `CBE PDF`, and `BOA` date formats. Note: `Awash`, `Dashen`, and `Zemen` date formats are not yet added to `parseDate()`, so `safeParsDate()` will return `null` for those strings.
