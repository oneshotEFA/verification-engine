# Verification Engine — Agensi Skill

An Agensi-compatible AI agent skill powered by [`@localpay/verification-engine`](https://www.npmjs.com/package/@localpay/verification-engine) (`>=0.1.8`).

## Structure

```text
verification-engine-agensi/
├── SKILL.md
├── README.md
├── scripts/
│   └── verify-receipt.mjs
├── references/
│   ├── supported-providers.md
│   ├── verification-methods.md
│   ├── result-interpretation.md
│   └── security.md
├── examples/
│   ├── successful-verification.md
│   ├── failed-verification.md
│   └── inconclusive-verification.md
└── tests/
    └── validation-checklist.md
```

## Installation & Runtime Requirements

- **Node.js**: `>= 20.19.0`
- **npm package**: `@localpay/verification-engine` (`^0.1.8`) — `npm install @localpay/verification-engine@^0.1.8` (or built local `dist/` when run inside the source repo)
- **Optional peer dependency**: `puppeteer` (`^24.0.0`) — required only for `TELEBIRR` and `ABYSSINIA`
- **Terminal & Network**: Required to execute `scripts/verify-receipt.mjs` and reach Ethiopian bank receipt endpoints over HTTPS
- **Environment variables**: None required by `@localpay/verification-engine` itself

## CLI Usage

### Real Provider Invocation (e.g., `CBE`)

Requires live HTTPS access to the bank's receipt endpoint and a real receipt URL/reference:

```bash
node verification-engine-agensi/scripts/verify-receipt.mjs \
  --bank CBE \
  --amount 500 \
  --method LINK \
  --proof "https://apps.cbe.com.et:100/?id=FT26093JCD3218872366"
```

### Offline Smoke Test (Unsupported Provider)

Because `KENYA_PARSER_REGISTRY` is currently empty, running with an unsupported provider like `MPESA` does not make any network call and is expected to exit with code `1` and `"outcome": "UNSUPPORTED"`:

```bash
node verification-engine-agensi/scripts/verify-receipt.mjs \
  --bank MPESA --amount 100 --method LINK --proof "https://example.com"
```
