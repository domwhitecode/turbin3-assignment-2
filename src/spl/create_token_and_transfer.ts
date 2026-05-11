import { address, createClient, generateKeyPairSigner } from '@solana/kit';
import { solanaDevnetRpc } from '@solana/kit-plugin-rpc';
import { signerFromFile } from '@solana/kit-plugin-signer';
import { tokenProgram } from '@solana-program/token';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { createMetadataAccountV3, CreateMetadataAccountV3InstructionAccounts, CreateMetadataAccountV3InstructionArgs, DataV2Args, mplTokenMetadata } from '@metaplex-foundation/mpl-token-metadata';
import { publicKey, createSignerFromKeypair, signerIdentity } from '@metaplex-foundation/umi';
import { readFileSync } from 'fs';
import bs58 from 'bs58';

// initialize umi and signer
const umi = createUmi("https://api.devnet.solana.com", { commitment: "confirmed" }).use(mplTokenMetadata());
const secretKey = JSON.parse(readFileSync("dev-account.json", "utf-8"));
const keypair = umi.eddsa.createKeypairFromSecretKey(new Uint8Array(secretKey));
const signer = createSignerFromKeypair(umi, keypair);
const to = address("9Mp6fczQM7PSRLWGmZ6P2Tk1NZWzuCeMpoNcXrhvC2BY");
umi.use(signerIdentity(signer));

(async () => {

    // generate client and signer using the dev account keypair
    const client = await createClient()
        .use(signerFromFile("dev-account.json"))
        .use(solanaDevnetRpc())
        .use(tokenProgram());

    // generate signer for the new mint
    const mint = await generateKeyPairSigner();

    try {

        // Step 1: create the mint
        await client.token.instructions.createMint({
            newMint: mint,
            decimals: 9,
            mintAuthority: client.identity.address
        }).sendTransaction();

        console.log("Mint created successfully with address:", mint.address);

        // Step 2: create metadata args for the mint
        const mintAddress = publicKey(mint.address.toString());

        const accounts: CreateMetadataAccountV3InstructionAccounts = {
            mint: mintAddress,
            mintAuthority: signer
        }

        const data: DataV2Args = {
            name: "Super Programmable Leonard",
            symbol: "SPL",
            uri: "https://arweave.net/12345",
            sellerFeeBasisPoints: 0,
            creators: null,
            collection: null,
            uses: null
        }

        const args: CreateMetadataAccountV3InstructionArgs = {
            data,
            isMutable: true,
            collectionDetails: null
        }

        // Step 3: create the metadata account
        const tx = createMetadataAccountV3(umi, {
            ...accounts,
            ...args
        })
        const metadata_result = await tx.sendAndConfirm(umi);
        console.log("Metadata account created successfully with signature:", bs58.encode(Buffer.from(metadata_result.signature)));


        // Step 4: create an associated token account to mint tokens to 
        const result = await client.token.instructions.mintToATA({
            mint: mint.address,
            owner: client.identity.address,
            mintAuthority: client.identity,
            amount: 1000n * 10n ** 9n, // 1000 tokens with 9 decimals
            decimals: 9
        }).sendTransaction();

        console.log("Tokens minted successfully with signature:", result.context.signature);


        // Step 5: transfer tokens to another account
        const transferResult = await client.token.instructions.transferToATA({
            mint: mint.address,
            authority: client.identity,
            recipient: to,
            amount: 100n * 10n ** 9n, // transfer 100 tokens with 9 decimals
            decimals: 9
        }).sendTransaction();
        console.log("Tokens transferred successfully with signature:", transferResult.context.signature);

    }
    catch (error) {
        console.error("Error:", error);
    }
})()


