# StockLens Agent

Research-only agent for tokenized-stock portfolios on Base. Built for the
Base Stocks Maxxing hackathon (Agentic Stock Finance track).

**It never places trades.** No wallet connection, no signing, no order
execution, no custody.

## Try the demo

Open `index.html` (same file as `stocklens-demo.html`) in any browser —
single file, zero dependencies, no build step.

On load it performs a **live, read-only Base mainnet check** (chain 8453)
via Base's public RPC (`https://mainnet.base.org`, no API key):
`eth_chainId`, `eth_blockNumber`, and `eth_call` `symbol()` / `decimals()` /
`totalSupply()` for the real Coinbase tokenized-stock contracts
AAPLc / NVDAc / MSFTc / TSLAc plus native USDC. The panel shows the
endpoint, block height and fetch timestamp. If the RPC is unreachable it
says so and falls back to labelled sample mode — it never presents sample
data as live. Total supply is not a price, a holding, or a recommendation.

Below the live panel, portfolio analytics (concentration HHI / top-3,
annualized volatility, max drawdown, correlation matrix, event calendar,
evidence-linked conclusions, stress test, JSON decision-log export) run on
**clearly labelled sample data**, kept separate from the live read.

## Verify

```bash
node validate.mjs        # 42/42 checks: analytics math + live-integration logic
node check-base-live.mjs # real read-only call to Base public RPC, prints result
```

Contract addresses for AAPLc / NVDAc / MSFTc / TSLAc come from Coinbase's
public Tokenized Stocks API; USDC is Circle's native USDC on Base.
