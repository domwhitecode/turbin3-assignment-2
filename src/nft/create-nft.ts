import wallet from '../../dev-account.json';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { addPlugin, create, mplCore, ruleSet } from '@metaplex-foundation/mpl-core';
import { createGenericFile, createSignerFromKeypair, generateSigner, publicKey, signerIdentity } from '@metaplex-foundation/umi';
import { irysUploader } from '@metaplex-foundation/umi-uploader-irys';
import { readFile } from 'fs/promises';
import { base58 } from '@metaplex-foundation/umi/serializers';

const NFT = {
    name: "George the Horse",
    symbol: "GEORGE",
    description: "A majestic horse NFT",
    attributes: [{ trait_type: "Speed", value: "Fast" }],
};
const IMAGE_PATH = "./horse.jpg";
const IMAGE_FILENAME = "horse.jpg";
const IMAGE_CONTENT_TYPE = "image/jpeg";
const ROYALTY_RECIPIENT = publicKey("9Mp6fczQM7PSRLWGmZ6P2Tk1NZWzuCeMpoNcXrhvC2BY");
const ROYALTY_BASIS_POINTS = 500;

function createUmiWithSigner(wallet: number[]) {
    const umi = createUmi('https://api.devnet.solana.com', { commitment: 'confirmed' })
        .use(mplCore())
        .use(irysUploader({ address: 'https://devnet.irys.xyz' }));
    const keypair = umi.eddsa.createKeypairFromSecretKey(new Uint8Array(wallet));
    umi.use(signerIdentity(createSignerFromKeypair(umi, keypair)));
    return umi;
}

async function main() {
    const umi = createUmiWithSigner(wallet);

    // Step 1: Upload the image to Arweave using the Irys uploader
    const image = await readFile(IMAGE_PATH);

    const file = createGenericFile(image, IMAGE_FILENAME, {
        contentType: IMAGE_CONTENT_TYPE,
    });

    const [myUri] = await umi.uploader.upload([file]);
    console.log("Your image URI is:", myUri);

    // Step 2: Create the metadata for the NFT
    const metadata = {
        name: NFT.name,
        symbol: NFT.symbol,
        description: NFT.description,
        image: myUri,
        attributes: NFT.attributes,
        properties: {
            files: [{
                uri: myUri,
                type: IMAGE_CONTENT_TYPE
            }]
        }
    }

    const metadataUri = await umi.uploader.uploadJson(metadata);
    console.log("Your metadata URI is:", metadataUri);

    // Step 3: Mint the NFT using the metadata
    const asset = generateSigner(umi);
    const tx = await create(umi, {
        asset,
        name: metadata.name,
        uri: metadataUri,
    }).sendAndConfirm(umi);

    const signature = base58.deserialize(tx.signature)[0];
    console.log("Your NFT tx signature is:", signature);
    console.log("Your NFT mint address is:", asset.publicKey.toString());

    // Additional steps: Add royalties plugin to the nft
    const pluginResult = await addPlugin(umi, {
        asset: asset.publicKey,
        plugin: {
            type: "Royalties",
            basisPoints: ROYALTY_BASIS_POINTS,
            creators: [{
                address: ROYALTY_RECIPIENT,
                percentage: 100
            }],
            ruleSet: ruleSet("None"),
        }
    }).sendAndConfirm(umi);

    console.log("Royalties plugin added successfully with signature:", base58.deserialize(pluginResult.signature)[0]);
}

main().catch((error) => {
    console.error("Error creating NFT:", error);
    process.exit(1);
});

