/**
 * Integration and regression tests for @localpay/verification-engine
 * and the Agensi skill CLI runner (verify-receipt.mjs).
 *
 * Uses only synthetic/mock data — no real customer financial data or live bank calls.
 */

const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const path = require("node:path");
const { describe, it } = require("node:test");
const { pathToFileURL } = require("node:url");

const {
  VerificationEngine,
  PARSER_REGISTRY,
  AbyssiniaParser,
  EBirrParser,
} = require("../dist");
const { validateReceiptUrl } = require("../dist/validation/validate-receipt-url.js");
const { URL_VALIDATION_REGISTRY } = require("../dist/validation/registry.js");

const execFileAsync = promisify(execFile);
const SKILL_SCRIPT = path.resolve(
  __dirname,
  "../verification-engine-agensi/scripts/verify-receipt.mjs",
);

async function loadSkillModule() {
  return import(pathToFileURL(SKILL_SCRIPT).href);
}

async function runSkillCli(args) {
  try {
    const { stdout, stderr } = await execFileAsync("node", [SKILL_SCRIPT, ...args]);
    return { code: 0, stdout, stderr };
  } catch (err) {
    return {
      code: typeof err.code === "number" ? err.code : 1,
      stdout: err.stdout ?? "",
      stderr: err.stderr ?? "",
    };
  }
}

describe("Discovered Providers Registry", () => {
  it("registers all 7 Ethiopian banks in PARSER_REGISTRY and URL_VALIDATION_REGISTRY", () => {
    const expected = [
      "CBE",
      "TELEBIRR",
      "ABYSSINIA",
      "EBIRR",
      "AWASH",
      "DASHEN",
      "ZEMEN",
    ];
    for (const key of expected) {
      assert.ok(key in PARSER_REGISTRY, `Missing ${key} in PARSER_REGISTRY`);
      assert.ok(
        key in URL_VALIDATION_REGISTRY,
        `Missing ${key} in URL_VALIDATION_REGISTRY`,
      );
    }
    const engine = new VerificationEngine();
    assert.deepEqual(engine.getSupportedBanks().sort(), [...expected].sort());
  });
});

