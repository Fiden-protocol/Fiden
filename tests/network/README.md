# Tests on a private Midnight node

These tests use real blocks, real proofs, real fees and real time. The node runs on your own computer and is not connected to a public network.

| File | What it does | Time |
|---|---|---:|
| `live.mjs` | Deploys Fiden and uses every function of version 1 that does not need a wait of days, then starts the orderly end | 31 minutes |
| `live-refund.mjs` | A refund after the price of NIGHT fell | 8 minutes |
| `live-savings.mjs` | Shows that the whole contract does not fit in one deployment, and uses the savings functions | 4 minutes |

Most of the time is waiting, because a price can change only once in five minutes.

You need:

1. The [Midnight node](https://github.com/midnightntwrk/midnight-node/releases/tag/node-2.1.300) 2.1.300, started with `CFG_PRESET=dev`, `CHAIN=dev` and `VALIDATOR=true`. It must answer on port 9944.
2. Midnight's proof server 9.0.2 on port 6300. It uses about 2 GB of memory.
3. The compiled contract in `out/` (`npm run build`).
4. A folder with the `genesis` folder of the node release and a file `sponsors.json`. That file holds the keys of the public development wallets, which own all NIGHT on such a node: `[{ "dust": "<seed of the DUST key>", "night": "<secret key for NIGHT>" }, ...]`, both in hexadecimal.

```bash
NODE_DIR=/path/to/that/folder node tests/network/live.mjs
```

Never put keys of a wallet with real funds in `sponsors.json`.
