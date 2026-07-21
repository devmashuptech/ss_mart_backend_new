import axios from 'axios';
import { handleApiResponse, handleApiError } from './toast';

export interface CartItem {
    product: {
        id: number;
        pname: string;
        sname: string;
        pprice: string;
        sprice: string;
        pimg: string;
        pgms: string;
        unit?: string;
        stock: string;
        tax_percentage?: number | string;
        is_weight_based?: number | boolean;
        weight_unit?: string;
        price_per_unit?: string | number;
        min_order_qty?: number | null;
        max_order_qty?: number | null;
    };
    variant_id: number | null;
    variant: {
        id: number;
        sku: string | null;
        price: number;
        sale_price: number | null;
        stock?: number;
        label: string;
    } | null;
    cart_key: string;
    quantity: number;       // paid qty (what the customer added)
    free_qty: number;       // free units from Buy X Get Y deal
    total_qty: number;      // dispatch qty (paid + free)
    itemTotal: number;      // charged amount (paid qty only)
    min_order_qty?: number | null;
    max_order_qty?: number | null;
    deal_price: number | null;
    original_price: number;
    deal_id: number | null;
    deal: {
        id: number;
        title: string;
        badge_label: string | null;
        type: string;
        value: number;
        buy_qty: number;
        get_qty: number;
    } | null;
}

export interface CartData {
    cart: CartItem[];
    totalAmount: number;
    itemCount: number;
}

class CartService {
    async getCart(): Promise<CartData> {
        const response = await axios.get('/api/cart');
        return response.data;
    }

    async addToCart(productId: number, quantity: number = 1, variantId: number | null = null): Promise<{ cartCount: number; quantity: number }> {
        try {
            const response = await axios.post('/cart/add', {
                product_id: productId,
                quantity: quantity,
                variant_id: variantId ?? undefined,
            });
            
            handleApiResponse(response.data);
            
            return {
                cartCount: response.data.cartCount,
                quantity: Number(response.data.quantity ?? quantity),
            };
        } catch (error: any) {
            handleApiError(error);
            throw error;
        }
    }

    async updateCart(productId: number, quantity: number, variantId: number | null = null): Promise<{ cartCount: number; cartData?: CartData }> {
        try {
            const response = await axios.post('/cart/update', {
                product_id: productId,
                quantity: quantity,
                variant_id: variantId ?? undefined,
            });
            
            if (quantity === 0) {
                handleApiResponse(response.data);
            }
            
            return {
                cartCount: response.data.cartCount,
                cartData: response.data.cartData
            };
        } catch (error: any) {
            handleApiError(error);
            throw error;
        }
    }

    async removeFromCart(productId: number, variantId: number | null = null): Promise<{ cartCount: number; cartData?: CartData }> {
        try {
            const response = await axios.delete('/cart/remove', {
                data: { product_id: productId, variant_id: variantId ?? undefined },
            });
            
            handleApiResponse(response.data);
            
            return {
                cartCount: response.data.cartCount,
                cartData: response.data.cartData
            };
        } catch (error: any) {
            handleApiError(error);
            throw error;
        }
    }

    async clearCart(): Promise<{ cartCount: number; cartData?: CartData }> {
        try {
            const response = await axios.delete('/cart/clear');
            handleApiResponse(response.data);
            
            return {
                cartCount: response.data.cartCount || 0,
                cartData: response.data.cartData
            };
        } catch (error: any) {
            handleApiError(error);
            throw error;
        }
    }

    async getCartCount(): Promise<number> {
        const response = await axios.get('/cart/count');
        return response.data.cartCount;
    }
}

export const cartService = new CartService();
