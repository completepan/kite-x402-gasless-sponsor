import crypto from "crypto";
import { AgentConfig, ExecutionRecord, X402Receipt } from "../types";
import { X402PaymentHandler } from "../x402/client";

/**
 * X402GaslessSponsor
 * Smart Account Paymaster & Automated Gas Sponsorship Subsidies for New Users
 */
export class X402GaslessSponsor {
  private readonly config: AgentConfig;
  private readonly records: Map<string, ExecutionRecord> = new Map();
  private readonly paymentHandler: X402PaymentHandler;

  constructor(config: AgentConfig, privateKey: string) {
    this.config = config;
    this.paymentHandler = new X402PaymentHandler(privateKey, config.accountAddress);
  }

  public initialize(): void {
    console.log(`[X402GaslessSponsor] Initialized for agent ${this.config.agentId} on Kite Network (chainId: 2368)`);
  }

  public processOperation(payload: Record<string, unknown>, receipt?: X402Receipt): ExecutionRecord {
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
      throw new TypeError("[X402GaslessSponsor] processOperation requires a non-null object payload");
    }

    const id = `op_${crypto.randomBytes(8).toString("hex")}`;
    const payloadStr = JSON.stringify(payload);
    if (payloadStr === undefined) {
      throw new TypeError("[X402GaslessSponsor] payload is not serializable to JSON");
    }
    const digest = crypto.createHash("sha256").update(payloadStr).digest("hex");

    const hasValidReceipt = this.isValidReceipt(receipt);

    const record: ExecutionRecord = {
      id,
      status: hasValidReceipt ? "VERIFIED" : "PENDING",
      timestamp: Date.now(),
      payloadDigest: digest,
      receipt: hasValidReceipt ? receipt : undefined,
    };

    this.records.set(id, record);
    return record;
  }

  private isValidReceipt(receipt?: X402Receipt): receipt is X402Receipt {
    if (!receipt || typeof receipt !== "object") {
      return false;
    }
    const candidate = receipt as unknown as Record<string, unknown>;
    return Object.keys(candidate).length > 0 && Object.values(candidate).every((value) => value !== undefined && value !== null);
  }

  public getRecord(id: string): ExecutionRecord | undefined {
    if (typeof id !== "string" || id.length === 0) {
      return undefined;
    }
    return this.records.get(id);
  }

  public getStats(): { totalRecords: number; verifiedCount: number } {
    let verified = 0;
    for (const rec of this.records.values()) {
      if (rec.status === "VERIFIED") verified++;
    }
    return { totalRecords: this.records.size, verifiedCount: verified };
  }
}
