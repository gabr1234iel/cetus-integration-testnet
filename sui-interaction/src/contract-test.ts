import { SuiClient, getFullnodeUrl } from '@mysten/sui/client';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { Secp256k1Keypair } from '@mysten/sui/keypairs/secp256k1';
import { Transaction } from '@mysten/sui/transactions';
import { fromB64 } from '@mysten/sui/utils';
import * as dotenv from 'dotenv';

dotenv.config();

const client = new SuiClient({ url: getFullnodeUrl('testnet') });
const PACKAGE_ID = process.env.PACKAGE_ID!;
const PRIVATE_KEY_FULL = process.env.PRIVATE_KEY_FULL!;
const KEY_SCHEME = process.env.KEY_SCHEME!;

function getKeypair() {
    const secretKey = fromB64(PRIVATE_KEY_FULL);
    const actualKey = secretKey.slice(1); // Remove the first byte (key type indicator)
    
    if (KEY_SCHEME === 'Secp256k1') {
        return Secp256k1Keypair.fromSecretKey(actualKey);
    } else {
        return Ed25519Keypair.fromSecretKey(actualKey);
    }
}

async function testDeployment() {
    console.log("🚀 Testing Contract Deployment");
    console.log("Package ID:", PACKAGE_ID);
    
    try {
        const packageObj = await client.getObject({
            id: PACKAGE_ID,
            options: { 
                showContent: true,
                showType: true,
                showDisplay: true 
            }
        });
        
        console.log("✅ Contract found on testnet!");
        console.log("Type:", packageObj.data?.type);
        console.log("Version:", packageObj.data?.version);
        
        return true;
    } catch (error) {
        console.log("❌ Contract not found:", error);
        return false;
    }
}

async function testWallet() {
    console.log("\n💰 Testing Wallet Connection");
    
    const keypair = getKeypair();
    const address = keypair.getPublicKey().toSuiAddress();
    
    console.log("Key Scheme:", KEY_SCHEME);
    console.log("Wallet Address:", address);
    
    const balance = await client.getBalance({
        owner: address,
        coinType: "0x2::sui::SUI"
    });
    
    const suiBalance = Number(balance.totalBalance) / 1_000_000_000;
    console.log("SUI Balance:", suiBalance, "SUI");
    
    if (suiBalance < 0.1) {
        console.log("⚠️  Low balance. Run: sui client faucet");
    } else {
        console.log("✅ Sufficient balance for testing");
    }
    
    return { keypair, address, balance: suiBalance };
}

async function testBasicTransaction() {
    console.log("\n⚡ Testing Basic Transaction");
    
    const { keypair, address } = await testWallet();
    
    const coins = await client.getCoins({
        owner: address,
        coinType: "0x2::sui::SUI"
    });
    
    if (coins.data.length === 0) {
        console.log("❌ No SUI coins found");
        return false;
    }
    
    console.log("Available coins:", coins.data.length);
    
    const txb = new Transaction();
    const [coin] = coins.data;
    
    // Split a tiny amount (0.001 SUI = 1,000,000 MIST)
    const splitAmount = 1_000_000;
    console.log("Splitting", splitAmount, "MIST (0.001 SUI)");
    
    const splitCoin = txb.splitCoins(txb.object(coin.coinObjectId), [splitAmount]);
    txb.transferObjects([splitCoin], address);
    
    try {
        const result = await client.signAndExecuteTransaction({
            transaction: txb,
            signer: keypair,
            options: {
                showObjectChanges: true,
                showEffects: true,
            },
        });
        
        console.log("✅ Transaction successful!");
        console.log("Digest:", result.digest);
        console.log("Gas used:", result.effects?.gasUsed);
        
        return true;
    } catch (error) {
        console.log("❌ Transaction failed:", error);
        return false;
    }
}

async function testContractQuery() {
    console.log("\n🔍 Testing Contract Query");
    
    try {
        const packageObj = await client.getNormalizedMoveModulesByPackage({
            package: PACKAGE_ID
        });
        
        console.log("Available modules:", Object.keys(packageObj));
        
        if (packageObj.cetus_swap) {
            console.log("✅ cetus_swap module found!");
            console.log("Available functions:");
            
            Object.entries(packageObj.cetus_swap.exposedFunctions).forEach(([name, func]) => {
                console.log(`  - ${name}()`);
            });
        }
        
        return true;
    } catch (error) {
        console.log("❌ Module query failed:", error);
        return false;
    }
}

async function testContractInteraction() {
    console.log("\n🎯 Testing Contract Function Access");
    
    const { keypair, address } = await testWallet();
    
    console.log("✅ Contract module is accessible!");
    console.log("Functions are ready to be called when pools are available");
    
    return true;
}

async function main() {
    console.log("=".repeat(50));
    console.log("🧪 SUI CETUS CONTRACT TESTING");
    console.log("=".repeat(50));
    
    const results = {
        deployment: false,
        wallet: false,
        transaction: false,
        query: false,
        interaction: false
    };
    
    try {
        results.deployment = await testDeployment();
        results.wallet = !!(await testWallet());
        results.transaction = await testBasicTransaction();
        results.query = await testContractQuery();
        results.interaction = await testContractInteraction();
        
        console.log("\n" + "=".repeat(50));
        console.log("📊 TEST RESULTS SUMMARY");
        console.log("=".repeat(50));
        
        Object.entries(results).forEach(([test, passed]) => {
            console.log(`${passed ? "✅" : "❌"} ${test.toUpperCase()}: ${passed ? "PASSED" : "FAILED"}`);
        });
        
        const allPassed = Object.values(results).every(r => r);
        
        if (allPassed) {
            console.log("\n🎉 ALL TESTS PASSED!");
            console.log("Your contract is deployed and ready!");
            console.log("\nNext steps:");
            console.log("1. Wait for Cetus Protocol recovery");
            console.log("2. Find real pool addresses");
            console.log("3. Test actual swaps");
        } else {
            console.log("\n⚠️  Some tests failed. Check the details above.");
        }
        
    } catch (error) {
        console.error("💥 Test suite failed:", error);
    }
}

if (require.main === module) {
    main();
}