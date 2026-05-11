# Turbine Week 2 — Solana Token & NFT Scripts

Two devnet scripts written for the Turbine cohort: one creates an SPL token (mint, mint-to, transfer, plus on-chain metadata), the other mints a Metaplex Core NFT with art + JSON uploaded to Arweave via Irys and a Royalties plugin attached.

## Prerequisites

- Node.js (built and tested on Node 20+)
- A funded **devnet** keypair saved at the repo root as `dev-account.json` (the standard Solana CLI 64-byte JSON array format, e.g. the output of `solana-keygen new -o dev-account.json`)
- Some devnet SOL on that keypair (`solana airdrop 2 -u devnet --keypair dev-account.json`)
- For the NFT script: a `horse.jpg` image at the repo root (used as the NFT artwork)

## Install

```bash
npm install
```

## Scripts

### `npm run spl:create-and-transfer`

Source: [src/spl/create_token_and_transfer.ts](src/spl/create_token_and_transfer.ts)

End-to-end SPL token flow on devnet:

1. Creates a new SPL mint (9 decimals) with the dev account as mint authority — via `@solana/kit` + `@solana-program/token`.
2. Attaches Metaplex Token Metadata (`Create Metadata Accounts v3`) — name, symbol, URI — via `@metaplex-foundation/mpl-token-metadata`.
3. Mints 1,000 tokens to the dev account's ATA.
4. Transfers 100 tokens to a hard-coded recipient ATA.

Each step prints the resulting transaction signature / mint address.

### `npm run nft:create`

Source: [src/nft/create-nft.ts](src/nft/create-nft.ts)

End-to-end NFT flow using Metaplex Core on devnet:

1. Uploads `./horse.jpg` to Arweave via the **devnet** Irys uploader (`https://devnet.irys.xyz`) and gets back an image URI.
2. Builds the NFT metadata JSON (name, symbol, description, image, attributes), uploads that to Arweave too, and gets a metadata URI.
3. Mints a Core NFT (`create` from `@metaplex-foundation/mpl-core`) pointing at the metadata URI.
4. Attaches a **Royalties** plugin: 5% (500 basis points) to a hard-coded creator address, no rule set.

Logs the image URI, metadata URI, mint address, and both transaction signatures.

## Notes

- Both scripts run against **devnet** and use `commitment: "confirmed"` on the umi RPC. This matters: `@solana/kit`'s `sendTransaction` confirms at `confirmed`, and the default web3.js `Connection` reads at `finalized`. Mixing the two on devnet causes the metadata transaction to simulate against an account that hasn't been finalized yet (`Mint::unpack` panics on an empty slice). Setting umi to `confirmed` keeps the views consistent.
- The recipient address in the SPL transfer step and the royalty creator in the NFT step are both hard-coded — change them in the source if you want to send elsewhere.
- TypeScript is configured with `"ignoreDeprecations": "6.0"` to silence the `moduleResolution: "node10"` deprecation warning until a future migration.