describe("Regression: ABYSSINIA & EBIRR validator alignment", () => {
  it("ABYSSINIA: accepts parser-generated /slip/?trx=... URL in VerificationEngine", async () => {
    const mockHtml = `
      <html><body><table>
        <tr><td>Receiver's Account</td><td>1000999888777</td></tr>
        <tr><td>Receiver's Name</td><td>SYNTHETIC RECEIVER</td></tr>
        <tr><td>Transferred Amount</td><td>ETB 500.00</td></tr>
        <tr><td>Transaction Date</td><td>23/01/26 14:04</td></tr>
        <tr><td>Transaction Reference</td><td>FT261461TFF867816</td></tr>
      </table></body></html>
    `;
    const parser = new AbyssiniaParser();
    parser.fetch = async (link) => {
      assert.equal(
        link,
        "https://cs.bankofabyssinia.com/slip/?trx=FT261461TFF867816",
      );
      return { page: mockHtml };
    };

    const engine = new VerificationEngine({
      parsers: { ...PARSER_REGISTRY, ABYSSINIA: parser },
    });

    const result = await engine.verify({
      bank: "ABYSSINIA",
      amount: 500,
      verMethod: "TRANSACTION_REF",
      rawProof: "FT261461TFF867816",
    });

    assert.equal(result.status, "SUCCESS");
    assert.equal(result.receipt.bank, "ABYSSINIA");
    assert.equal(result.receipt.receipt.transactionNumber, "FT261461TFF867816");
  });

  it("ABYSSINIA: BOA_CONFIG still rejects /slip/ without valid trx and rejects untrusted domains", () => {
    assert.throws(
      () =>
        validateReceiptUrl(
          "https://cs.bankofabyssinia.com/slip/",
          URL_VALIDATION_REGISTRY.ABYSSINIA,
        ),
      { message: "The link does not appear to be a BOA receipt." },
    );
    assert.throws(
      () =>
        validateReceiptUrl(
          "https://evil.com/slip/?trx=FT261461TFF867816",
          URL_VALIDATION_REGISTRY.ABYSSINIA,
        ),
      { message: "Unrecognized receipt domain." },
    );
  });

  it("EBIRR: accepts parser-generated transactioninfo.ebirr.com URL in VerificationEngine", async () => {
    const mockHtml = `
      <html><body>
        <table>
          <tr><td class="invoice">DATE</td><td class="invoice">2026-02-11 20:07:02 +0300 EAT</td></tr>
          <tr><td class="invoice">RECEIPT NO</td><td class="invoice">EB12345678901</td></tr>
          <tr><td class="invoice">AMOUNT</td><td class="invoice">200 ETB</td></tr>
        </table>
        <div class="heading">Receiver Info</div>
        <table>
          <tr><td>Name</td></tr>
          <tr><td>SYNTHETIC EBIRR USER</td></tr>
          <tr><td>Account</td></tr>
          <tr><td>251900000000</td></tr>
        </table>
      </body></html>
    `;
    const parser = new EBirrParser();
    parser.fetch = async (link) => {
      assert.equal(
        link,
        "https://transactioninfo.ebirr.com/kaafimf-Ebirr/receipt/EB12345678901",
      );
      return { page: mockHtml };
    };

    const engine = new VerificationEngine({
      parsers: { ...PARSER_REGISTRY, EBIRR: parser },
    });

    const result = await engine.verify({
      bank: "EBIRR",
      amount: 200,
      verMethod: "TRANSACTION_REF",
      rawProof: "EB12345678901",
    });

    assert.equal(result.status, "SUCCESS");
    assert.equal(result.receipt.bank, "EBIRR");
    assert.equal(result.receipt.receipt.transactionNumber, "EB12345678901");
  });

  it("EBIRR: still rejects untrusted domains and missing /receipt path", () => {
    assert.throws(
      () =>
        validateReceiptUrl(
          "https://evil.com/kaafimf-Ebirr/receipt/EB12345678901",
          URL_VALIDATION_REGISTRY.EBIRR,
        ),
      { message: "Unrecognized receipt domain." },
    );
    assert.throws(
      () =>
        validateReceiptUrl(
          "https://transactioninfo.ebirr.com/kaafimf-Ebirr/payment/EB12345678901",
          URL_VALIDATION_REGISTRY.EBIRR,
        ),
      { message: "The link does not appear to be an EBirr receipt." },
    );
  });
});

