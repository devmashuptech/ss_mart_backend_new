import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

interface CartContextType {
    cartCount: number;
    cartProductIds: Set<number>;
    updateCartCount: (count: number) => void;
    addCartProductId: (productId: number) => void;
    incrementCart: (amount?: number) => void;
    decrementCart: (amount?: number) => void;
    resetCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartProviderProps {
    children: React.ReactNode;
    initialCount?: number;
}

export const CartProvider: React.FC<CartProviderProps> = ({ children, initialCount = 0 }) => {
    const [cartCount, setCartCount] = useState<number>(initialCount);
    const [cartProductIds, setCartProductIds] = useState<Set<number>>(new Set());

    // Sync state whenever the server-provided initialCount changes (Inertia page navigation)
    useEffect(() => {
        setCartCount(initialCount);
    }, [initialCount]);

    // Fetch actual cart items once on mount to know which products are in the cart
    useEffect(() => {
        if (initialCount > 0) {
            axios.get('/api/cart').then(res => {
                const ids = new Set<number>(
                    (res.data.cart ?? []).map((item: any) => item.product.id as number)
                );
                setCartProductIds(ids);
            }).catch(() => { });
        }
    }, []);

    const updateCartCount = (count: number) => {
        setCartCount(count);
    };

    const addCartProductId = (productId: number) => {
        setCartProductIds(prev => new Set(prev).add(productId));
    };

    const incrementCart = (amount: number = 1) => {
        setCartCount((prev: number) => prev + amount);
    };

    const decrementCart = (amount: number = 1) => {
        setCartCount((prev: number) => Math.max(0, prev - amount));
    };

    const resetCart = () => {
        setCartCount(0);
        setCartProductIds(new Set());
    };

    return (
        <CartContext.Provider value={{ cartCount, cartProductIds, updateCartCount, addCartProductId, incrementCart, decrementCart, resetCart }}>
            {children}
        </CartContext.Provider>
    );
};

export const useCart = () => {
    const context = useContext(CartContext);
    if (context === undefined) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
};
