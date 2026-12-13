import { UrlValidationConfig } from "../../types";

export const BOA_CONFIG: UrlValidationConfig = {
  domains: ["cs.bankofabyssinia.com"],
  validate(parsed) {
    const segments = parsed.pathname.split("/").filter(Boolean);
    const hasReceiptPath = segments.some(
      (segment) => segment.toLowerCase() === "receipt",
    );
    const isSlipPath = segments[0]?.toLowerCase() === "slip";
    const trx = parsed.searchParams.get("trx")?.trim() ?? "";

    if (hasReceiptPath) {
      return;
    }

    if (isSlipPath && /^[A-Z0-9]{8,}$/i.test(trx)) {
      return;
    }

    throw new Error("The link does not appear to be a BOA receipt.");
  },
};