describe("Agensi Skill CLI (verify-receipt.mjs) — argument parsing & options", () => {
  it("exits with code 2 when required arguments are missing", async () => {
    const res = await runSkillCli(["--bank", "CBE"]);
    assert.equal(res.code, 2);
    const body = JSON.parse(res.stderr);
    assert.equal(body.outcome, "FAILED");
    assert.match(body.error, /Missing required arguments/);
  });

  it("rejects flag-only --amount (no value) instead of coercing true to 1", async () => {
    const { runVerification } = await loadSkillModule();
    const res = await runVerification([
      "--bank",
      "CBE",
      "--amount",
      "--method",
      "LINK",
      "--proof",
      "https://apps.cbe.com.et:100/?id=FT26093JCD3218872366",
    ]);
    assert.equal(res.exitCode, 2);
    assert.match(res.stderr.error, /Missing required arguments/);
  });

  it("rejects invalid --amount, --tolerance, and --country", async () => {
    const { buildPayload, parseArgs } = await loadSkillModule();

    const badAmount = buildPayload(
      parseArgs([
        "--bank",
        "CBE",
        "--amount",
        "-10",
        "--method",
        "LINK",
        "--proof",
        "https://apps.cbe.com.et:100/?id=123",
      ]),
    );
    assert.match(badAmount.error, /Invalid --amount/);

    const badTolerance = buildPayload(
      parseArgs([
        "--bank",
        "CBE",
        "--amount",
        "500",
        "--tolerance",
        "abc",
        "--method",
        "LINK",
        "--proof",
        "https://apps.cbe.com.et:100/?id=123",
      ]),
    );
    assert.match(badTolerance.error, /Invalid --tolerance/);

    const badCountry = buildPayload(
      parseArgs([
        "--bank",
        "CBE",
        "--amount",
        "500",
        "--country",
        "ETH",
        "--method",
        "LINK",
        "--proof",
        "https://apps.cbe.com.et:100/?id=123",
      ]),
    );
    assert.match(badCountry.error, /Invalid --country/);
  });

  it("validates ISO 3166-1 alpha-2 country codes (accepts ET/KE/US/GB, rejects AC/UK/XK/AN/SU/FX/ZZ/XX/EU/UN/empty)", async () => {
    const { isValidIsoCountryCode, buildPayload, parseArgs } =
      await loadSkillModule();

    for (const valid of ["ET", "et", "ke", "KE", "US", "GB"]) {
      assert.equal(isValidIsoCountryCode(valid), true, `Expected ${valid} valid`);
    }

    const normalizedCheck = buildPayload(
      parseArgs([
        "--bank",
        "CBE",
        "--amount",
        "500",
        "--country",
        "et",
        "--method",
        "LINK",
        "--proof",
        "https://apps.cbe.com.et:100/?id=123",
      ]),
    );
    assert.equal(normalizedCheck.payload.countryCode, "ET");

    for (const invalid of [
      "AC",
      "UK",
      "XK",
      "AN",
      "SU",
      "FX",
      "ZZ",
      "zz",
      "XX",
      "EU",
      "UN",
      "ETH",
      "12",
      "",
    ]) {
      assert.equal(
        isValidIsoCountryCode(invalid),
        false,
        `Expected "${invalid}" invalid`,
      );
      const res = buildPayload(
        parseArgs([
          "--bank",
          "CBE",
          "--amount",
          "500",
          "--country",
          invalid,
          "--method",
          "LINK",
          "--proof",
          "https://apps.cbe.com.et:100/?id=123",
        ]),
      );
      assert.match(res.error, /Invalid --country/);
    }
  });

  it("passes --account, --country, and --tolerance accurately to VerificationEngine.verify()", async () => {
    const { runVerification } = await loadSkillModule();
    let capturedPayload = null;
    const mockEngine = {
      verify: async (payload) => {
        capturedPayload = payload;
        return {
          status: "SUCCESS",
          receipt: {
            bank: "CBE",
            receipt: {
              transactionNumber: "FT26093JCD32",
              date: "3/11/2026, 6:15:00 PM",
              amount: "500.00",
              receiverAccount: "1000****2366",
              receiverName: "SYNTHETIC USER",
            },
          },
        };
      },
    };

    const res = await runVerification(
      [
        "--bank",
        "cbe",
        "--amount",
        "500",
        "--method",
        "transaction_ref",
        "--proof",
        "FT26093JCD32",
        "--account",
        "1000000018872366",
        "--country",
        "et",
        "--tolerance",
        "0.05",
      ],
      { engine: mockEngine },
    );

    assert.equal(res.exitCode, 0);
    assert.equal(res.stdout.outcome, "VERIFIED");
    assert.deepEqual(capturedPayload, {
      bank: "CBE",
      amount: 500,
      verMethod: "TRANSACTION_REF",
      rawProof: "FT26093JCD32",
      accountNumber: "1000000018872366",
      countryCode: "ET",
      amountTolerance: 0.05,
    });
  });
});

