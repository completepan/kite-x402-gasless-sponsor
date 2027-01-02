/**
 * Core Type Definitions for kite-x402-gasless-sponsor
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

/**
 * Payment requirement issued by a payee under the x402 scheme.
 *
 * All fields are validated at runtime by {@link isX402PaymentRequirement}
 * before the requirement is forwarded to the paymaster.
 */
export interface X402PaymentRequirement {
  /** Payment scheme identifier; always `"x402"` for this protocol. */
  scheme: "x402";
  /** Target Kite network the payment must settle on. */
  network: "kite-testnet" | "kite-mainnet";
  /** EIP-155 chain id; `2368` for Kite Testnet. Must be a positive integer. */
  chainId: number;
  /** Recipient address that receives the sponsored payment. */
  payee: string;
  /** Amount owed in the smallest unit of `tokenAddress`; must be strictly positive. */
  amount: bigint;
  /** ERC-20 token contract used for settlement. */
  tokenAddress: string;
  /** Unique nonce that prevents requirement replay. */
  nonce: string;
  /** Unix epoch milliseconds after which the requirement is no longer valid. */
  expiry: number;
}

/**
 * Signed proof that a payment requirement was fulfilled on-chain.
 */
export interface X402Receipt {
  /** Unique identifier for the receipt. */
  receiptId: string;
  /** Address that funded the payment (may be the sponsor). */
  payer: string;
  /** Address that received the payment. */
  payee: string;
  /** Amount transferred, in the smallest unit of the settlement token. */
  amount: bigint;
  /** Signature over the receipt payload produced by the payer. */
  signature: string;
  /** Unix epoch milliseconds when the receipt was created. */
  timestamp: number;
  /** Block number of the settlement transaction, once mined. */
  blockNumber?: number;
}

/**
 * Runtime configuration for a sponsored agent.
 */
export interface AgentConfig {
  /** Stable identifier for the agent. */
  agentId: string;
  /** Smart account address controlled by the agent. */
  accountAddress: string;
  /** JSON-RPC endpoint used to submit and observe settlement transactions. */
  rpcEndpoint: string;
  /** Minimum accumulated amount (in token base units) before settlement is attempted. */
  settlementThreshold: bigint;
  /** Maximum time in milliseconds to wait for a settlement to confirm. */
  timeoutMs: number;
}

/**
 * Audit record for a single sponsored execution.
 */
export interface ExecutionRecord {
  /** Unique identifier for the execution. */
  id: string;
  /** Lifecycle state of the execution. */
  status: "PENDING" | "VERIFIED" | "FAILED";
  /** Unix epoch milliseconds when the execution was recorded. */
  timestamp: number;
  /** Digest of the request payload, used for integrity checks. */
  payloadDigest: string;
  /** Settlement receipt, present once the execution has been verified. */
  receipt?: X402Receipt;
}

/** Returns true when `value` is a string with at least one character. */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

/** Returns true when `value` is a finite integer strictly greater than zero. */
function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/** Returns true when `value` is a bigint strictly greater than zero. */
function isPositiveBigInt(value: unknown): value is bigint {
  return typeof value === "bigint" && value > 0n;
}

/** Returns true when `value` is a finite number strictly after `now`. */
function isFutureTimestamp(value: unknown, now: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > now;
}

/**
 * Runtime guard for {@link X402PaymentRequirement}.
 * Rejects malformed requirements before they reach the paymaster.
 *
 * A requirement is accepted only when:
 * - `scheme` is `"x402"` and `network` is `"kite-testnet"` or `"kite-mainnet"`;
 * - `chainId` is a positive integer and `amount` is a positive bigint;
 * - `payee`, `tokenAddress`, and `nonce` are non-empty strings;
 * - `expiry` is a finite timestamp strictly greater than `now`.
 *
 * @param value - Untrusted value to validate.
 * @param now - Reference time in Unix epoch milliseconds; injectable for deterministic tests.
 * @returns `true` when `value` satisfies every requirement field.
 */
export function isX402PaymentRequirement(
  value: unknown,
  now: number = Date.now()
): value is X402PaymentRequirement {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const req = value as Partial<X402PaymentRequirement>;

  return (
    req.scheme === "x402" &&
    (req.network === "kite-testnet" || req.network === "kite-mainnet") &&
    isPositiveInteger(req.chainId) &&
    isNonEmptyString(req.payee) &&
    isPositiveBigInt(req.amount) &&
    isNonEmptyString(req.tokenAddress) &&
    isNonEmptyString(req.nonce) &&
    isFutureTimestamp(req.expiry, now)
  );
}

// Edge-case assertions: negative amounts and expired requirements must be rejected.
const validRequirement: X402PaymentRequirement = {
  scheme: "x402",
  network: "kite-testnet",
  chainId: 2368,
  payee: "0x0000000000000000000000000000000000000001",
  amount: 1n,
  tokenAddress: "0x0000000000000000000000000000000000000002",
  nonce: "nonce-1",
  expiry: Date.now() + 60_000,
};

// Baseline: a well-formed requirement with a future expiry must be accepted.
if (!isX402PaymentRequirement(validRequirement)) {
  throw new Error("Expected valid X402PaymentRequirement to pass guard");
}

// Amounts must be strictly positive; zero or negative values are rejected.
if (isX402PaymentRequirement({ ...validRequirement, amount: -1n })) {
  throw new Error("Expected negative amount to be rejected");
}

// Expired requirements (expiry <= now) must be rejected.
if (isX402PaymentRequirement({ ...validRequirement, expiry: Date.now() - 1 })) {
  throw new Error("Expected expired requirement to be rejected");
}

// Chain ids must be positive integers; zero is invalid.
if (isX402PaymentRequirement({ ...validRequirement, chainId: 0 })) {
  throw new Error("Expected non-positive chainId to be rejected");
}
