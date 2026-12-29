# Fiden

**A private dollar on Midnight, backed by public collateral.**

Payments with a normal stablecoin are open to the world: anyone can look up what you hold and whom you pay. Fiden is a design for a stablecoin that keeps this private, while everyone can still check that the coins are backed.

You lock NIGHT, the token of the [Midnight](https://midnight.network) blockchain, in a vault and issue **FDN**, a token that aims to be worth one US dollar. Vaults are public. Payments in FDN are not.

> [!WARNING]
> **This is a prototype.** It is not audited, it does not run on any public network, and it must not be used with real funds. There is no FDN token to buy. Anyone who offers one is not part of this project.

- [Whitepaper](docs/whitepaper/Fiden-whitepaper.pdf) (12 pages): the full design
- [Test report](docs/technical/test-report.md): what was tested, what was not, and the known weaknesses

## How it works

```mermaid
flowchart LR
    Owner[Vault owner] -- locks NIGHT --> Vault[(Public vault)]
    Vault -- issues FDN --> Wallets[Private payments in FDN]
    Wallets -- repay or redeem --> Vault
    Posters[Seven price posters] -- price of NIGHT --> Vault
    Liquidator -- closes unsafe vaults --> Vault
```

- **Issue.** Every new FDN needs at least $2.50 of NIGHT behind it.
- **Pay.** A payment in FDN hides the amount, the sender and the receiver.
- **Repay.** Burn the FDN you borrowed, plus interest, and take your NIGHT back.
- **Redeem.** Anyone can exchange FDN for about a dollar of NIGHT from a vault. This supports the price.
- **Liquidate.** When a vault holds less than $2.00 of NIGHT per dollar of debt, anyone can close part or all of it for a reward.
- **Daily update.** Once a day, anyone can send the update that sets the interest rate and the limit on new FDN. No vote is needed.

**What is public and what is private?**

| Private | Public |
|---|---|
| The FDN balance of every wallet | The collateral and debt of every vault |
| The amount, sender and receiver of every payment | The amounts that are issued, repaid, redeemed and liquidated |
| Who owns a vault, except through the NIGHT addresses it uses | The NIGHT addresses that deposit and withdraw |

Privacy grows with the number of users. With only a few users, guessing is easy.

## Status

| Part | State |
|---|---|
| Vaults, prices, debt limit, interest, liquidation, redemption | Built and tested offline |
| Savings (version 2) | First part built and tested offline |
| Newer rules of the whitepaper | **Not built yet** |
| App, public testnet, audit, mainnet | Not started |

The whitepaper is ahead of the code. The missing rules are redemption in two steps, takeover of unsafe vaults, the new interest curve, newer prices for liquidations, the new division of interest, and the orderly end. The [test report](docs/technical/test-report.md#differences-between-the-prototype-and-the-whitepaper) compares them one by one.

## Folders

| Folder | Content |
|---|---|
| [`contracts/v1`](contracts/v1/fiden.compact) | The contract, version 1 |
| [`contracts/v2`](contracts/v2/savings.compact) | The savings functions that can be added to version 1. This file is generated: change version 1 or `scripts/make-savings.cjs` instead |
| [`tests`](tests) | Tests that run the contract on Midnight's own ledger code, without a network |
| [`simulation`](simulation) | Stress tests of the economic rules on real NIGHT prices, with data and results |
| [`scripts`](scripts) | Build and test scripts |
| [`docs`](docs) | Whitepaper and test report |
| [`website`](website) | The website: plain HTML, CSS and JavaScript, without a build step. Download the folder and open `index.html` in a browser to see it |

Start with `contracts/v1/fiden.compact`. The comments at the top explain the units and the main rule of the design. Two names differ from the whitepaper: the *reserve* is `buffer` in the code, and the income for *development* is `founderDue`.

## Run the tests

You need:

- Linux, or Windows with WSL
- Node.js 22 or newer
- About 4 GB of memory
- The Compact compiler, **version 0.37.0**: download the file for your system from its [release page](https://github.com/midnightntwrk/compact/releases/tag/compactc-v0.37.0) and unzip it

Then run this in the folder of this repository:

```bash
npm ci
COMPACTC=/path/to/compactc npm run build   # about two minutes
npm test                                   # about ten minutes
```

On Windows, keep the repository inside the WSL file system and not under `/mnt/c`.

<details>
<summary>More checks</summary>

```bash
node tests/v1/known-limits.mjs             # known weaknesses of the prototype
node tests/v1/measure-fees.mjs             # fee and block share of each action
node tests/v1/measure-size.mjs             # size of a deployment
MS=60000 SEED=7 HARD=1 node tests/v1/random.test.mjs   # random actions with crashes
node tests/v1/prove.mjs deposit            # one real proof; run these one at a time
```

The last one downloads Midnight's public setup files the first time, about 40 MB.

</details>

## Run the simulation

This needs only Node.js, and also works on Windows without WSL.

```bash
cd simulation
node stress.mjs 0/6      # one of six parts of the crash test; without "0/6" it runs all of them
node parameters.mjs      # other ratios and market limits
node growth.mjs          # growth from 100,000 FDN
node old-prices.mjs      # profit from old prices
node rate-attack.mjs     # pushing the interest rate up on purpose
```

The outputs used in the whitepaper are in [`simulation/results`](simulation/results). The prices in `simulation/data` come from the public interface of Binance. In that folder, `node download.mjs` downloads them again, and `node market-depth.mjs` measures how much NIGHT the market can absorb now.

## Feedback

Questions, mistakes and ideas are welcome as an issue. Criticism of the design is especially useful at this stage.

## License

[MIT](LICENSE). You may use, change and share this project, also commercially, as long as you keep the license text. It comes without any warranty. The price data in `simulation/data` comes from Binance and is not covered by this license.

The Fiden name and the logo files in `brand/` and `website/images/` are not covered by the MIT license either. Please do not use them for another project or in a way that suggests a connection with Fiden. The font in `website/fonts` has its own license, the [SIL Open Font License](website/fonts/OFL.txt).
