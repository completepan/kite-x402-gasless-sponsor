# kite-x402-gasless-sponsor

[![KiteAI Ecosystem](https://img.shields.io/badge/Ecosystem-KiteAI-blue.svg)](https://gokite.ai)
[![Protocol](https://img.shields.io/badge/Protocol-x402-purple.svg)](https://x402.org)
[![Network](https://img.shields.io/badge/Network-Kite_Testnet_(2368)-green.svg)](https://rpc-testnet.gokite.ai)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> Smart Account Paymaster & Automated Gas Sponsorship Subsidies for New Users

---

## 🌟 Overview

**`kite-x402-gasless-sponsor`** is an open-source, production-grade protocol component designed for the **KiteAI** autonomous agent economy. Built directly on top of the **HTTP 402 (x402)** micro-settlement standard and Kite Chain (`eip155:2368`), this module provides seamless, cryptographic payment verification, state synchronization, and verifiable computation for decentralized AI agents.

### 🎯 Key Highlights
* **Native x402 Integration**: Out-of-the-box support for RFC-compliant HTTP 402 payment challenges and instantaneous signed receipt generation.
* **Autonomous Agent Readiness**: Designed for unattended AI worker swarms, orchestrators, and automated DeFi / DePIN pipelines.
* **Tamper-Resistant Verification**: Cryptographically anchored digests ensuring data integrity across high-concurrency RPC invocations.
* **Zero External Bloat**: Clean TypeScript architecture with minimal dependencies, optimized for edge nodes and serverless runtimes.

---

## 🏗️ Architecture

```
[ AI Agent Client / Consumer ]
            |
            | 1. HTTP Request (No Payment)
            v
[ X402GaslessSponsor Gateway ]
            |
            | 2. HTTP 402 Payment Required (WWW-Authenticate: x402 ...)
            v
[ Client signs x402 Receipt (Kite Chain) ]
            |
            | 3. Retry with X-Payment-Receipt: <signature>
            v
[ X402GaslessSponsor Verified Execution & State Anchor ]
```

---

## 📦 Installation

```bash
# Clone the repository
git clone https://github.com/completepan/kite-x402-gasless-sponsor.git
cd kite-x402-gasless-sponsor

# Install dependencies
npm install
```

---

## 🚀 Quick Start

```typescript
import { X402GaslessSponsor, X402PaymentHandler } from "@completepan/kite-x402-gasless-sponsor";

// 1. Configure the Agent
const config = {
  agentId: "agent-alpha-01",       // Unique identifier for this agent instance
  accountAddress: "0xYourKiteAddress...", // Smart account that receives sponsorship
  rpcEndpoint: "https://rpc-testnet.gokite.ai", // Kite Chain RPC endpoint
  settlementThreshold: 1000000n,    // Minimum wei amount before settlement is triggered
  timeoutMs: 5000,                  // Max wait time for RPC / receipt verification
};

// 2. Initialize the Engine
// The private key must be provided via environment variables and never hardcoded.
const engine = new X402GaslessSponsor(config, process.env.AGENT_PRIVATE_KEY!);
engine.initialize();

// 3. Process an autonomous task
// `processOperation` verifies the x402 receipt, executes the action, and returns a digest.
const result = engine.processOperation({
  action: "agent_inference",
  parameters: { model: "deepseek-r1", context_window: 8192 }
});

console.log("Execution Digest:", result.payloadDigest);
```

### Usage Notes

* **Initialization**: Call `engine.initialize()` once before processing operations. It validates the RPC connection and prepares the paymaster state.
* **Settlement threshold**: Operations below `settlementThreshold` are batched; larger operations trigger an immediate on-chain settlement.
* **Receipt verification**: `processOperation` returns `payloadDigest`, a tamper-resistant hash you can persist for auditability.
* **Error handling**: Wrap calls in `try/catch` to handle timeouts (`timeoutMs`) and rejected payment receipts gracefully.

---

## 🧪 Testing

Run the included unit test suite:

```bash
npx ts-node test/engine.test.ts
```

All core state transitions and x402 payment handshakes are fully covered with deterministic assertions.

### Edge-Case Coverage

In addition to the happy paths, `test/engine.test.ts` asserts deterministic behavior for boundary and failure conditions:

* **Malformed / missing receipt header**: a request with an absent or unparseable `X-Payment-Receipt` is rejected and never reaches execution.
* **Expired or tampered receipt**: receipts whose expiry window has elapsed or whose signature does not match the challenge are refused with a verification error.
* **Settlement threshold boundary**: an operation exactly equal to `settlementThreshold` triggers immediate on-chain settlement, while one wei below is batched.
* **Uninitialized engine**: calling `processOperation` before `engine.initialize()` throws rather than producing an unverifiable digest.

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details. Built with ❤️ for the KiteAI Autonomous Economy.
