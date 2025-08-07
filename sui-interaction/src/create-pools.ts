import { SuiClient, getFullnodeUrl } from '@mysten/sui/client';
import { Secp256k1Keypair } from '@mysten/sui/keypairs/secp256k1';
import { Transaction } from '@mysten/sui/transactions';
import { fromB64 } from '@mysten/sui/utils';
import * as dotenv from 'dotenv';

dotenv.config();

const client = new SuiClient({ url: getFullnodeUrl('testnet') });

// Cetus addresses
const CETUS_GLOBAL_CONFIG = "0x9774e359588ead122af1c7e7f64e14ade261cfeecdb5d0eb4a5b3b4c8ab8bd3e";
const CETUS_POOLS = "0x50eb61dd5928cec5ea04711a2e9b72e5237e79e9fbcd2ce3d5469dc8708e0ee2"; // testnet
const CLOCK_ADDRESS = "0x6";

function getKeypair() {
    const secretKey = fromB64(process.env.PRIVATE_KEY_FULL!);
    return Secp256k1Keypair.fromSecretKey(secretKey.slice(1));
}

async function createMockUsdtSuiPool() {
    console.log("🏊 Creating MOCKUSDT/SUI Pool...");
    
    const keypair = getKeypair();
    const address = keypair.getPublicKey().toSuiAddress();
    
    // Get SUI coins for liquidity
    const suiCoins = await client.getCoins({
        owner: address,
        coinType: "0x2::sui::SUI"
    });
    
    if (suiCoins.data.length === 0) {
        throw new Error("No SUI coins found");
    }
    
    // Get MOCKUSDT coins for liquidity
    const mockusdtCoins = await client.getCoins({
        owner: address,
        coinType: process.env.MOCKUSDT_TYPE!
    });
    
    if (mockusdtCoins.data.length === 0) {
        throw new Error("No MOCKUSDT coins found");
    }
    
    const txb = new Transaction();
    
    // Merge SUI coins if multiple
    const primarySuiCoin = txb.object(suiCoins.data[0].coinObjectId);
    if (suiCoins.data.length > 1) {
        const otherSuiCoins = suiCoins.data.slice(1).map(coin => txb.object(coin.coinObjectId));
        txb.mergeCoins(primarySuiCoin, otherSuiCoins);
    }
    
    // Split SUI for liquidity (0.5 SUI = 500,000,000 MIST)
    const suiForLiquidity = txb.splitCoins(primarySuiCoin, [500_000_000]);
    
    // Use MOCKUSDT coin (should be 1000 MOCKUSDT)
    const mockusdtCoin = txb.object(mockusdtCoins.data[0].coinObjectId);
    // Split 500 MOCKUSDT for liquidity (500 * 10^6)
    const mockusdtForLiquidity = txb.splitCoins(mockusdtCoin, [500_000_000]);
    
    // Calculate initial price (1 MOCKUSDT = 0.001 SUI)
    // This is a simplified price - in production you'd use proper price calculation
    const initializePrice = "79228162514264337593543950336"; // Square root price format
    
    try {
        // Create pool using Cetus pool creator
        const poolResult = txb.moveCall({
            target: `${CETUS_POOLS}::pool_creator::create_pool_v2`,
            typeArguments: [process.env.MOCKUSDT_TYPE!, "0x2::sui::SUI"],
            arguments: [
                txb.object(CETUS_GLOBAL_CONFIG),
                txb.object(CETUS_POOLS),
                txb.pure.u32(200), // tick_spacing (1% fee)
                txb.pure.u128(initializePrice),
                txb.pure.string("MOCKUSDT/SUI Pool"),
                txb.pure.u32(4294523660), // tick_lower_idx
                txb.pure.u32(443636), // tick_upper_idx
                mockusdtForLiquidity,
                suiForLiquidity,
                txb.object(process.env.MOCKUSDT_METADATA!),
                txb.object("0x9"), // SUI metadata (well-known object)
                txb.pure.bool(true), // fix_amount_a
                txb.object(CLOCK_ADDRESS),
            ],
        });
        
        // Transfer everything back to sender
        txb.transferObjects([poolResult], address);
        
        const result = await client.signAndExecuteTransaction({
            transaction: txb,
            signer: keypair,
            options: {
                showObjectChanges: true,
                showEffects: true,
            },
        });
        
        console.log("✅ Pool created successfully!");
        console.log("Transaction Digest:", result.digest);
        
        return result;
        
    } catch (error) {
        console.error("❌ Pool creation failed:", error);
        throw error;
    }
}

async function main() {
    console.log("🏊 CREATING LIQUIDITY POOLS");
    console.log("=".repeat(50));
    
    try {
        await createMockUsdtSuiPool();
        
        console.log("\n🎉 Pool creation completed!");
        console.log("🔄 Next: Add more liquidity or test swaps");
        
    } catch (error) {
        console.error("💥 Error:", error);
    }
}

if (require.main === module) {
    main();
}