import { SuiClient, getFullnodeUrl } from '@mysten/sui/client';

const client = new SuiClient({ url: getFullnodeUrl('testnet') });
const CETUS_PACKAGE = "0x0c7ae833c220aa73a3643a0d508afa4ac5d50d97312ea4584e35f9eb21b9df12";

async function inspectPoolCreatorFunction() {
    console.log("🔍 INSPECTING pool_creator::create_pool_v2 FUNCTION");
    console.log("=".repeat(60));
    
    try {
        const modules = await client.getNormalizedMoveModulesByPackage({
            package: CETUS_PACKAGE
        });
        
        const poolCreator = modules.pool_creator;
        if (poolCreator && poolCreator.exposedFunctions.create_pool_v2) {
            const func = poolCreator.exposedFunctions.create_pool_v2;
            
            console.log("📋 Function Signature:");
            console.log("Parameters:");
            func.parameters.forEach((param, index) => {
                console.log(`  ${index}: ${JSON.stringify(param, null, 2)}`);
            });
            
            console.log("\nReturn Type:");
            console.log(JSON.stringify(func.return, null, 2)); // Fixed: 'return' not 'return_'
            
            console.log("\nType Parameters:");
            console.log(JSON.stringify(func.typeParameters, null, 2));
        }
        
        // Also check factory::create_pool for comparison
        console.log("\n" + "=".repeat(60));
        console.log("🔍 INSPECTING factory::create_pool FUNCTION");
        
        const factory = modules.factory;
        if (factory && factory.exposedFunctions.create_pool) {
            const func = factory.exposedFunctions.create_pool;
            
            console.log("📋 Function Signature:");
            console.log("Parameters:");
            func.parameters.forEach((param, index) => {
                console.log(`  ${index}: ${JSON.stringify(param, null, 2)}`);
            });
            
            console.log("\nReturn Type:");
            console.log(JSON.stringify(func.return, null, 2));
        }
        
        // Also check what create_pool_v2_ is (with underscore)
        console.log("\n" + "=".repeat(60));
        console.log("🔍 CHECKING OTHER POOL CREATION FUNCTIONS");
        
        const factoryFunctions = Object.keys(factory?.exposedFunctions || {});
        const poolCreatorFunctions = Object.keys(poolCreator?.exposedFunctions || {});
        
        console.log("Factory functions with 'pool':");
        factoryFunctions.filter(f => f.includes('pool')).forEach(f => {
            console.log(`  - ${f}`);
        });
        
        console.log("Pool creator functions with 'create':");
        poolCreatorFunctions.filter(f => f.includes('create')).forEach(f => {
            console.log(`  - ${f}`);
        });
        
    } catch (error) {
        console.log(`❌ Error: ${error}`);
    }
}

inspectPoolCreatorFunction();