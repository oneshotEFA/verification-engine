#!/usr/bin/env node
/**
 * Deterministic CLI wrapper around @localpay/verification-engine for AI agents.
 *
 * Usage:
 *   node scripts/verify-receipt.mjs --bank CBE --amount 500 --method LINK --proof "https://..."
 *
 * Outputs a single JSON object to stdout containing:
 *   - outcome: "VERIFIED" | "FAILED" | "INCONCLUSIVE" | "UNSUPPORTED"
 *   - engineResult: exact VerifyResult returned by VerificationEngine.verify()
 */

import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const MIN_ENGINE_VERSION = "0.1.8";
export const PACKAGE_NAME = "@localpay/verification-engine";

export const VALID_METHODS = new Set([
  "LINK",
  "SMS",
  "TRANSACTION_REF",
  "OCR",
  "SCREENSHOT",
]);

const ISO_3166_1_ALPHA_2_CODES = new Set([
  "AD", "AE", "AF", "AG", "AI", "AL", "AM", "AO", "AQ", "AR", "AS", "AT",
  "AU", "AW", "AX", "AZ", "BA", "BB", "BD", "BE", "BF", "BG", "BH", "BI",
  "BJ", "BL", "BM", "BN", "BO", "BQ", "BR", "BS", "BT", "BV", "BW", "BY",
  "BZ", "CA", "CC", "CD", "CF", "CG", "CH", "CI", "CK", "CL", "CM", "CN",
  "CO", "CR", "CU", "CV", "CW", "CX", "CY", "CZ", "DE", "DJ", "DK", "DM",
  "DO", "DZ", "EC", "EE", "EG", "EH", "ER", "ES", "ET", "FI", "FJ", "FK",
  "FM", "FO", "FR", "GA", "GB", "GD", "GE", "GF", "GG", "GH", "GI", "GL",
  "GM", "GN", "GP", "GQ", "GR", "GS", "GT", "GU", "GW", "GY", "HK", "HM",
  "HN", "HR", "HT", "HU", "ID", "IE", "IL", "IM", "IN", "IO", "IQ", "IR",
  "IS", "IT", "JE", "JM", "JO", "JP", "KE", "KG", "KH", "KI", "KM", "KN",
  "KP", "KR", "KW", "KY", "KZ", "LA", "LB", "LC", "LI", "LK", "LR", "LS",
  "LT", "LU", "LV", "LY", "MA", "MC", "MD", "ME", "MF", "MG", "MH", "MK",
  "ML", "MM", "MN", "MO", "MP", "MQ", "MR", "MS", "MT", "MU", "MV", "MW",
  "MX", "MY", "MZ", "NA", "NC", "NE", "NF", "NG", "NI", "NL", "NO", "NP",
  "NR", "NU", "NZ", "OM", "PA", "PE", "PF", "PG", "PH", "PK", "PL", "PM",
  "PN", "PR", "PS", "PT", "PW", "PY", "QA", "RE", "RO", "RS", "RU", "RW",
  "SA", "SB", "SC", "SD", "SE", "SG", "SH", "SI", "SJ", "SK", "SL", "SM",
  "SN", "SO", "SR", "SS", "ST", "SV", "SX", "SY", "SZ", "TC", "TD", "TF",
  "TG", "TH", "TJ", "TK", "TL", "TM", "TN", "TO", "TR", "TT", "TV", "TW",
  "TZ", "UA", "UG", "UM", "US", "UY", "UZ", "VA", "VC", "VE", "VG", "VI",
  "VN", "VU", "WF", "WS", "YE", "YT", "ZA", "ZM", "ZW",
]);

export function isValidIsoCountryCode(code) {
  if (typeof code !== "string") return false;
  const normalized = code.trim().toUpperCase();
  return ISO_3166_1_ALPHA_2_CODES.has(normalized);
}

