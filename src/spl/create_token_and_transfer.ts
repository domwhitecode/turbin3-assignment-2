import { address, createClient, createKeyPairSignerFromBytes, generateKeyPairSigner } from '@solana/kit';
import { solanaDevnetRpc } from '@solana/kit-plugin-rpc';
import { signer } from '@solana/kit-plugin-signer';
import { tokenProgram } from '@solana-program/token';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { createMetadataAccountV3, CreateMetadataAccountV3InstructionAccounts, CreateMetadataAccountV3InstructionArgs, DataV2Args, mplTokenMetadata } from '@metaplex-foundation/mpl-token-metadata';
import { publicKey, createSignerFromKeypair, signerIdentity } from '@metaplex-foundation/umi';
import { readFileSync } from 'fs';
import bs58 from 'bs58';

const DECIMALS = 9;
const ONE_TOKEN = 10n ** BigInt(DECIMALS);

const TOKEN = {
    name: "Super Programmable Leonard",
    symbol: "SPL",
    uri: "https://arweave.net/12345",
};
const RECIPIENT = address("9Mp6fczQM7PSRLWGmZ6P2Tk1NZWzuCeMpoNcXrhvC2BY");
const MINT_AMOUNT = 1000n;
const TRANSFER_AMOUNT = 100n;

function createUmiWithSigner(secretKey: Uint8Array) {
    const umi = createUmi("https://api.devnet.solana.com", { commitment: "confirmed" }).use(mplTokenMetadata());
    const keypair = umi.eddsa.createKeypairFromSecretKey(secretKey);
    umi.use(signerIdentity(createSignerFromKeypair(umi, keypair)));
    return umi;
}

async function main() {

    // load the dev account secret key once; reused for both kit and umi signers
    const secretKey = new Uint8Array(JSON.parse(readFileSync("dev-account.json", "utf-8")));
    const kitSigner = await createKeyPairSignerFromBytes(secretKey);

    // generate client and signer using the dev account keypair
    const client = await createClient()
        .use(signer(kitSigner))
        .use(solanaDevnetRpc())
        .use(tokenProgram());

    // generate signer for the new mint
    const mint = await generateKeyPairSigner();

    // Step 1: create the mint
    await client.token.instructions.createMint({
        newMint: mint,
        decimals: DECIMALS,
        mintAuthority: client.identity.address
    }).sendTransaction();

    console.log("Mint created successfully with address:", mint.address);

    // Step 2: create metadata args for the mint
    const umi = createUmiWithSigner(secretKey);
    const mintAddress = publicKey(mint.address.toString());

    // create metadata account args
    const accounts: CreateMetadataAccountV3InstructionAccounts = {
        mint: mintAddress,
        mintAuthority: umi.identity
    }

    const data: DataV2Args = {
        name: TOKEN.name,
        symbol: TOKEN.symbol,
        uri: TOKEN.uri,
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
    const metadataResult = await tx.sendAndConfirm(umi);
    console.log("Metadata account created successfully with signature:", bs58.encode(metadataResult.signature));


    // Step 4: create an associated token account to mint tokens to
    const result = await client.token.instructions.mintToATA({
        mint: mint.address,
        owner: client.identity.address,
        mintAuthority: client.identity,
        amount: MINT_AMOUNT * ONE_TOKEN,
        decimals: DECIMALS
    }).sendTransaction();

    console.log("Tokens minted successfully with signature:", result.context.signature);


    // Step 5: transfer tokens to another account
    const transferResult = await client.token.instructions.transferToATA({
        mint: mint.address,
        authority: client.identity,
        recipient: RECIPIENT,
        amount: TRANSFER_AMOUNT * ONE_TOKEN,
        decimals: DECIMALS
    }).sendTransaction();
    console.log("Tokens transferred successfully with signature:", transferResult.context.signature);
}

main().catch((error) => {
    console.error("Error:", error);
    process.exit(1);
});