describe("Agensi Skill CLI (verify-receipt.mjs) — outcome classification", () => {
  it("returns VERIFIED (exit 0) on mocked SUCCESS", async () => {
    const { runVerification } = await loadSkillModule();
    const res = await runVerification(
      [
        "--bank",
        "CBE",
        "--amount",
        "500",
        "--method",
        "LINK",
        "--proof",
        "https://apps.cbe.com.et:100/?id=FT26093JCD3218872366",
      ],
      {
        engine: {
          verify: async () => ({
            status: "SUCCESS",
            receipt: {
              bank: "CBE",
              receipt: {
                transactionNumber: "FT26093JCD32",
                date: "3/11/2026, 6:15:00 PM",
                amount: "500.00",
                receiverAccount: "1000****2366",
                receiverName: "SYNTHETIC USER",
              },
            },
          }),
        },
      },
    );
    assert.equal(res.exitCode, 0);
    assert.equal(res.stdout.outcome, "VERIFIED");
    assert.equal(res.stdout.engineResult.status, "SUCCESS");
  });

  it("returns FAILED (exit 1) on amount mismatch", async () => {
    const { runVerification } = await loadSkillModule();
    const res = await runVerification(
      [
        "--bank",
        "AWASH",
        "--amount",
        "500",
        "--method",
        "LINK",
        "--proof",
        "https://awashpay.awashbank.com:8225/-2KDL95Z0NR-4U61O6",
      ],
      {
        engine: {
          verify: async () => ({
            status: "FAIL",
            reason: "Receipt amount 100 does not match expected amount 500",
          }),
        },
      },
    );
    assert.equal(res.exitCode, 1);
    assert.equal(res.stdout.outcome, "FAILED");
  });

  it("returns INCONCLUSIVE (exit 1) on network failure and unparseable receipt", async () => {
    const { runVerification } = await loadSkillModule();

    const networkRes = await runVerification(
      [
        "--bank",
        "TELEBIRR",
        "--amount",
        "250",
        "--method",
        "TRANSACTION_REF",
        "--proof",
        "DEV6HKJX7K",
      ],
      {
        engine: {
          verify: async () => ({
            status: "FAIL",
            reason:
              "Fetch failed for ET — https://transactioninfo.ethiotelecom.et/receipt/DEV6HKJX7K: timeout of 60000ms exceeded",
          }),
        },
      },
    );
    assert.equal(networkRes.exitCode, 1);
    assert.equal(networkRes.stdout.outcome, "INCONCLUSIVE");

    const parseRes = await runVerification(
      [
        "--bank",
        "CBE",
        "--amount",
        "500",
        "--method",
        "LINK",
        "--proof",
        "https://apps.cbe.com.et:100/?id=FT26093JCD3218872366",
      ],
      {
        engine: {
          verify: async () => ({
            status: "FAIL",
            reason: "Parser returned no receipt data",
          }),
        },
      },
    );
    assert.equal(parseRes.exitCode, 1);
    assert.equal(parseRes.stdout.outcome, "INCONCLUSIVE");
  });

  it("returns UNSUPPORTED for unregistered bank (MPESA) and unsupported method via real engine CLI", async () => {
    const bankRes = await runSkillCli([
      "--bank",
      "MPESA",
      "--amount",
      "500",
      "--method",
      "TRANSACTION_REF",
      "--proof",
      "SYNTHETIC123",
    ]);
    assert.equal(bankRes.code, 1);
    const bankBody = JSON.parse(bankRes.stdout);
    assert.equal(bankBody.outcome, "UNSUPPORTED");
    assert.match(bankBody.engineResult.reason, /No parser registered for bank: MPESA/);

    const methodRes = await runSkillCli([
      "--bank",
      "CBE",
      "--amount",
      "500",
      "--method",
      "CRYPTO",
      "--proof",
      "SYNTHETIC123",
    ]);
    assert.equal(methodRes.code, 1);
    const methodBody = JSON.parse(methodRes.stdout);
    assert.equal(methodBody.outcome, "UNSUPPORTED");
    assert.match(
      methodBody.engineResult.reason,
      /Unsupported verification method: CRYPTO/,
    );
  });

  it("returns FAILED via real engine CLI for untrusted domain and non-HTTPS URL", async () => {
    const domainRes = await runSkillCli([
      "--bank",
      "DASHEN",
      "--amount",
      "1600",
      "--method",
      "LINK",
      "--proof",
      "https://evil.example/receipt/641OBTS2518100WH",
    ]);
    assert.equal(domainRes.code, 1);
    assert.equal(JSON.parse(domainRes.stdout).outcome, "FAILED");

    const httpRes = await runSkillCli([
      "--bank",
      "ZEMEN",
      "--amount",
      "2000",
      "--method",
      "LINK",
      "--proof",
      "http://share.zemenbank.com/rt/ZM987654321/pdf",
    ]);
    assert.equal(httpRes.code, 1);
    assert.equal(JSON.parse(httpRes.stdout).outcome, "FAILED");
  });
});

