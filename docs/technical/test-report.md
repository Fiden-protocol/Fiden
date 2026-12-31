# Test report: Fiden prototype

31 December 2026. This report belongs to the [whitepaper](../whitepaper/Fiden-whitepaper.pdf). It describes what was tested, how to repeat it, and what the tests do not show.

**The prototype is not audited and must not be used with real funds.**

## What was tested

| Part | Where | How |
|---|---|---|
| Contract, version 1 | `contracts/v1/fiden.compact` | Compact 0.37.0. The tests run the compiled contract and apply every transaction with Midnight's own ledger code (`@midnightntwrk/ledger-v9` 1.0.2) |
| The same contract on a real node | `tests/network/` | Midnight node 2.1.300 and proof server 9.0.2 on one computer: real blocks, real proofs, real fees, real time. No public network |
| Savings, first part of version 2 | `contracts/v2/savings.compact` | Added to a running version 1 with three of five update keys |
| Orderly end | `contracts/v2/end.compact` | Added to a running version 1 with three of five update keys |
| Economic rules | `simulation/` | A separate model on real NIGHT prices. It does not run the contract |

A *vault* holds the NIGHT that backs a loan, and a *poster* is one of the seven senders of the NIGHT price.

## Results without a network

| Test | Result |
|---|---|
| `tests/v1/core.test.mjs` | 16 of 16 pass: issuing, repaying, withdrawing, the ceiling, the daily update, fees that are prepared early |
| `tests/v1/auto.test.mjs` | 13 of 13 pass: ceiling, income, prices, liquidation, redemption |
| `tests/v1/whitepaper.test.mjs` | 24 of 24 pass: redemption in two steps, refunds, takeover, the interest curve, age of prices, division of income |
| `tests/v1/posters.test.mjs` | 17 of 17 pass: the seven posters and the five update keys, see below |
| `tests/v2/savings.test.mjs` | 6 of 6 checks pass |
| `tests/v2/end.test.mjs` | 6 of 6 pass: the orderly end, also after a fall of 80%, and with savings |
| `tests/v1/random.test.mjs` | On the final version: 247 random actions in two long runs, one of them with crashes and losses of 382 FDN. On the version just before the last change: 250 more. After every step, all FDN and all NIGHT were accounted for |
| `tests/v1/big-state.mjs` | With 9,000 prices (31 days), 2,000 vaults and 2,000 requests in the contract, every action still fits, and the oldest price is removed |

### Results on a real node

`tests/network/live.mjs` used all functions of version 1 that do not need a wait of days, with real proofs. The users had no DUST: a sponsor paid every fee.

| Step on the node | Result |
|---|---|
| Deployment | All 14 functions at once are refused by the node. 8 functions are accepted, and three of five keys added the other 6 one block later. Two of five keys were refused |
| Four deposits at the same moment | All four in one block |
| Four loans at the same moment | All four in one block |
| Private payment, repaying, withdrawing | Accepted |
| Two redemption requests at the same moment | Both in one block. After the next price both were collected from the same vault |
| Five prices at the same moment | All five in one block, and the new price in the next |
| A fall of 34% in 4 prices | New loans stop directly. Healthy vaults cannot be liquidated |
| Liquidation and takeover | Both in one block, 84 seconds after the price: proofs, fees and waiting included. A price can be used for 10 minutes |
| Refund, pause, start of the orderly end | Accepted |
| Savings: add with three of five keys, save, take out | Accepted |

At the end, the state of the contract on the node was equal, byte for byte, to the state in the test.

The fee price of Midnight moves. After many of our own transactions, writing data cost 2.3 times the lowest price. Wallets of posters and liquidators must calculate with the price of that moment.

### New rules

| Rule | Result |
|---|---|
| Redemption in two steps | The vault stays hidden until the NIGHT is collected. A price that contains one post from before the request is refused. Eight requests, a price and two loans that were prepared at the same moment were all accepted, and then eight collections at once too |
| Takeover | A vault at 192% went to 277% after half of it was taken over. The taker needs $1.42 of their own NIGHT for each dollar of debt, as in the whitepaper. It also works while the price is falling |
| Interest curve | Follows the formula of the whitepaper. After an attack in which 35% of all debt is redeemed in one day, the rate peaks at 9.43% on day 7 |
| Orderly end | Holders receive their dollar, owners take back what is left, and any 40 days without a sender are covered. When NIGHT falls 80% during the end, every holder receives the same share |
| Savings | With 10,000 of 40,000 FDN saved for 90 days, savers received 80.54 FDN. The formula of the whitepaper gives 83.09: the difference is a safety margin in the daily update. The rate reaches its full height after about 100 days |

### Posters and keys

Seven posters each write their own record, and any five records of at most 5 minutes old make a price.

