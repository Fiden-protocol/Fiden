# Test report: Fiden prototype

23 December 2026. This report belongs to draft 3 of the [whitepaper](../whitepaper/Fiden-whitepaper-draft-3.pdf). It describes what was tested, how to repeat it, and what the tests do not show.

**The prototype is not audited and must not be used with real funds.**

## What was tested

| Part | Where | How |
|---|---|---|
| Contract, version 1 | `contracts/v1/fiden.compact` | Compact 0.37.0. The tests run the compiled contract and apply every transaction with Midnight's own ledger code (`@midnightntwrk/ledger-v9` 1.0.2) |
| Savings, first part of version 2 | `contracts/v2/savings.compact` | Added to a running version 1 with two of three update keys |
| Economic rules | `simulation/` | A separate model on real NIGHT prices. It does not run the contract |

All tests ran on one computer, without a network. A *vault* holds the NIGHT that backs a loan, and a *poster* is one of the four senders of the NIGHT price.

## Results

| Test | Result |
|---|---|
| `tests/v1/core.test.mjs` | 16 of 16 pass: issuing, repaying, withdrawing, the ceiling, the daily update, fees that are prepared early |
| `tests/v1/auto.test.mjs` | 18 of 18 pass: interest, ceiling, income, prices, liquidation, redemption |
| `tests/v2/savings.test.mjs` | 5 of 5 checks pass |
| `tests/v1/random.test.mjs` | More than 1,500 random actions in 19 runs, including crashes with losses. After every step, all FDN and all NIGHT were accounted for |
| Many users at once | 10 loans, 10 repayments, a new price and the daily update were prepared at the same moment. All 20 user actions were accepted |

### Size and fees

Measured with the ledger's own cost rules, at the lowest network price. The proof that pays the fee is not included.

| Action | Share of one block | Fee in DUST |
|---|---:|---:|
| Deposit | 11.1% | 1.54 |
| Issue | 10.6% | 1.79 |
| Repay | 15.7% | 3.05 |
| Withdraw | 11.2% | 1.65 |
| Redeem (one step) | 16.1% | 3.31 |
| Liquidate | 16.1% | 2.92 |
| Send a price | 11.9% | 1.55 |
| Daily update | 6.6% | 1.07 |
| Private payment | 7.6% | 0.99 |

The share depends on how full the contract already is, so it differs a little between runs. Deploying the contract uses about 56% of the limit for one transaction. A deployment of 61% is known to work and one of 65% is known to fail, so new functions have to be added in a second step.

### Time to make a proof

Real proofs, made with Midnight's browser prover on a laptop. The ledger code accepted every one.

| Action | Time |
|---|---:|
| Daily update | 9 s |
| Deposit | 23 s |
| Send a price | 40 s |
| Withdraw | 42 s |
| Issue | 82 s |
| Redeem (one step) | 314 s |
| Repay | 359 s |
| Liquidate | 380 s |

Midnight's own proof server should be much faster. That has not been measured.

### Simulation

The results are in `simulation/results/`. The whitepaper uses these numbers in Sections 6, 8 and 12.

## Differences between the prototype and the whitepaper

The whitepaper is ahead of the code. These rules are **not in the prototype yet**:

| Whitepaper | Prototype |
|---|---|
| Redemption in two steps, at the first price after the request | One step, with any price of the last 20 minutes |
| Takeover of an unsafe vault | Does not exist |
| Interest rate from a curve, at most one point higher each day | Fixed steps: up 0.25 or 1 point, down 0.05 |
| Liquidation with a price of at most 10 minutes old | At most 20 minutes |
| No interest for development while the reserve is below 1% | 50% from the start |
| Development shares only in the first 3% of the rate | In the first 5% |
| Orderly end | Does not exist |

Names also differ. The *reserve* is called `buffer` in the code, and the income for *development* is called `founderDue`.

## Known weaknesses of the prototype

`tests/v1/known-limits.mjs` shows four of them. The first two are the reason for new rules in the whitepaper.

1. **Old prices in a redemption.** NIGHT rose 6% in 15 minutes. With the old price, a redeemer paid 502.50 FDN and received NIGHT worth $530.
2. **Old prices in a liquidation.** A vault that was safe again at 224% was liquidated with a price of 10.8 minutes old, when its ratio was 191%.
3. **One user can take the whole starting ceiling** of 100,000 FDN.
4. **A loan prepared before the daily update is refused after it** and has to be made again. A repayment is accepted.

## What the tests do not show

- Fees, block times and wallets on a public network.
- The new rules in the table above. Of these, the takeover, the two-step price and the interest curve were only simulated or calculated.
- Behaviour of real users, posters and liquidators.
- Security against experts. That needs an audit.

## How to repeat it

See [Run the tests](../../README.md#run-the-tests) in the README.
