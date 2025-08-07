import { SuiClient, getFullnodeUrl } from '@mysten/sui/client';
import { Secp256k1Keypair } from '@mysten/sui/keypairs/secp256k1';
import { Transaction } from '@mysten/sui/transactions';
import { fromB64 } from '@mysten/sui/utils';
import * as dotenv from 'dotenv';

dotenv.config();

const client = new SuiClient({ url: getFullnodeUrl('testnet') });

const CETUS_PACKAGE = "0x0c7ae833c220aa73a3643a0d508afa4ac5d50d97312ea4584e35f9eb21b9df12";
const CETUS_GLOBAL_CONFIG = "0x9774e359588ead122af1c7e7f64e14ade261cfeecdb5d0eb4a5b3b4c8ab8bd3e";
const CETUS_POOLS_OBJECT = "0x50eb61dd5928cec5ea04711a2e9b72e5237e79e9fbcd2ce3d5469dc8708e0ee2";
const CLOCK_ADDRESS = "0x6";

function getKeypair() {
    const secretKey = fromB64(process.env.PRIVATE_KEY_FULL!);
    return Secp256k1Keypair.fromSecretKey(secretKey.slice(1));
}

async function findSuiMetadata() {
    console.log("🔍 Finding SUI CoinMetadata object...");
    
    // SUI metadata is usually a well-known object, let's try some common addresses
    const possibleSuiMetadata = [
        "0x2::sui::SUI", // This might not work as metadata
        // We might need to find the actual metadata object
    ];
    
    // Alternative: We can check what objects exist for SUI
    try {
        // For now, let's try without SUI metadata and see what happens
        console.log("⚠️  Will attempt without SUI metadata first");
        return null;
    } catch (error) {
        console.log("❌ Could not find SUI metadata");
        return null;
    }
}

