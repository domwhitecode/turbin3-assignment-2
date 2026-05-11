import wallet from '../../dev-account.json';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { addPlugin, create, mplCore, ruleSet } from '@metaplex-foundation/mpl-core';
import { createGenericFile, createSignerFromKeypair, generateSigner, publicKey, signerIdentity } from '@metaplex-foundation/umi';
import { irysUploader } from '@metaplex-foundation/umi-uploader-irys';
import { readFile } from 'fs/promises';
import { base58 } from '@metaplex-foundation/umi/serializers';

// Initialize UMI
const umi = createUmi('https://api.devnet.solana.com', { commitment: 'confirmed' })
  .use(mplCore())


const keypair = umi.eddsa.createKeypairFromSecretKey(new Uint8Array(wallet));
const signer = createSignerFromKeypair(umi, keypair);
const royaltyRecipient = publicKey("9Mp6fczQM7PSRLWGmZ6P2Tk1NZWzuCeMpoNcXrhvC2BY");
umi.use(signerIdentity(signer))
umi.use(
    irysUploader({
        address: 'https://devnet.irys.xyz',
    })
);

(async () => {
    
    try {
        // Step 1: Upload the image to Arweave using the Irys uploader
        const image = await readFile("./horse.jpg");

        const file = createGenericFile(image, "horse.jpg", {
            contentType: "image/jpeg",
        });

        const [myUri] = await umi.uploader.upload([file]);
        console.log("Your image URI is:", myUri);

        // Step 2: Create the metadata for the NFT
        const metadata = {
            name: "George the Horse",
            symbol: "GEORGE",
            description: "A majestic horse NFT",
            image: myUri,
            attributes: [{
                trait_type: "Speed",
                value: "Fast"
            }],
            properties: {
                files: [{
                    uri: myUri,
                    type: "image/jpeg"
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
        const plugin_result = await addPlugin(umi, {
            asset: asset.publicKey,
            plugin: {
                type: "Royalties",
                basisPoints: 500,
                creators: [{
                    address: royaltyRecipient,
                    percentage: 100
                }],
                ruleSet: ruleSet("None"),
            }
        }).sendAndConfirm(umi);

        console.log("Royalties plugin added successfully with signature:", base58.deserialize(plugin_result.signature)[0]);

    }
    catch (error) {
        console.error("Error creating NFT:", error);
    }
})()

