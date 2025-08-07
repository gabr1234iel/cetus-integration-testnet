module cetus_swap_test::cetus_swap {
    use sui::coin::{Self, Coin};
    use sui::sui::SUI;
    use sui::transfer;
    use sui::tx_context::{Self, TxContext};
    use sui::clock::Clock;
    use sui::object::{Self, UID};
    use sui::balance;

    // Cetus imports
    use cetus_clmm::config::GlobalConfig;
    use cetus_clmm::pool::{Self, Pool};
    use cetus_clmm::partner::Partner;

    // Error codes
    const EInsufficientBalance: u64 = 1;
    const ESlippageExceeded: u64 = 2;

    /// Struct to track swap operations
    public struct SwapResult has key {
        id: UID,
        amount_in: u64,
        amount_out: u64,
        sender: address,
    }

    /// Constants for sqrt price limits
    const MIN_SQRT_PRICE: u128 = 4295048016;           // for a2b direction
    const MAX_SQRT_PRICE: u128 = 79226673515401279992447579055; // for b2a direction

    /// Custom swap implementation using Cetus flash swap
    public fun swap_sui_for_token<CoinB>(
        config: &GlobalConfig,
        pool: &mut Pool<SUI, CoinB>,
        sui_coin: Coin<SUI>,
        amount_limit: u64,  // minimum amount of CoinB to receive
        clock: &Clock,
        ctx: &mut TxContext
    ): Coin<CoinB> {
        let amount_in = coin::value(&sui_coin);
        assert!(amount_in > 0, EInsufficientBalance);

        let mut coin_a_balance = coin::into_balance(sui_coin);
        let mut coin_b_balance = balance::zero<CoinB>();

        // Perform flash swap: sell SUI (a2b = true)
        let (receive_a, receive_b, flash_receipt) = pool::flash_swap<SUI, CoinB>(
            config,
            pool,
            true,  // a2b: selling coin A (SUI) for coin B
            true,  // by_amount_in: specify input amount
            amount_in,
            MIN_SQRT_PRICE,
            clock
        );

        let pay_amount = pool::swap_pay_amount(&flash_receipt);
        let out_amount = balance::value(&receive_b);

        // Check slippage protection
        assert!(out_amount >= amount_limit, ESlippageExceeded);

        // Pay for the flash swap
        let pay_balance = balance::split(&mut coin_a_balance, pay_amount);
        
        // Join received tokens
        balance::join(&mut coin_b_balance, receive_b);
        balance::join(&mut coin_a_balance, receive_a);

        // Repay flash swap
        pool::repay_flash_swap<SUI, CoinB>(
            config,
            pool,
            pay_balance,
            balance::zero<CoinB>(),
            flash_receipt
        );

        // Convert remaining SUI balance back to coin and transfer to sender
        if (balance::value(&coin_a_balance) > 0) {
            let remaining_sui = coin::from_balance(coin_a_balance, ctx);
            transfer::public_transfer(remaining_sui, tx_context::sender(ctx));
        } else {
            balance::destroy_zero(coin_a_balance);
        };

        // Create swap result record
        let swap_result = SwapResult {
            id: object::new(ctx),
            amount_in: pay_amount,
            amount_out: out_amount,
            sender: tx_context::sender(ctx),
        };
        transfer::transfer(swap_result, tx_context::sender(ctx));

        // Return the received tokens
        coin::from_balance(coin_b_balance, ctx)
    }

    /// Swap A to B with partner (fixed version)
    public fun swap_a2b_with_partner<CoinA, CoinB>(
        config: &GlobalConfig,
        pool: &mut Pool<CoinA, CoinB>,
        partner: &mut Partner,
        coin_a: Coin<CoinA>,
        amount_limit: u64,
        clock: &Clock,
        ctx: &mut TxContext
    ): Coin<CoinB> {
        let amount_in = coin::value(&coin_a);
        assert!(amount_in > 0, EInsufficientBalance);

        let mut coin_a_balance = coin::into_balance(coin_a);
        let mut coin_b_balance = balance::zero<CoinB>();

        // Flash swap with partner (a2b direction)
        let (receive_a, receive_b, flash_receipt) = pool::flash_swap_with_partner<CoinA, CoinB>(
            config,
            pool,
            partner,
            true,  // a2b
            true,  // by_amount_in
            amount_in,
            MIN_SQRT_PRICE,
            clock
        );

        let pay_amount = pool::swap_pay_amount(&flash_receipt);
        let out_amount = balance::value(&receive_b);

        assert!(out_amount >= amount_limit, ESlippageExceeded);

        // Prepare payment (for a2b, we pay with CoinA)
        let pay_coin_a = balance::split(&mut coin_a_balance, pay_amount);
        let pay_coin_b = balance::zero<CoinB>();

        // Join received balances
        balance::join(&mut coin_b_balance, receive_b);
        balance::join(&mut coin_a_balance, receive_a);

        // Repay flash swap
        pool::repay_flash_swap_with_partner<CoinA, CoinB>(
            config,
            pool,
            partner,
            pay_coin_a,
            pay_coin_b,
            flash_receipt
        );

        // Handle remaining balance
        if (balance::value(&coin_a_balance) > 0) {
            let remaining_coin = coin::from_balance(coin_a_balance, ctx);
            transfer::public_transfer(remaining_coin, tx_context::sender(ctx));
        } else {
            balance::destroy_zero(coin_a_balance);
        };

        // Record swap result
        let swap_result = SwapResult {
            id: object::new(ctx),
            amount_in: pay_amount,
            amount_out: out_amount,
            sender: tx_context::sender(ctx),
        };
        transfer::transfer(swap_result, tx_context::sender(ctx));

        coin::from_balance(coin_b_balance, ctx)
    }

    /// Swap B to A with partner
    public fun swap_b2a_with_partner<CoinA, CoinB>(
        config: &GlobalConfig,
        pool: &mut Pool<CoinA, CoinB>,
        partner: &mut Partner,
        coin_b: Coin<CoinB>,
        amount_limit: u64,
        clock: &Clock,
        ctx: &mut TxContext
    ): Coin<CoinA> {
        let amount_in = coin::value(&coin_b);
        assert!(amount_in > 0, EInsufficientBalance);

        let mut coin_a_balance = balance::zero<CoinA>();
        let mut coin_b_balance = coin::into_balance(coin_b);

        // Flash swap with partner (b2a direction)
        let (receive_a, receive_b, flash_receipt) = pool::flash_swap_with_partner<CoinA, CoinB>(
            config,
            pool,
            partner,
            false, // b2a
            true,  // by_amount_in
            amount_in,
            MAX_SQRT_PRICE,
            clock
        );

        let pay_amount = pool::swap_pay_amount(&flash_receipt);
        let out_amount = balance::value(&receive_a);

        assert!(out_amount >= amount_limit, ESlippageExceeded);

        // Prepare payment (for b2a, we pay with CoinB)
        let pay_coin_a = balance::zero<CoinA>();
        let pay_coin_b = balance::split(&mut coin_b_balance, pay_amount);

        // Join received balances
        balance::join(&mut coin_a_balance, receive_a);
        balance::join(&mut coin_b_balance, receive_b);

        // Repay flash swap
        pool::repay_flash_swap_with_partner<CoinA, CoinB>(
            config,
            pool,
            partner,
            pay_coin_a,
            pay_coin_b,
            flash_receipt
        );

        // Handle remaining balance
        if (balance::value(&coin_b_balance) > 0) {
            let remaining_coin = coin::from_balance(coin_b_balance, ctx);
            transfer::public_transfer(remaining_coin, tx_context::sender(ctx));
        } else {
            balance::destroy_zero(coin_b_balance);
        };

        // Record swap result
        let swap_result = SwapResult {
            id: object::new(ctx),
            amount_in: pay_amount,
            amount_out: out_amount,
            sender: tx_context::sender(ctx),
        };
        transfer::transfer(swap_result, tx_context::sender(ctx));

        coin::from_balance(coin_a_balance, ctx)
    }

    /// Calculate swap result without executing
    public fun calculate_swap<CoinA, CoinB>(
        pool: &Pool<CoinA, CoinB>,
        a2b: bool,
        amount: u64,
    ) {
        // This would use pool::calculate_swap_result but we'll keep it simple
        // In a real implementation, you'd return the calculated result
        pool::calculate_swap_result<CoinA, CoinB>(pool, a2b, true, amount);
    }
}