function compareSemver(a, b) {
  const parse = (v) =>
    String(v || "0.0.0")
      .split("-")[0]
      .split(".")
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

function assertCompatiblePackage(pkgJson, sourceLabel) {
  if (!pkgJson || pkgJson.name !== PACKAGE_NAME) {
    throw new Error(
      `Incompatible package at ${sourceLabel}: expected ${PACKAGE_NAME}.`,
    );
  }
  if (compareSemver(pkgJson.version, MIN_ENGINE_VERSION) < 0) {
    throw new Error(
      `Incompatible ${PACKAGE_NAME} version ${pkgJson.version} at ${sourceLabel}. Minimum required version is ${MIN_ENGINE_VERSION}.`,
    );
  }
}

function findPackageJson(startDir, exists, readJson) {
  let dir = startDir;
  for (let i = 0; i < 5; i++) {
    const candidate = path.join(dir, "package.json");
    if (exists(candidate)) {
      const pkg = readJson(candidate);
      if (pkg?.name === PACKAGE_NAME) {
        return { pkgJsonPath: candidate, pkgJson: pkg };
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return null;
}

export function loadEngine(deps = {}) {
  const resolvePkg = deps.resolve ?? ((id) => require.resolve(id));
  const loadMod = deps.load ?? ((id) => require(id));
  const exists = deps.exists ?? ((p) => fs.existsSync(p));
  const readJson =
    deps.readJson ?? ((p) => JSON.parse(fs.readFileSync(p, "utf-8")));

  // 1. Prefer the installed npm package
  let entryPath = null;
  try {
    entryPath = resolvePkg(PACKAGE_NAME);
  } catch (err) {
    const isNotFound =
      err?.code === "MODULE_NOT_FOUND" || err?.code === "ERR_MODULE_NOT_FOUND";
    if (!isNotFound) {
      throw err;
    }
  }

  if (entryPath) {
    const found = findPackageJson(path.dirname(entryPath), exists, readJson);
    if (!found) {
      throw new Error(
        `Could not locate package.json for resolved ${PACKAGE_NAME} at ${entryPath}.`,
      );
    }
    assertCompatiblePackage(found.pkgJson, found.pkgJsonPath);
    const mod = loadMod(PACKAGE_NAME);
    if (typeof mod?.VerificationEngine !== "function") {
      throw new Error(
        `Loaded ${PACKAGE_NAME} (${found.pkgJson.version}) does not export VerificationEngine.`,
      );
    }
    return mod;
  }

  // 2. Fallback to local repository dist/ build only when the npm package cannot be resolved
  const repoRoot = path.resolve(__dirname, "../..");
  const localPkgPath = path.join(repoRoot, "package.json");
  const localDistPath = path.join(repoRoot, "dist/index.js");

  if (exists(localPkgPath)) {
    const localPkg = readJson(localPkgPath);
    if (localPkg?.name === PACKAGE_NAME) {
      assertCompatiblePackage(localPkg, localPkgPath);
      if (!exists(localDistPath)) {
        throw new Error(
          `Local ${PACKAGE_NAME} (${localPkg.version}) found at ${repoRoot}, but ${localDistPath} is missing. Run "npm run build" first.`,
        );
      }
      const mod = loadMod(localDistPath);
      if (typeof mod?.VerificationEngine !== "function") {
        throw new Error(
          `Local build at ${localDistPath} does not export VerificationEngine.`,
        );
      }
      return mod;
    }
  }

  throw new Error(
    `Could not load ${PACKAGE_NAME} (>=${MIN_ENGINE_VERSION}). Install it with "npm install ${PACKAGE_NAME}" or run from a built repository.`,
  );
}

export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (!key.startsWith("--")) continue;
    const name = key.slice(2);
    const val = argv[i + 1];
    if (val === undefined || val.startsWith("--")) {
      args[name] = true;
    } else {
      args[name] = val;
      i++;
    }
  }
  return args;
}

export function buildPayload(args) {
  const bank =
    typeof args.bank === "string" ? args.bank.trim().toUpperCase() : "";
  const verMethod =
    typeof args.method === "string" ? args.method.trim().toUpperCase() : "";
  const rawProof = typeof args.proof === "string" ? args.proof.trim() : "";

  if (
    !bank ||
    !verMethod ||
    !rawProof ||
    typeof args.amount !== "string" ||
    !args.amount.trim()
  ) {
    return {
      error:
        "Missing required arguments: --bank <KEY> --amount <NUMBER> --method <LINK|SMS|TRANSACTION_REF|OCR|SCREENSHOT> --proof <VALUE>",
    };
  }

  const amount = Number(args.amount.trim());
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      error: "Invalid --amount: must be a finite positive number.",
    };
  }

  let amountTolerance;
  if (args.tolerance !== undefined) {
    if (typeof args.tolerance !== "string" || !args.tolerance.trim()) {
      return { error: "Invalid --tolerance: must be a non-negative number." };
    }
    amountTolerance = Number(args.tolerance.trim());
    if (!Number.isFinite(amountTolerance) || amountTolerance < 0) {
      return {
        error: "Invalid --tolerance: must be a finite non-negative number.",
      };
    }
  }

  let accountNumber;
  if (args.account !== undefined) {
    if (typeof args.account !== "string" || !args.account.trim()) {
      return {
        error: "Invalid --account: must be a non-empty account number string.",
      };
    }
    accountNumber = args.account.trim();
  }

  let countryCode;
  if (args.country !== undefined) {
    if (
      typeof args.country !== "string" ||
      !isValidIsoCountryCode(args.country)
    ) {
      const display =
        typeof args.country === "string" ? args.country.trim() : "";
      return {
        error: `Invalid --country: "${display}" is not a valid ISO 3166-1 alpha-2 country code (e.g. ET).`,
      };
    }
    countryCode = args.country.trim().toUpperCase();
  }

  return {
    payload: {
      bank,
      amount,
      verMethod,
      rawProof,
      ...(accountNumber ? { accountNumber } : {}),
      ...(countryCode ? { countryCode } : {}),
      ...(amountTolerance !== undefined ? { amountTolerance } : {}),
    },
  };
}

