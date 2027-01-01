import crypto from "crypto";
import { X402PaymentRequirement, X402Receipt } from "../types";

const CHALLENGE_ERROR_PREFIX = "Invalid x402 challenge header";

function stripQuotes(value: string): string {
  return value.trim().replace(/^"|"$/g, "");
}

function parseAmount(val: string): bigint {
  // Edge case: negative amounts (e.g. `amount=-5`) must be rejected, while
  // a zero amount (`amount=0`) is still a valid non-negative integer.
  if (!/^\d+$/.test(val)) {
    throw new Error(`${CHALLENGE_ERROR_PREFIX}: malformed amount "${val}"`);
  }
  return BigInt(val);
}

function parseExpiry(val: string): number {
  const parsedExpiry = parseInt(val, 10);
  if (!Number.isFinite(parsedExpiry)) {
    throw new Error(`${CHALLENGE_ERROR_PREFIX}: malformed expiry "${val}"`);
  }
  return parsedExpiry;
}

export class X402PaymentHandler {
  private readonly privateKey: string;
  public readonly accountAddress: string;

  constructor(privateKey: string, accountAddress: string) {
    this.privateKey = privateKey;
    this.accountAddress = accountAddress;
  }

  /**
   * Parse a `WWW-Authenticate` header from an HTTP 402 Payment Required response
   * into an {@link X402PaymentRequirement}.
   *
   * The header is expected to be a comma-separated list of `key=value` pairs,
   * for example:
   * `x402 payee=0xabc, amount=1000, token=0xdef, nonce=n1, expiry=1700000000000`.
   * Quotes around values are stripped. When omitted, `scheme`, `chainId`, and
   * `network` default to `"x402"`, `2368`, and `"kite-testnet"` respectively.
   *
   * @param headerValue - Raw `WWW-Authenticate` header value.
   * @returns The parsed payment requirement.
   * @throws {Error} If the header is empty, or if `amount` is not a non-negative
   * integer or `expiry` is not a finite integer.
   */
  public parseChallenge(headerValue: string): X402PaymentRequirement {
    if (typeof headerValue !== "string" || headerValue.trim().length === 0) {
      throw new Error(`${CHALLENGE_ERROR_PREFIX}: header value is empty`);
    }

    const parts = headerValue.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
    const result: Partial<X402PaymentRequirement> = {
      scheme: "x402",
      chainId: 2368,
      network: "kite-testnet",
    };

    for (const part of parts) {
      const [key, val] = part.split("=").map(stripQuotes);
      if (!key || val === undefined || val.length === 0) continue;
      if (key === "payee") result.payee = val;
      if (key === "amount") result.amount = parseAmount(val);
      if (key === "token") result.tokenAddress = val;
      if (key === "nonce") result.nonce = val;
      if (key === "expiry") result.expiry = parseExpiry(val);
    }

    return result as X402PaymentRequirement;
  }

  /**
   * Generate a signed cryptographic receipt satisfying an x402 challenge.
   *
   * The receipt is signed with HMAC-SHA256 using this handler's private key over
   * `${receiptId}:${accountAddress}:${payee}:${amount}:${nonce}:${timestamp}`.
   * The returned receipt carries the payer address, payee, amount, signature, and
   * a millisecond timestamp.
   *
   * @param req - Payment requirement previously parsed from a challenge.
   * @returns A signed {@link X402Receipt} ready to be sent to the payee.
   * @throws {Error} If `req` is missing or lacks a non-empty `payee` or an `amount`.
   */
  public generateReceipt(req: X402PaymentRequirement): X402Receipt {
    if (!req || typeof req.payee !== "string" || req.payee.length === 0) {
      throw new Error("Cannot generate receipt: missing payee");
    }
    if (req.amount === undefined || req.amount === null) {
      throw new Error("Cannot generate receipt: missing amount");
    }

    const receiptId = `rcpt_${crypto.randomBytes(12).toString("hex")}`;
    const timestamp = Date.now();
    const digestPayload = `${receiptId}:${this.accountAddress}:${req.payee}:${req.amount}:${req.nonce}:${timestamp}`;
    const signature = crypto.createHmac("sha256", this.privateKey).update(digestPayload).digest("hex");

    return {
      receiptId,
      payer: this.accountAddress,
      payee: req.payee,
      amount: req.amount,
      signature,
      timestamp,
    };
  }

  /**
   * Verify receipt authenticity on the payee side.
   *
   * Checks that the receipt payee matches the requirement payee
   * (case-insensitively), that the receipt amount covers the required amount,
   * that the requirement has a finite `expiry` in the future, and that a
   * non-empty signature is present. Note: this performs structural and timing
   * checks only; callers that need full cryptographic verification should
   * recompute the HMAC digest against the receipt fields.
   *
   * @param receipt - Receipt submitted by the payer.
   * @param req - Original payment requirement the receipt must satisfy.
   * @returns `true` if the receipt passes all checks, otherwise `false`.
   */
  public verifyReceipt(receipt: X402Receipt, req: X402PaymentRequirement): boolean {
    if (!receipt || !req) return false;
    if (typeof receipt.payee !== "string" || typeof req.payee !== "string") return false;
    if (receipt.payee.toLowerCase() !== req.payee.toLowerCase()) return false;
    if (receipt.amount === undefined || receipt.amount === null) return false;
    if (receipt.amount < req.amount) return false;
    if (!Number.isFinite(req.expiry)) return false;
    if (Date.now() > req.expiry) return false;
    return Boolean(receipt.signature && receipt.signature.length > 0);
  }
}