async function createPoolWithCorrectSignature() {
    console.log("🏊 CREATING POOL WITH CORRECT SIGNATURE");
    console.log("=".repeat(50));
    
    const keypair = getKeypair();
    const address = keypair.getPublicKey().toSuiAddress();
    
    // Get our tokens
    const suiCoins = await client.getCoins({
        owner: address,
        coinType: "0x2::sui::SUI"
    });
    
    const mockusdtCoins = await client.getCoins({
        owner: address,
        coinType: process.env.MOCKUSDT_TYPE!
    });
    
    if (suiCoins.data.length === 0 || mockusdtCoins.data.length === 0) {
        throw new Error("Need both SUI and MOCKUSDT coins");
    }
    
    console.log(`✅ Found ${suiCoins.data.length} SUI coins and ${mockusdtCoins.data.length} MOCKUSDT coins`);
    
    const txb = new Transaction();
    
    // Prepare coins for pool creation
    const suiCoin = txb.object(suiCoins.data[0].coinObjectId);
    const mockusdtCoin = txb.object(mockusdtCoins.data[0].coinObjectId);
    
    // Split amounts for initial liquidity
    const suiForPool = txb.splitCoins(suiCoin, [100_000_000]); // 0.1 SUI
    const mockusdtForPool = txb.splitCoins(mockusdtCoin, [100_000_000]); // 100 MOCKUSDT
    
    console.log("Creating pool with correct parameter types...");
    
    try {
        // Now use the CORRECT signature:
        // 0: &GlobalConfig
        // 1: &mut Pools  
        // 2: u32 (tick_spacing)
        // 3: u128 (sqrt_price)
        // 4: String (url)
        // 5: u32 (tick_lower) - NOTE: u32, not i32!
        // 6: u32 (tick_upper) - NOTE: u32, not i32!
        // 7: Coin<TypeA> (mockusdt)
        // 8: Coin<TypeB> (sui)
        // 9: &CoinMetadata<TypeA> (mockusdt metadata)
        // 10: &CoinMetadata<TypeB> (sui metadata) - THIS WAS THE PROBLEM!
        // 11: bool (fix_amount_a)
        // 12: &Clock
        
        const poolResult = txb.moveCall({
            target: `${CETUS_PACKAGE}::pool_creator::create_pool_v2`,
            typeArguments: [process.env.MOCKUSDT_TYPE!, "0x2::sui::SUI"],
            arguments: [
                txb.object(CETUS_GLOBAL_CONFIG),                    // 0: &GlobalConfig
                txb.object(CETUS_POOLS_OBJECT),                     // 1: &mut Pools
                txb.pure.u32(200),                                  // 2: u32 tick_spacing
                txb.pure.u128("79228162514264337593543950336"),     // 3: u128 sqrt_price
                txb.pure.string("MOCKUSDT/SUI Pool"),               // 4: String url
                txb.pure.u32(4294523660),                           // 5: u32 tick_lower (unsigned!)
                txb.pure.u32(443636),                               // 6: u32 tick_upper
                mockusdtForPool,                                    // 7: Coin<MOCKUSDT>
                suiForPool,                                         // 8: Coin<SUI>
                txb.object(process.env.MOCKUSDT_METADATA!),         // 9: &CoinMetadata<MOCKUSDT>
                txb.object(process.env.MOCKUSDT_METADATA!),         // 10: Try MOCKUSDT metadata as placeholder
                txb.pure.bool(true),                                // 11: bool fix_amount_a
                txb.object(CLOCK_ADDRESS),                          // 12: &Clock
            ],
        });
        
        console.log(`✅ Function call prepared! Attempting execution...`);
        
        // Handle the returned tuple: (Position, Coin<A>, Coin<B>)
        txb.transferObjects([poolResult], address);
        
        const result = await client.signAndExecuteTransaction({
            transaction: txb,
            signer: keypair,
            options: {
                showObjectChanges: true,
                showEffects: true,
            },
        });
        
        console.log("🎉 POOL CREATED SUCCESSFULLY!");
        console.log("Transaction Digest:", result.digest);
        console.log("Gas Used:", result.effects?.gasUsed);
        
        if (result.objectChanges) {
            console.log("\n📦 Created Objects:");
            result.objectChanges.forEach((change) => {
                if (change.type === 'created') {
                    console.log(`   ${change.objectType}`);
                    console.log(`   ID: ${change.objectId}`);
                }
            });
        }
        
        return result;
        
    } catch (error) {
        console.error("❌ Pool creation failed:", error);
        
        // If that fails, let's try the simpler factory::create_pool
        console.log("\n🔄 Trying simpler factory::create_pool...");
        
        try {
            const txb2 = new Transaction();
            
            const poolResult2 = txb2.moveCall({
                target: `${CETUS_PACKAGE}::factory::create_pool`,
                typeArguments: [process.env.MOCKUSDT_TYPE!, "0x2::sui::SUI"],
                arguments: [
                    txb2.object(CETUS_POOLS_OBJECT),        // 0: &mut Pools
                    txb2.object(CETUS_GLOBAL_CONFIG),       // 1: &GlobalConfig
                    txb2.pure.u32(200),                     // 2: u32 tick_spacing
                    txb2.pure.u128("79228162514264337593543950336"), // 3: u128 sqrt_price
                    txb2.pure.string("MOCKUSDT/SUI Pool"),  // 4: String url
                    txb2.object(CLOCK_ADDRESS),             // 5: &Clock
                ],
            });
            
            const result2 = await client.signAndExecuteTransaction({
                transaction: txb2,
                signer: keypair,
                options: {
                    showObjectChanges: true,
                    showEffects: true,
                },
            });
            
            console.log("🎉 POOL CREATED WITH FACTORY METHOD!");
            console.log("Transaction Digest:", result2.digest);
            return result2;
            
        } catch (error2) {
            console.error("❌ Factory method also failed:", error2);
            throw error2;
        }
    }
}

async function main() {
    try {
        await findSuiMetadata();
        await createPoolWithCorrectSignature();
        
        console.log("\n🎉 SUCCESS! Pool created and ready for swaps!");
        
    } catch (error) {
        console.error("💥 Error:", error);
    }
}

if (require.main === module) {
    main();
}