| Test | Result |
|---|---|
| Seven prices prepared at the same moment | All seven are accepted |
| Two dishonest and two silent posters | 630 cases: every choice of the four posters, with prices that are far too high, far too low, or one of each. The price always stayed between the prices of honest posters |
| Three silent posters | No new price, also not by counting one poster twice |
| Old records | Refused after 5 minutes, after one use, and with a clock that is set back |
| A poster who is replaced | Their waiting record no longer counts |
| Update keys | Every choice of one or two keys is refused, and every choice of three is accepted |
| Founder | Runs one poster, so a majority of five takes two replacements, which is at least 14 days |

Three dishonest posters can still control the price. In the test they halved it in seven steps, which takes 35 minutes.

### Size and fees

Measured with the ledger's own cost rules, at the lowest network price. The proof that pays the fee is not included.

| Action | Share of one block | Fee in DUST |
|---|---:|---:|
| Deposit | 11.3% | 1.56 |
| Issue | 10.8% | 1.81 |
| Repay | 15.7% | 3.06 |
| Withdraw | 11.9% | 1.72 |
| Ask for a redemption | 15.6% | 3.11 |
| Collect it | 11.4% | 1.69 |
| Liquidate | 16.1% | 2.92 |
| Take over | 6.6% | 1.03 |
| Send a price | 12.5% | 1.59 |
| Make a price from five records | 12.5% | 1.62 |
| Daily update | 6.6% | 1.08 |
| Private payment | 7.6% | 0.99 |

The whole contract does not fit in one deployment: 14 functions are refused. So 8 functions are deployed first, which uses about 50% of the limit, and three of the five update keys add the other 6 directly after. This was done on the real node. A deployment of 61% is known to work and one of 65% is known to fail.

### Time to make a proof

Made with Midnight's proof server on a laptop. The ledger accepted every proof, for every function. The proof that pays the fee takes about 1 second more. The proof server needs about 3 GB of memory. In a web browser the longest proof, a liquidation, took 380 seconds, so liquidators need the proof server.

| Action | Time |
|---|---:|
| Send a price | 5 s |
| Make a price from five records | 3 s |
| Daily update | 2 s |
| Deposit | 8 s |
| Withdraw | 5 s |
| Issue | 15 s |
| Repay | 60 s |
| Ask for a redemption | 54 s |
| Collect it | 8 s |
| Refund | 37 s |
| Lapse | 1 s |
| Liquidate | 46 s |
| Take over | 7 s |
| Pause, replace a poster | 13 s |
| Claim income for development | 11 s |
| Orderly end: finish, cancel, fix, close, open | 1 to 7 s |
| Orderly end: exchange | 41 s |

### Simulation

The results are in `simulation/results/`. The whitepaper uses these numbers in Sections 6, 8 and 12.

## Rules that changed after the tests

The tests showed a weakness in two rules of the whitepaper. The code and the whitepaper both have the new rules since 31 December 2026.

| First rule | New rule | Why |
|---|---|---|
| A redemption uses the first price after the request | All five posts behind that price must also be newer than the request | Posts can be up to 5 minutes old. Somebody could read them, wait until NIGHT rises, and only then ask. On real prices this was possible at 1,364 of 82,618 moments, for a profit of at most 5.0% (`simulation/old-prices.mjs`) |
| If the vault can no longer pay, the FDN comes back minus the fee | The FDN also comes back minus the fall of NIGHT since that price | Somebody could ask twice from one vault, wait, and empty the vault on purpose when NIGHT had fallen: NIGHT after a rise, FDN after a fall. On real prices this gave 1.2% a day on average, paid by owners (`simulation/free-choice.mjs`, and `tests/v1/choice.mjs` with the real contract) |

The code follows the whitepaper in every rule of version 1. Not built are the other ideas of Section 14: more kinds of collateral, a pool for liquidations, view keys and hidden vaults.

Some names differ. The *reserve* is called `buffer` in the code, and the income for *development* is called `founderDue`.

## Known weaknesses of the prototype

`tests/v1/known-limits.mjs` shows the first three.

1. **A short dip can still be used for 10 minutes.** A vault that was safe again at 208% was liquidated with a price of 5.8 minutes old, when its ratio was 191%. After 10 minutes this is refused.
2. **One user can take the whole starting ceiling** of 100,000 FDN.
3. **A loan prepared before the daily update is refused after it** and has to be made again. A repayment is accepted.
4. **A rise of more than 10% in 5 minutes.** The recorded price follows in steps of 10%, so a redeemer could pay too little during such a rise. In the real one-minute prices from March to December 2026 this happened once, with a rise of 10.4%.
5. **Small savings.** The daily update keeps room for people who join at that moment. Savers therefore earn about 2% less than the formula when much is saved, and about 10% less when only 1,000 FDN is saved.

## What the tests do not show

- Behaviour of a public network: many computers, busy blocks and higher fees. The node on this computer makes all blocks itself.
- NIGHT in contracts on mainnet. At the end of 2026 this is not possible there yet, so vaults cannot be filled.
- Wallets and an app. The tests build every transaction themselves.
- Behaviour of real users, posters and liquidators. The posters in the tests are honest, silent or dishonest, but seven people who read the same exchange would make the same mistake.
- Security against experts. That needs an audit.

## How to repeat it

See [Run the tests](../../README.md#run-the-tests) in the README.
