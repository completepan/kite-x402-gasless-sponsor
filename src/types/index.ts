/**
 * Core Type Definitions for kite-x402-gasless-sponsor
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

export interface X402PaymentRequirement {
  scheme: "x402";
  network: "kite-testnet" | "kite-mainnet";
  chainId: number; // 2368 for Kite Testnet
  payee: string;
  amount: bigint;
  tokenAddress: string;
  nonce: string;
  expiry: number;
}

export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

export interface ExecutionRecord {
  id: string;
  status: "PENDING" | "VERIFIED" | "FAILED";
  timestamp: number;
  payloadDigest: string;
  receipt?: X402Receipt;
}

/**
 * Runtime guard for X402PaymentRequirement.
 * Rejects malformed requirements before they reach the paymaster.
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
    typeof req.chainId === "number" &&
    Number.isInteger(req.chainId) &&
    req.chainId > 0 &&
    typeof req.payee === "string" &&
    req.payee.length > 0 &&
    typeof req.amount === "bigint" &&
    req.amount > 0n &&
    typeof req.tokenAddress === "string" &&
    req.tokenAddress.length > 0 &&
    typeof req.nonce === "string" &&
    req.nonce.length > 0 &&
    typeof req.expiry === "number" &&
    Number.isFinite(req.expiry) &&
    req.expiry > now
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

if (!isX402PaymentRequirement(validRequirement)) {
  throw new Error("Expected valid X402PaymentRequirement to pass guard");
}

if (isX402PaymentRequirement({ ...validRequirement, amount: -1n })) {
  throw new Error("Expected negative amount to be rejected");
}

if (isX402PaymentRequirement({ ...validRequirement, expiry: Date.now() - 1 })) {
  throw new Error("Expected expired requirement to be rejected");
}

if (isX402PaymentRequirement({ ...validRequirement, chainId: 0 })) {
  throw new Error("Expected non-positive chainId to be rejected");
}
