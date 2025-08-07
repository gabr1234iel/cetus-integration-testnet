module cetus_swap_test::mockusdt {
    use sui::coin::{Self, TreasuryCap};
    use sui::transfer;
    use sui::tx_context::{Self, TxContext};
    use std::option;

    /// The MOCKUSDT coin type
    public struct MOCKUSDT has drop {}

    /// Initialize the MOCKUSDT coin
    fun init(witness: MOCKUSDT, ctx: &mut TxContext) {
        let (treasury_cap, metadata) = coin::create_currency<MOCKUSDT>(
            witness,
            6, // decimals (USDT typically has 6)
            b"MOCKUSDT", // symbol
            b"Mock USDT", // name
            b"Mock USDT token for testing Cetus swaps", // description
            option::none(), // icon URL
            ctx
        );

        // Transfer the treasury cap to the deployer
        transfer::public_transfer(treasury_cap, tx_context::sender(ctx));
        
        // Share the metadata so everyone can access it
        transfer::public_share_object(metadata);
    }

    /// Mint new MOCKUSDT tokens (only treasury cap holder can do this)
    public fun mint(
        treasury_cap: &mut TreasuryCap<MOCKUSDT>,
        amount: u64,
        recipient: address,
        ctx: &mut TxContext
    ) {
        let coin = coin::mint(treasury_cap, amount, ctx);
        transfer::public_transfer(coin, recipient);
    }

    /// Burn MOCKUSDT tokens
    public fun burn(
        treasury_cap: &mut TreasuryCap<MOCKUSDT>,
        coin: coin::Coin<MOCKUSDT>
    ) {
        coin::burn(treasury_cap, coin);
    }
}

module cetus_swap_test::mockweth {
    use sui::coin::{Self, TreasuryCap};
    use sui::transfer;
    use sui::tx_context::{Self, TxContext};
    use std::option;

    /// The MOCKWETH coin type
    public struct MOCKWETH has drop {}

    /// Initialize the MOCKWETH coin
    fun init(witness: MOCKWETH, ctx: &mut TxContext) {
        let (treasury_cap, metadata) = coin::create_currency<MOCKWETH>(
            witness,
            18, // decimals (WETH has 18)
            b"MOCKWETH", // symbol
            b"Mock Wrapped ETH", // name
            b"Mock WETH token for testing Cetus swaps", // description
            option::none(), // icon URL
            ctx
        );

        // Transfer the treasury cap to the deployer
        transfer::public_transfer(treasury_cap, tx_context::sender(ctx));
        
        // Share the metadata so everyone can access it
        transfer::public_share_object(metadata);
    }

    /// Mint new MOCKWETH tokens
    public fun mint(
        treasury_cap: &mut TreasuryCap<MOCKWETH>,
        amount: u64,
        recipient: address,
        ctx: &mut TxContext
    ) {
        let coin = coin::mint(treasury_cap, amount, ctx);
        transfer::public_transfer(coin, recipient);
    }

    /// Burn MOCKWETH tokens
    public fun burn(
        treasury_cap: &mut TreasuryCap<MOCKWETH>,
        coin: coin::Coin<MOCKWETH>
    ) {
        coin::burn(treasury_cap, coin);
    }
}