describe("Agensi Skill CLI (verify-receipt.mjs) — runtime engine loading", () => {
  it("prefers installed npm package when compatible (>= 0.1.8)", async () => {
    const { loadEngine } = await loadSkillModule();
    const fakeEngine = class FakeEngine {};
    let loadedId = "";
    const mod = loadEngine({
      resolve: () => "/app/node_modules/@localpay/verification-engine/dist/index.js",
      exists: (p) => p === "/app/node_modules/@localpay/verification-engine/package.json",
      readJson: () => ({ name: "@localpay/verification-engine", version: "0.1.8" }),
      load: (id) => {
        loadedId = id;
        return { VerificationEngine: fakeEngine };
      },
    });
    assert.equal(loadedId, "@localpay/verification-engine");
    assert.equal(mod.VerificationEngine, fakeEngine);
  });

  it("falls back to local dist/index.js when npm package is not installed", async () => {
    const { loadEngine } = await loadSkillModule();
    const fakeEngine = class LocalFakeEngine {};
    let loadedPath = "";
    const mod = loadEngine({
      resolve: () => {
        const err = new Error("Cannot find module");
        err.code = "MODULE_NOT_FOUND";
        throw err;
      },
      exists: () => true,
      readJson: () => ({ name: "@localpay/verification-engine", version: "0.1.8" }),
      load: (p) => {
        loadedPath = p;
        return { VerificationEngine: fakeEngine };
      },
    });
    assert.ok(loadedPath.endsWith("dist/index.js"));
    assert.equal(mod.VerificationEngine, fakeEngine);
  });

  it("rejects outdated npm package (< 0.1.8) instead of silently falling back", async () => {
    const { loadEngine } = await loadSkillModule();
    assert.throws(
      () =>
        loadEngine({
          resolve: () =>
            "/app/node_modules/@localpay/verification-engine/dist/index.js",
          exists: (p) =>
            p === "/app/node_modules/@localpay/verification-engine/package.json",
          readJson: () => ({
            name: "@localpay/verification-engine",
            version: "0.1.7",
          }),
          load: () => ({ VerificationEngine: class {} }),
        }),
      /Incompatible @localpay\/verification-engine version 0\.1\.7/,
    );
  });

  it("reports internal dependency MODULE_NOT_FOUND directly when npm package resolves instead of falling back", async () => {
    const { loadEngine } = await loadSkillModule();
    let localFallbackLoaded = false;
    assert.throws(
      () =>
        loadEngine({
          resolve: () =>
            "/app/node_modules/@localpay/verification-engine/dist/index.js",
          exists: (p) =>
            p ===
              "/app/node_modules/@localpay/verification-engine/package.json" ||
            p.endsWith("dist/index.js"),
          readJson: () => ({
            name: "@localpay/verification-engine",
            version: "0.1.8",
          }),
          load: (id) => {
            if (id.endsWith("dist/index.js")) {
              localFallbackLoaded = true;
            }
            const err = new Error("Cannot find module 'pdf-parse'");
            err.code = "MODULE_NOT_FOUND";
            throw err;
          },
        }),
      /Cannot find module 'pdf-parse'/,
    );
    assert.equal(localFallbackLoaded, false);
  });

  it("throws clear error when neither npm package nor local build is available", async () => {
    const { loadEngine } = await loadSkillModule();
    assert.throws(
      () =>
        loadEngine({
          resolve: () => {
            const err = new Error("Cannot find module");
            err.code = "MODULE_NOT_FOUND";
            throw err;
          },
          exists: () => false,
        }),
      /Could not load @localpay\/verification-engine \(>=0\.1\.8\)/,
    );
  });
});
