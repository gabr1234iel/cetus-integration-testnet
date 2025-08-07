import { SuiClient, getFullnodeUrl } from '@mysten/sui/client';
import { Secp256k1Keypair } from '@mysten/sui/keypairs/secp256k1';
import { Transaction } from '@mysten/sui/transactions';
import { fromB64 } from '@mysten/sui/utils';
import * as dotenv from 'dotenv';

dotenv.config();

const client = new SuiClient({ url: getFullnodeUrl('testnet') });
const PACKAGE_ID = process.env.PACKAGE_ID!;

function getKeypair() {
    const secretKey = fromB64(process.env.PRIVATE_KEY_FULL!);
    return Secp256k1Keypair.fromSecretKey(secretKey.slice(1));
}

async function mintMockTokens() {
    console.log("🪙 MINTING YOUR OWN TEST TOKENS!");
    console.log("=".repeat(50));
    
    const keypair = getKeypair();
    const address = keypair.getPublicKey().toSuiAddress();
    
    console.log("Package ID:", PACKAGE_ID);
    console.log("Your Address:", address);
    
    const txb = new Transaction();
    
    // Mint 1000 MOCKUSDT (6 decimals = 1000 * 10^6)
    const mockusdtAmount = 1000000000; // 1000 MOCKUSDT
    
    txb.moveCall({
        target: `${PACKAGE_ID}::pool_manager::mint_mockusdt_tokens`,
        arguments: [
            txb.object(process.env.MOCKUSDT_TREASURY!),
            txb.pure.u64(mockusdtAmount),
            txb.pure.address(address),
        ],
    });
    
    // Mint 1 MOCKWETH (18 decimals = 1 * 10^18)
    const mockwethAmount = 1000000000000000000n; // 1 MOCKWETH as BigInt
    
    txb.moveCall({
        target: `${PACKAGE_ID}::pool_manager::mint_mockweth_tokens`,
        arguments: [
            txb.object(process.env.MOCKWETH_TREASURY!),
            txb.pure.u64(mockwethAmount),
            txb.pure.address(address),
        ],
    });
    
    try {
        const result = await client.signAndExecuteTransaction({
            transaction: txb,
            signer: keypair,
            options: {
                showObjectChanges: true,
                showEffects: true,
            },
        });
        
        console.log("✅ Tokens minted successfully!");
        console.log("Transaction Digest:", result.digest);
        console.log("Gas used:", result.effects?.gasUsed);
        
        // Show created objects
        if (result.objectChanges) {
            console.log("\n💰 New Token Objects:");
            result.objectChanges.forEach((change) => {
                if (change.type === 'created') {
                    console.log(`  ${change.objectType}`);
                    console.log(`  ID: ${change.objectId}`);
                }
            });
        }
        
        return result;
    } catch (error) {
        console.error("❌ Minting failed:", error);
        throw error;
    }
}

async function checkTokenBalances() {
    console.log("\n💰 Checking Your Token Balances...");
    
    const address = getKeypair().getPublicKey().toSuiAddress();
    
    try {
        // Check MOCKUSDT balance
        const mockusdtBalance = await client.getBalance({
            owner: address,
            coinType: process.env.MOCKUSDT_TYPE!
        });
        
        const mockusdtAmount = Number(mockusdtBalance.totalBalance) / 1_000_000; // 6 decimals
        console.log(`MOCKUSDT Balance: ${mockusdtAmount} MOCKUSDT`);
        
        // Check MOCKWETH balance
        const mockwethBalance = await client.getBalance({
            owner: address,
            coinType: process.env.MOCKWETH_TYPE!
        });
        
        const mockwethAmount = Number(mockwethBalance.totalBalance) / 1_000_000_000_000_000_000; // 18 decimals
        console.log(`MOCKWETH Balance: ${mockwethAmount} MOCKWETH`);
        
        // Check SUI balance
        const suiBalance = await client.getBalance({
            owner: address,
            coinType: "0x2::sui::SUI"
        });
        
        const suiAmount = Number(suiBalance.totalBalance) / 1_000_000_000; // 9 decimals
        console.log(`SUI Balance: ${suiAmount} SUI`);
        
    } catch (error) {
        console.log("Error checking balances:", error);
    }
}

async function main() {
    try {
        await mintMockTokens();
        await checkTokenBalances();
        
        console.log("\n🎉 SUCCESS! You now have your own tokens!");
        console.log("\n🚀 Next Steps:");
        console.log("  1. ✅ Mint tokens (completed)");
        console.log("  2. 🔄 Create liquidity pools");
        console.log("  3. 🔀 Test swaps with your tokens");
        
    } catch (error) {
        console.error("💥 Error:", error);
    }
}

if (require.main === module) {
    main();
}