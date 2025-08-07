module cetus_swap_test::pool_manager {
    use sui::coin::{Self, Coin, TreasuryCap};
    use sui::transfer;
    use sui::tx_context::{Self, TxContext};

    // Our test tokens
    use cetus_swap_test::mockusdt::MOCKUSDT;
    use cetus_swap_test::mockweth::MOCKWETH;

    /// Helper function to mint test tokens for users
    public fun mint_mockusdt_tokens(
        mockusdt_treasury: &mut TreasuryCap<MOCKUSDT>,
        amount: u64,
        recipient: address,
        ctx: &mut TxContext
    ) {
        let mockusdt = coin::mint(mockusdt_treasury, amount, ctx);
        transfer::public_transfer(mockusdt, recipient);
    }

    /// Helper function to mint MOCKWETH tokens for users
    public fun mint_mockweth_tokens(
        mockweth_treasury: &mut TreasuryCap<MOCKWETH>,
        amount: u64,
        recipient: address,
        ctx: &mut TxContext
    ) {
        let mockweth = coin::mint(mockweth_treasury, amount, ctx);
        transfer::public_transfer(mockweth, recipient);
    }

    /// Mint both test tokens for a user
    public fun mint_test_tokens(
        mockusdt_treasury: &mut TreasuryCap<MOCKUSDT>,
        mockweth_treasury: &mut TreasuryCap<MOCKWETH>,
        recipient: address,
        ctx: &mut TxContext
    ) {
        // Mint 1000 MOCKUSDT (6 decimals)
        mint_mockusdt_tokens(mockusdt_treasury, 1000000000, recipient, ctx); // 1000 MOCKUSDT
        
        // Mint 1 MOCKWETH (18 decimals)
        mint_mockweth_tokens(mockweth_treasury, 1000000000000000000, recipient, ctx); // 1 MOCKWETH
    }
}