export function classifyFailure(reason) {
  const r = String(reason || "");

  if (
    r.startsWith("No parser registered for bank:") ||
    r.startsWith("Unsupported verification method:")
  ) {
    return "UNSUPPORTED";
  }

  if (
    r.startsWith("Fetch failed for ") ||
    r.includes("timeout") ||
    r.includes("ECONNREFUSED") ||
    r.includes("ENOTFOUND") ||
    r.includes("ECONNRESET") ||
    r.includes("ETIMEDOUT") ||
    r.includes("Cannot find module 'puppeteer'") ||
    r.includes("Cannot find package 'puppeteer'") ||
    r.includes("Failed to launch the browser") ||
    r.includes("Could not extract link from OCR result") ||
    r.includes("Parser returned no receipt data") ||
    r.includes("Server returned HTML instead of PDF") ||
    r.includes("Response is not a valid PDF") ||
    r.includes("PDF parsed but no text extracted") ||
    r.includes("Failed to parse") ||
    r.includes("Invalid Telebirr receipt: transaction row not found") ||
    r.includes("Expected at least 3 info-table") ||
    r.includes("Unexpected response type from Awash receipt page") ||
    r.includes("CBE v2 receipt page does not contain expected receipt data") ||
    r.includes("Could not extract amount from") ||
    r.startsWith("No URL validator registered for bank:")
  ) {
    return "INCONCLUSIVE";
  }

  return "FAILED";
}

export async function runVerification(argv, deps = {}) {
  const args = parseArgs(argv);
  const { payload, error } = buildPayload(args);

  if (error) {
    return {
      exitCode: 2,
      stderr: { outcome: "FAILED", error },
    };
  }

  const engine = deps.engine ?? new (loadEngine(deps).VerificationEngine)();
  const engineResult = await engine.verify(payload);
  const outcome =
    engineResult.status === "SUCCESS"
      ? "VERIFIED"
      : classifyFailure(engineResult.reason);

  return {
    exitCode: outcome === "VERIFIED" ? 0 : 1,
    stdout: { outcome, engineResult },
  };
}

async function main() {
  const result = await runVerification(process.argv.slice(2));
  if (result.stderr) {
    console.error(JSON.stringify(result.stderr));
  }
  if (result.stdout) {
    console.log(JSON.stringify(result.stdout, null, 2));
  }
  process.exit(result.exitCode);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch((err) => {
    console.error(
      JSON.stringify({
        outcome: "INCONCLUSIVE",
        error: err instanceof Error ? err.message : "Unexpected execution error",
      }),
    );
    process.exit(1);
  });
}
