import { SuiClient, getFullnodeUrl } from '@mysten/sui/client';

const client = new SuiClient({ url: getFullnodeUrl('testnet') });

async function checkCetusPoolsObject() {
    const CETUS_POOLS = "0x50eb61dd5928cec5ea04711a2e9b72e5237e79e9fbcd2ce3d5469dc8708e0ee2";
    
    try {
        const poolsObj = await client.getObject({
            id: CETUS_POOLS,
            options: { showContent: true }
        });
        
        console.log("✅ Cetus Pools object accessible");
        console.log("Type:", poolsObj.data?.type);
        return true;
    } catch (error) {
        console.log("❌ Cetus Pools object not accessible:", error);
        return false;
    }
}

checkCetusPoolsObject();