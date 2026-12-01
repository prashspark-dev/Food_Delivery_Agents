import React, { useState } from 'react';
import {
  Check,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { PROMO_CODES, SAVED_ADDRESSES } from '../data/menuData';
import { Address, CartItem, DeliverySpeed, PaymentMethod } from '../types';
import { DishArtwork } from './DishArtwork';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  onUpdateQty: (cartItemId: string, delta: number) => void;
  onClearCart: () => void;
  appliedCoupon: string | null;
  onApplyCoupon: (code: string | null) => { ok: boolean; message: string };
  address: Address;
  onSelectAddress: (addr: Address) => void;
  deliverySpeed: DeliverySpeed;
  onChangeSpeed: (s: DeliverySpeed) => void;
  paymentMethod: PaymentMethod;
  onChangePayment: (m: PaymentMethod) => void;
  totals: {
    subtotal: number;
    discount: number;
    deliveryFee: number;
    taxes: number;
    total: number;
  };
  onPlaceOrder: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  onUpdateQty,
  onClearCart,
  appliedCoupon,
  onApplyCoupon,
  address,
  onSelectAddress,
  deliverySpeed,
  onChangeSpeed,
  paymentMethod,
  onChangePayment,
  totals,
  onPlaceOrder,
}) => {
  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleApplyInput = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = onApplyCoupon(couponInput.trim().toUpperCase());
    setCouponFeedback(res.message);
    if (res.ok) setCouponInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col bg-white dark:bg-zinc-950 shadow-2xl border-l border-zinc-200 dark:border-zinc-800">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                Your Smart Cart
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {cart.reduce((s, c) => s + c.quantity, 0)} item(s) ready for dispatch
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {cart.length > 0 && (
              <button
                onClick={onClearCart}
                title="Clear cart"
                className="rounded-xl p-2 text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 transition"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-orange-500/10 text-4xl">
              🍽️
            </div>
            <h3 className="mt-4 font-display text-lg font-bold text-zinc-900 dark:text-white">
              Your cart is empty
            </h3>
            <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400 max-w-xs">
              Add dishes manually or tell ZestAgent: &ldquo;2 paneer pizza aur 1 coke add karo&rdquo;
            </p>
            <button
              onClick={onClose}
              className="mt-6 rounded-2xl bg-zinc-900 dark:bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white hover:opacity-90 transition"
            >
              Browse Menu
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Delivery Address */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
                    <MapPin className="h-3.5 w-3.5 text-orange-500" /> Deliver To
                  </span>
                </div>
                <div className="flex gap-1.5">
                  {SAVED_ADDRESSES.map((addr) => (
                    <button
                      key={addr.id}
                      onClick={() => onSelectAddress(addr)}
                      className={`flex-1 rounded-xl px-2.5 py-2 text-left text-xs transition border ${
                        address.id === addr.id
                          ? 'border-orange-500 bg-white dark:bg-zinc-900 shadow-xs'
                          : 'border-transparent hover:bg-white/60 dark:hover:bg-zinc-900/60'
                      }`}
                    >
                      <div className="font-bold text-zinc-800 dark:text-zinc-100">{addr.label}</div>
                      <div className="truncate text-[10px] text-zinc-500">{addr.line1}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Delivery Speed */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => onChangeSpeed('standard')}
                  className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
                    deliverySpeed === 'standard'
                      ? 'border-orange-500 bg-orange-50/60 dark:bg-orange-500/10'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <Truck className="h-4 w-4 text-zinc-600 dark:text-zinc-300" />
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-white">Standard</div>
                    <div className="text-[11px] text-zinc-500">24–28 mins</div>
                  </div>
                </button>
                <button
                  onClick={() => onChangeSpeed('express')}
                  className={`flex items-center gap-2.5 rounded-2xl border p-3 text-left transition ${
                    deliverySpeed === 'express'
                      ? 'border-orange-500 bg-orange-50/60 dark:bg-orange-500/10'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <Zap className="h-4 w-4 text-orange-500" />
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-white">
                      Express (+₹25)
                    </div>
                    <div className="text-[11px] text-zinc-500">15–18 mins</div>
                  </div>
                </button>
              </div>

              {/* Cart Items */}
              <div className="space-y-3">
                {cart.map((ci) => {
                  const unitPrice =
                    ci.item.price + ci.selectedAddons.reduce((s, a) => s + a.price, 0);
                  return (
                    <div
                      key={ci.cartItemId}
                      className="flex gap-3 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-3"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                        <DishArtwork
                          src={ci.item.image}
                          alt={ci.item.name}
                          category={ci.item.category}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-zinc-900 dark:text-white leading-snug">
                            {ci.item.name}
                          </h4>
                          <span className="text-sm font-bold tabular-nums text-zinc-900 dark:text-white">
                            ₹{unitPrice * ci.quantity}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500">{ci.item.restaurantName}</p>
                        {ci.selectedAddons.length > 0 && (
                          <p className="mt-0.5 text-[11px] text-orange-600 dark:text-orange-400">
                            + {ci.selectedAddons.map((a) => a.name).join(', ')}
                          </p>
                        )}
                        {ci.instructions && (
                          <p className="mt-0.5 text-[11px] italic text-zinc-400">
                            &ldquo;{ci.instructions}&rdquo;
                          </p>
                        )}

                        <div className="mt-2 flex items-center gap-2">
                          <div className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 px-2 py-0.5">
                            <button
                              onClick={() => onUpdateQty(ci.cartItemId, -1)}
                              className="p-0.5 text-zinc-600 dark:text-zinc-300 hover:text-orange-500"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="text-xs font-bold tabular-nums">{ci.quantity}</span>
                            <button
                              onClick={() => onUpdateQty(ci.cartItemId, 1)}
                              className="p-0.5 text-zinc-600 dark:text-zinc-300 hover:text-orange-500"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Smart Promo Codes */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-500">
                    <Tag className="h-3.5 w-3.5 text-orange-500" /> Offers & Promo
                  </span>
                  {appliedCoupon && (
                    <button
                      onClick={() => {
                        onApplyCoupon(null);
                        setCouponFeedback(null);
                      }}
                      className="text-xs font-semibold text-rose-500 hover:underline"
                    >
                      Remove {appliedCoupon}
                    </button>
                  )}
                </div>

                <form onSubmit={handleApplyInput} className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter promo code (e.g. ZEST20)"
                    className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs uppercase text-zinc-900 dark:text-white focus:border-orange-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-zinc-900 dark:bg-zinc-800 px-4 py-2 text-xs font-bold text-white hover:opacity-90"
                  >
                    Apply
                  </button>
                </form>

                {couponFeedback && (
                  <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
                    {couponFeedback}
                  </p>
                )}

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {PROMO_CODES.map((p) => {
                    const isApplied = appliedCoupon === p.code;
                    return (
                      <button
                        key={p.code}
                        onClick={() => {
                          const res = onApplyCoupon(p.code);
                          setCouponFeedback(res.message);
                        }}
                        className={`shrink-0 rounded-xl border px-3 py-2 text-left transition ${
                          isApplied
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
                            : 'border-dashed border-zinc-300 dark:border-zinc-700 hover:border-orange-400'
                        }`}
                      >
                        <div className="flex items-center gap-1 text-xs font-bold text-zinc-900 dark:text-white">
                          {isApplied && <Check className="h-3.5 w-3.5 text-emerald-500" />}
                          {p.code}
                        </div>
                        <div className="text-[10px] text-zinc-500">{p.title}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
                  <CreditCard className="h-3.5 w-3.5" /> Payment Method
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'upi', label: 'Instant UPI' },
                      { id: 'card', label: 'Card ••4242' },
                      { id: 'cod', label: 'Cash (COD)' },
                    ] as const
                  ).map((pm) => (
                    <button
                      key={pm.id}
                      onClick={() => onChangePayment(pm.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        paymentMethod === pm.id
                          ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-500/10 text-orange-700 dark:text-orange-300'
                          : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bill Summary */}
              <div className="rounded-2xl bg-zinc-50 dark:bg-zinc-900/70 p-4 space-y-2 text-xs">
                <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                  <span>Item Subtotal</span>
                  <span className="tabular-nums font-medium">₹{totals.subtotal}</span>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                    <span>Promo Savings ({appliedCoupon})</span>
                    <span className="tabular-nums">-₹{totals.discount}</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                  <span>Delivery Fee</span>
                  <span className="tabular-nums font-medium">
                    {totals.deliveryFee === 0 ? (
                      <span className="text-emerald-600 font-bold">FREE</span>
                    ) : (
                      `₹${totals.deliveryFee}`
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600 dark:text-zinc-300">
                  <span>GST & Platform Fee</span>
                  <span className="tabular-nums font-medium">₹{totals.taxes}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-200 dark:border-zinc-800 pt-2.5 text-base font-bold text-zinc-900 dark:text-white">
                  <span>To Pay</span>
                  <span className="tabular-nums">₹{totals.total}</span>
                </div>
              </div>
            </div>

            {/* Footer CTA */}
            <div className="border-t border-zinc-200 dark:border-zinc-800 p-4 bg-white dark:bg-zinc-950">
              <button
                onClick={onPlaceOrder}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-500/25 hover:opacity-95 transition"
              >
                <Sparkles className="h-4 w-4" />
                Place Order • ₹{totals.total}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
