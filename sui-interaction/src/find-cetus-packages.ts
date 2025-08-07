import { SuiClient, getFullnodeUrl } from '@mysten/sui/client';

const client = new SuiClient({ url: getFullnodeUrl('testnet') });

// Known Cetus addresses from documentation
const CETUS_ADDRESSES = [
    "0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb", // Main package
    "0x996c4d9480708fb8b92aa7acf819fb0497b5ec8e65ba06601cae2fb6db3312c3", // Integration
    "0x95b8d278b876cae22206131fb9724f701c9444515813042f54f0a426c9a3bc2f", // Config
    "0x9774e359588ead122af1c7e7f64e14ade261cfeecdb5d0eb4a5b3b4c8ab8bd3e", // Global Config Object
    "0x50eb61dd5928cec5ea04711a2e9b72e5237e79e9fbcd2ce3d5469dc8708e0ee2", // Pools Object
];

async function findWorkingPackages() {
    console.log("🔍 FINDING WORKING CETUS PACKAGES");
    console.log("=".repeat(50));
    
    for (const address of CETUS_ADDRESSES) {
        console.log(`\nChecking: ${address}`);
        
        try {
            // Try as package
            const packageObj = await client.getObject({
                id: address,
                options: { showContent: true, showType: true }
            });
            
            console.log(`✅ Object exists!`);
            console.log(`   Type: ${packageObj.data?.type}`);
            console.log(`   Content Type: ${packageObj.data?.content?.dataType}`);
            
            if (packageObj.data?.content?.dataType === 'package') {
                console.log(`🎯 This is a PACKAGE! Checking modules...`);
                
                try {
                    const modules = await client.getNormalizedMoveModulesByPackage({
                        package: address
                    });
                    
                    console.log(`   📦 Modules: ${Object.keys(modules).join(', ')}`);
                    
                    // Look for pool creation functions
                    Object.entries(modules).forEach(([moduleName, module]) => {
                        const funcs = Object.keys(module.exposedFunctions || {});
                        const poolFuncs = funcs.filter(f => 
                            f.includes('create_pool') || 
                            f.includes('pool_creator') ||
                            f.includes('add_liquidity')
                        );
                        
                        if (poolFuncs.length > 0) {
                            console.log(`   🎯 ${moduleName} has pool functions: ${poolFuncs.join(', ')}`);
                        }
                    });
                    
                } catch (moduleError) {
                    console.log(`   ❌ Cannot read modules: ${moduleError}`);
                }
            }
            
        } catch (error) {
            console.log(`❌ Not accessible: ${error}`);
        }
    }
}

async function searchForPackagesWithPoolFunctions() {
    console.log("\n🔍 SEARCHING FOR PACKAGES WITH 'pool' IN NAME");
    console.log("=".repeat(50));
    
    // This is a more advanced approach - search by function patterns
    const searchTerms = ['pool_creator', 'create_pool', 'factory'];
    
    console.log("Since direct search isn't available, let's try known patterns...");
    
    // Try different package naming patterns
    const possiblePackages = [
        "0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool_creator",
        "0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::factory", 
        "0x996c4d9480708fb8b92aa7acf819fb0497b5ec8e65ba06601cae2fb6db3312c3::pool_creator",
    ];
    
    for (const packageFunc of possiblePackages) {
        console.log(`Testing function access: ${packageFunc}`);
        // We'll test this in the actual pool creation
    }
}

findWorkingPackages().then(() => {
    searchForPackagesWithPoolFunctions();
});