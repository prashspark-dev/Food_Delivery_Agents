import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  Clock,
  Flame,
  History,
  Leaf,
  MapPin,
  Mic,
  Minus,
  Moon,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { buildAgentPlan } from './agent/autonomousAgent';
import { AgentPanel } from './components/AgentPanel';
import { CartDrawer } from './components/CartDrawer';
import { DishArtwork } from './components/DishArtwork';
import { DishModal } from './components/DishModal';
import { OrderTrackerModal } from './components/OrderTrackerModal';
import {
  CATEGORIES,
  MENU_ITEMS,
  PROMO_CODES,
  RESTAURANTS,
  SAVED_ADDRESSES,
} from './data/menuData';
import {
  AddonOption,
  Address,
  AgentMessage,
  AppActions,
  CartItem,
  CategoryId,
  DeliverySpeed,
  MenuItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  SpiceLevel,
} from './types';

function formatTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  // Appearance & Navigation State
  const [darkMode, setDarkMode] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('all');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [spiceFilter, setSpiceFilter] = useState<SpiceLevel | null>(null);
  const [sortBy, setSortBy] = useState<'recommended' | 'rating' | 'price_asc' | 'fastest'>('recommended');

  // Cart & Checkout State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [address, setAddress] = useState<Address>(SAVED_ADDRESSES[0]);
  const [deliverySpeed, setDeliverySpeed] = useState<DeliverySpeed>('standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');

  // Modals & Drawers
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAgentOpen, setIsAgentOpen] = useState(false);
  const [activeDishModal, setActiveDishModal] = useState<MenuItem | null>(null);
  const [isTrackerOpen, setIsTrackerOpen] = useState(false);

  // Orders & Toast
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [orderHistory, setOrderHistory] = useState<OrderRecord[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Hero quick voice input
  const [heroPrompt, setHeroPrompt] = useState('');
  const [heroListening, setHeroListening] = useState(false);

  // Autonomous Agent State
  const [autoCheckout, setAutoCheckout] = useState(true);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const [isAgentProcessing, setIsAgentProcessing] = useState(false);
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>([
    {
      id: 'welcome-1',
      role: 'agent',
      text: 'नमस्ते! मैं ZestAgent हूँ — आपका ऑटोनॉमस फूड एजेंट। आप हिंदी, Hinglish या English में बोलकर या लिखकर खाना ऑर्डर कर सकते हैं — जैसे "2 पनीर टिक्का पिज़्ज़ा और 1 कोक ऑर्डर करो" या "Order veg dinner under ₹600".',
      timestamp: formatTime(),
    },
  ]);

  // Refs for latest state access during async autonomous steps
  const cartRef = useRef(cart);
  cartRef.current = cart;
  const couponRef = useRef(appliedCoupon);
  couponRef.current = appliedCoupon;
  const addressRef = useRef(address);
  addressRef.current = address;
  const speedRef = useRef(deliverySpeed);
  speedRef.current = deliverySpeed;
  const paymentRef = useRef(paymentMethod);
  paymentRef.current = paymentMethod;
  const historyRef = useRef(orderHistory);
  historyRef.current = orderHistory;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Live Order Progression Simulator
  useEffect(() => {
    if (!activeOrder || activeOrder.status === 'delivered') return;
    const sequence: OrderStatus[] = [
      'confirmed',
      'preparing',
      'picked_up',
      'arriving',
      'delivered',
    ];
    const timer = setInterval(() => {
      setActiveOrder((prev) => {
        if (!prev || prev.status === 'delivered') return prev;
        const idx = sequence.indexOf(prev.status);
        const nextStatus = sequence[Math.min(sequence.length - 1, idx + 1)];
        const nextEta =
          nextStatus === 'delivered' ? 0 : Math.max(2, prev.etaMins - 5);
        return { ...prev, status: nextStatus, etaMins: nextEta };
      });
    }, 8000);
    return () => clearInterval(timer);
  }, [activeOrder?.id, activeOrder?.status]);

  // Cart Calculations
  const computeTotals = useCallback(
    (
      currentCart: CartItem[],
      couponCode: string | null,
      speed: DeliverySpeed
    ) => {
      const subtotal = currentCart.reduce((sum, ci) => {
        const addonPrice = ci.selectedAddons.reduce((a, x) => a + x.price, 0);
        return sum + (ci.item.price + addonPrice) * ci.quantity;
      }, 0);

      let deliveryFee = currentCart.length === 0 ? 0 : speed === 'express' ? 70 : 45;
      let discount = 0;

      if (couponCode) {
        const promo = PROMO_CODES.find((p) => p.code === couponCode);
        if (promo && subtotal >= promo.minOrder) {
          if (promo.discountType === 'percent') {
            discount = Math.min(
              Math.round((subtotal * promo.value) / 100),
              promo.maxDiscount ?? 999
            );
          } else if (promo.discountType === 'flat') {
            discount = promo.value;
          } else if (promo.discountType === 'free_delivery') {
            discount = Math.min(deliveryFee, promo.value);
          }
        }
      }

      const taxes = Math.round(Math.max(0, subtotal - discount) * 0.05);
      const total = Math.max(0, subtotal - discount + deliveryFee + taxes);
      return { subtotal, discount, deliveryFee, taxes, total };
    },
    []
  );

  const totals = useMemo(
    () => computeTotals(cart, appliedCoupon, deliverySpeed),
    [cart, appliedCoupon, deliverySpeed, computeTotals]
  );

  // Cart Operations
  const addToCart = useCallback(
    (
      item: MenuItem,
      quantity = 1,
      addons: AddonOption[] = [],
      instructions = ''
    ) => {
      const addonKey = addons
        .map((a) => a.id)
        .sort()
        .join(',');
      const cartItemId = `${item.id}::${addonKey}::${instructions.trim()}`;

      setCart((prev) => {
        const idx = prev.findIndex((c) => c.cartItemId === cartItemId);
        let next: CartItem[];
        if (idx >= 0) {
          next = prev.map((c, i) =>
            i === idx ? { ...c, quantity: c.quantity + quantity } : c
          );
        } else {
          next = [
            ...prev,
            { cartItemId, item, quantity, selectedAddons: addons, instructions },
          ];
        }
        cartRef.current = next;
        return next;
      });
      showToast(`Added ${quantity}× ${item.name}`);
    },
    [showToast]
  );

  const updateCartItemQty = useCallback((cartItemId: string, delta: number) => {
    setCart((prev) => {
      const next = prev
        .map((c) =>
          c.cartItemId === cartItemId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0);
      cartRef.current = next;
      return next;
    });
  }, []);

  const removeFromCartByItemId = useCallback((itemId: string, quantity = 1) => {
    const exists = cartRef.current.some((c) => c.item.id === itemId);
    if (!exists) return false;
    setCart((prev) => {
      let remaining = quantity;
      const next: CartItem[] = [];
      for (const c of prev) {
        if (c.item.id === itemId && remaining > 0) {
          if (c.quantity > remaining) {
            next.push({ ...c, quantity: c.quantity - remaining });
            remaining = 0;
          } else {
            remaining -= c.quantity;
          }
        } else {
          next.push(c);
        }
      }
      cartRef.current = next;
      return next;
    });
    return true;
  }, []);

  const clearCart = useCallback(() => {
    cartRef.current = [];
    couponRef.current = null;
    setCart([]);
    setAppliedCoupon(null);
    showToast('Cart cleared');
  }, [showToast]);

  const applyCoupon = useCallback(
    (code: string | null): { ok: boolean; message: string } => {
      if (!code) {
        couponRef.current = null;
        setAppliedCoupon(null);
        return { ok: true, message: 'Coupon removed.' };
      }
      const promo = PROMO_CODES.find((p) => p.code === code.toUpperCase());
      if (!promo) {
        return { ok: false, message: `Invalid code "${code}". Try ZEST20, FIRST50, or FREEDEL.` };
      }
      const sub = cartRef.current.reduce(
        (s, ci) =>
          s + (ci.item.price + ci.selectedAddons.reduce((a, x) => a + x.price, 0)) * ci.quantity,
        0
      );
      if (sub < promo.minOrder) {
        return {
          ok: false,
          message: `Add ₹${promo.minOrder - sub} more to unlock ${promo.code}.`,
        };
      }
      couponRef.current = promo.code;
      setAppliedCoupon(promo.code);
      showToast(`Applied ${promo.code} (${promo.title})`);
      return { ok: true, message: `${promo.code} applied! (${promo.title})` };
    },
    [showToast]
  );

  const placeOrder = useCallback(
    (placedByAgent = false): OrderRecord | null => {
      const currentCart = cartRef.current;
      if (currentCart.length === 0) return null;

      const t = computeTotals(currentCart, couponRef.current, speedRef.current);
      const baseEta = speedRef.current === 'express' ? 16 : 26;
      const newOrder: OrderRecord = {
        id: `ZF${Math.floor(10000 + Math.random() * 89999)}`,
        items: currentCart,
        ...t,
        couponCode: couponRef.current,
        address: addressRef.current,
        paymentMethod: paymentRef.current,
        deliverySpeed: speedRef.current,
        status: 'confirmed',
        etaMins: baseEta + addressRef.current.etaOffsetMins,
        placedAt: formatTime(),
        riderName: 'Arjun Verma',
        riderPhone: '+91 98765 43210',
        placedByAgent,
      };

      setActiveOrder(newOrder);
      setOrderHistory((prev) => {
        const next = [newOrder, ...prev];
        historyRef.current = next;
        return next;
      });
      cartRef.current = [];
      couponRef.current = null;
      setCart([]);
      setAppliedCoupon(null);
      setIsCartOpen(false);
      setIsTrackerOpen(true);
      showToast(`Order #${newOrder.id} confirmed!`);
      return newOrder;
    },
    [computeTotals, showToast]
  );

  const reorderLast = useCallback((): boolean => {
    const last = historyRef.current[0];
    if (!last) return false;
    cartRef.current = last.items;
    setCart(last.items);
    showToast(`Restored ${last.items.length} item(s) from #${last.id}`);
    return true;
  }, [showToast]);

  // Actions exposed to Autonomous Agent
  const appActions: AppActions = useMemo(
    () => ({
      setCategory: (cat) => {
        setSelectedRestaurantId(null);
        setSelectedCategory(cat);
      },
      setSearchQuery,
      setVegOnly,
      setMaxPrice,
      setSpiceFilter,
      setSortBy,
      addToCart,
      removeFromCartByItemId,
      clearCart,
      applyCoupon,
      setAddressByIdOrLabel: (query) => {
        const found =
          SAVED_ADDRESSES.find(
            (a) =>
              a.id === query ||
              a.label.toLowerCase().includes(query.toLowerCase())
          ) ?? null;
        if (found) {
          addressRef.current = found;
          setAddress(found);
          showToast(`Delivery set to ${found.label}`);
        }
        return found;
      },
      setDeliverySpeed: (s) => {
        speedRef.current = s;
        setDeliverySpeed(s);
      },
      setPaymentMethod: (m) => {
        paymentRef.current = m;
        setPaymentMethod(m);
      },
      openCart: setIsCartOpen,
      placeOrder,
      openTracker: setIsTrackerOpen,
      reorderLast,
      setDarkMode,
    }),
    [addToCart, applyCoupon, clearCart, placeOrder, removeFromCartByItemId, reorderLast, showToast]
  );

  const speakReply = useCallback(
    (text: string) => {
      if (!voiceReplyEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const hasHindi = /[\u0900-\u097F]/.test(text);
      utter.lang = hasHindi ? 'hi-IN' : 'en-IN';
      utter.rate = 1.03;
      window.speechSynthesis.speak(utter);
    },
    [voiceReplyEnabled]
  );

  // Handle Autonomous Command Execution
  const handleAgentCommand = useCallback(
    async (text: string, isVoice = false) => {
      const userMsg: AgentMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: formatTime(),
        isVoice,
      };
      setAgentMessages((prev) => [...prev, userMsg]);
      setIsAgentProcessing(true);

      const snapshot = {
        cart: cartRef.current,
        cartSubtotal: cartRef.current.reduce(
          (s, ci) =>
            s + (ci.item.price + ci.selectedAddons.reduce((a, x) => a + x.price, 0)) * ci.quantity,
          0
        ),
        appliedCoupon: couponRef.current,
        activeOrder,
        orderHistory: historyRef.current,
        autoCheckout,
        vegOnly,
      };

      const plan = buildAgentPlan(text, snapshot, appActions);
      const agentMsgId = `a-${Date.now() + 1}`;

      setAgentMessages((prev) => [
        ...prev,
        {
          id: agentMsgId,
          role: 'agent',
          text: plan.reply,
          timestamp: formatTime(),
          steps: plan.steps,
          matchedItems: plan.matchedItems,
        },
      ]);

      await plan.runActions();

      // Mark all steps done
      setAgentMessages((prev) =>
        prev.map((m) =>
          m.id === agentMsgId && m.steps
            ? {
                ...m,
                steps: m.steps.map((s) => ({ ...s, status: 'done' })),
              }
            : m
        )
      );

      setIsAgentProcessing(false);
      speakReply(plan.reply);
    },
    [activeOrder, appActions, autoCheckout, speakReply, vegOnly]
  );

  const handleHeroVoice = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsAgentOpen(true);
      return;
    }
    try {
      const rec = new SpeechRecognition();
      rec.lang = 'hi-IN';
      rec.interimResults = false;
      setHeroListening(true);
      rec.onresult = (e: any) => {
        const transcript = e.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setIsAgentOpen(true);
          handleAgentCommand(transcript, true);
        }
      };
      rec.onerror = () => setHeroListening(false);
      rec.onend = () => setHeroListening(false);
      rec.start();
    } catch {
      setHeroListening(false);
      setIsAgentOpen(true);
    }
  };

  // Filtered Menu
  const filteredMenu = useMemo(() => {
    let list = MENU_ITEMS.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (selectedRestaurantId && item.restaurantId !== selectedRestaurantId) return false;
      if (vegOnly && !item.isVeg) return false;
      if (maxPrice !== null && item.price > maxPrice) return false;
      if (spiceFilter && item.spiceLevel !== spiceFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          item.name.toLowerCase().includes(q) ||
          item.nameHi.toLowerCase().includes(q) ||
          item.restaurantName.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.aliases.some((a) => a.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });

    if (sortBy === 'rating') list = [...list].sort((a, b) => b.rating - a.rating);
    else if (sortBy === 'price_asc') list = [...list].sort((a, b) => a.price - b.price);
    else if (sortBy === 'fastest') list = [...list].sort((a, b) => a.prepMins - b.prepMins);

    return list;
  }, [maxPrice, searchQuery, selectedCategory, selectedRestaurantId, sortBy, spiceFilter, vegOnly]);

  const totalCartQty = cart.reduce((sum, c) => sum + c.quantity, 0);

  const getItemQtyInCart = (itemId: string) =>
    cart.filter((c) => c.item.id === itemId).reduce((s, c) => s + c.quantity, 0);

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#0D0F13] text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Top Glassmorphic Navbar */}
      <header className="sticky top-0 z-40 border-b border-zinc-200/70 dark:border-zinc-800/80 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand + Address */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-rose-600 text-white shadow-md shadow-orange-500/25">
                <UtensilsCrossed className="h-5 w-5" />
              </div>
              <div>
                <span className="font-display text-xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                  Zestify
                </span>
                <span className="ml-1.5 hidden sm:inline-block rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-bold text-orange-600 dark:text-orange-400">
                  AI
                </span>
              </div>
            </div>

            {/* Address Switcher */}
            <div className="hidden md:flex items-center gap-1.5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-1.5 text-xs">
              <MapPin className="h-3.5 w-3.5 text-orange-500 shrink-0" />
              <select
                value={address.id}
                onChange={(e) => {
                  const found = SAVED_ADDRESSES.find((a) => a.id === e.target.value);
                  if (found) setAddress(found);
                }}
                className="bg-transparent font-semibold text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
              >
                {SAVED_ADDRESSES.map((a) => (
                  <option key={a.id} value={a.id} className="dark:bg-zinc-900">
                    {a.label} — {a.line1.slice(0, 24)}...
                  </option>
                ))}
              </select>
              <ChevronDown className="h-3.5 w-3.5 text-zinc-400 pointer-events-none" />
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative hidden lg:block flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pizza, biryani, dosa, or restaurants..."
              className="w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 pl-10 pr-8 py-2 text-sm text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:border-orange-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {activeOrder && (
              <button
                onClick={() => setIsTrackerOpen(true)}
                className="hidden sm:flex items-center gap-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                Track #{activeOrder.id}
              </button>
            )}

            <button
              onClick={() => setIsAgentOpen(true)}
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-600 px-3.5 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-orange-500/25 hover:opacity-95 transition"
            >
              <Mic className="h-4 w-4" />
              <span className="hidden sm:inline">ZestAgent</span>
            </button>

            <button
              onClick={() => setDarkMode((d) => !d)}
              title="Toggle theme"
              className="flex h-10 w-10 items-center justify-center rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center gap-2 rounded-2xl bg-zinc-900 dark:bg-zinc-800 px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:opacity-90 transition"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{totalCartQty > 0 ? `₹${totals.total}` : 'Cart'}</span>
              {totalCartQty > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-500 px-1.5 text-[11px] font-extrabold text-white">
                  {totalCartQty}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-8">
        {/* Hero Autonomous Voice Agent Spotlight */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-950 via-zinc-900 to-orange-950 p-6 sm:p-9 text-white shadow-xl">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-orange-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -left-16 -bottom-24 h-64 w-64 rounded-full bg-rose-500/20 blur-3xl" />

          <div className="relative z-10 grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-orange-200 backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-orange-400" />
                Voice-First Autonomous Food Delivery
              </div>

              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-tight tracking-tight">
                बस बोलिए, आपका एजेंट{' '}
                <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
                  खुद ऑर्डर करेगा।
                </span>
              </h1>

              <p className="max-w-xl text-sm sm:text-base text-zinc-300 leading-relaxed">
                Craving pizza, biryani, or a spicy vegan bowl? Speak or type in Hindi, Hinglish, or English — ZestAgent searches the menu, adds items, applies the best promo code, and tracks your delivery autonomously.
              </p>

              {/* Direct Voice + Command Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!heroPrompt.trim()) return;
                  setIsAgentOpen(true);
                  handleAgentCommand(heroPrompt.trim(), false);
                  setHeroPrompt('');
                }}
                className="flex flex-col sm:flex-row gap-2.5 pt-1"
              >
                <div className="relative flex-1 flex items-center rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md px-3 py-1.5 focus-within:border-orange-400">
                  <button
                    type="button"
                    onClick={handleHeroVoice}
                    className={`relative mr-2.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                      heroListening
                        ? 'bg-rose-500 text-white'
                        : 'bg-orange-500 text-white hover:bg-orange-400'
                    }`}
                    title="Speak your order"
                  >
                    {heroListening && (
                      <span className="animate-pulse-ring absolute inset-0 rounded-xl bg-rose-400/50" />
                    )}
                    <Mic className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    value={heroPrompt}
                    onChange={(e) => setHeroPrompt(e.target.value)}
                    placeholder='Try: "2 paneer pizza aur 1 coke order karo"'
                    className="w-full bg-transparent text-sm text-white placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-2xl bg-white px-6 py-3 text-sm font-bold text-zinc-950 shadow-lg hover:bg-orange-50 transition shrink-0"
                >
                  Run Agent →
                </button>
              </form>
            </div>

            {/* Right Interactive Quick-Command Card */}
            <div className="lg:col-span-5 rounded-2xl border border-white/15 bg-white/5 p-4 backdrop-blur-md space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-orange-300">
                <span className="flex items-center gap-1.5">
                  <Bot className="h-4 w-4" /> 1-Tap Autonomous Demos
                </span>
                <span className="text-[10px] text-zinc-400">Hindi • English</span>
              </div>
              {[
                '2 masala dosa aur 1 cold coffee add karo',
                'Order veg dinner for 2 under ₹700 and apply best coupon',
                'Mujhe kuch teekha vegan khana hai 350 ke andar dikhao',
                'Set address to office, express delivery and place order',
              ].map((cmd) => (
                <button
                  key={cmd}
                  onClick={() => {
                    setIsAgentOpen(true);
                    handleAgentCommand(cmd, false);
                  }}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-left text-xs text-zinc-200 hover:border-orange-400/60 hover:bg-white/10 transition flex items-center justify-between gap-2"
                >
                  <span>&ldquo;{cmd}&rdquo;</span>
                  <span className="text-orange-400 font-bold shrink-0">Try →</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Categories Carousel */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Explore Cravings</h2>
            {(selectedCategory !== 'all' ||
              selectedRestaurantId ||
              vegOnly ||
              maxPrice !== null ||
              spiceFilter ||
              searchQuery) && (
              <button
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedRestaurantId(null);
                  setVegOnly(false);
                  setMaxPrice(null);
                  setSpiceFilter(null);
                  setSearchQuery('');
                }}
                className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline"
              >
                Reset All Filters
              </button>
            )}
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-2">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'border-orange-500 bg-orange-500 text-white shadow-md shadow-orange-500/20'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:border-orange-300'
                  }`}
                >
                  <span className="text-lg">{cat.emoji}</span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Top Restaurants Strip */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold">Top Kitchens Near {address.label}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {RESTAURANTS.map((rest) => {
              const selected = selectedRestaurantId === rest.id;
              return (
                <button
                  key={rest.id}
                  onClick={() =>
                    setSelectedRestaurantId((prev) => (prev === rest.id ? null : rest.id))
                  }
                  className={`flex items-center justify-between rounded-2xl border p-4 text-left transition ${
                    selected
                      ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-500/10 shadow-sm'
                      : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-orange-300'
                  }`}
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate font-display text-sm font-bold text-zinc-900 dark:text-white">
                        {rest.name}
                      </h3>
                      {rest.badge && (
                        <span className="shrink-0 rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-bold text-orange-600 dark:text-orange-400">
                          {rest.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {rest.cuisine}
                    </p>
                    <div className="mt-2 flex items-center gap-3 text-xs text-zinc-600 dark:text-zinc-300">
                      <span className="flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                        <Star className="h-3.5 w-3.5 fill-current" /> {rest.rating}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-zinc-400" /> {rest.deliveryTimeMins}m
                      </span>
                      <span className="text-zinc-400">{rest.distanceKm} km</span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-orange-500 shrink-0">
                    {selected ? 'Selected' : 'View →'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Filter & Sort Toolbar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setVegOnly((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                vegOnly
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <Leaf className="h-3.5 w-3.5" /> Pure Veg
            </button>

            <button
              onClick={() => setSpiceFilter((s) => (s === 'spicy' ? null : 'spicy'))}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                spiceFilter === 'spicy'
                  ? 'border-rose-500 bg-rose-500/10 text-rose-600 dark:text-rose-300'
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <Flame className="h-3.5 w-3.5" /> Spicy
            </button>

            {[250, 350].map((cap) => (
              <button
                key={cap}
                onClick={() => setMaxPrice((p) => (p === cap ? null : cap))}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  maxPrice === cap
                    ? 'border-orange-500 bg-orange-500/10 text-orange-600 dark:text-orange-300'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Under ₹{cap}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-zinc-400 font-medium">Sort:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 font-semibold text-zinc-800 dark:text-zinc-200 focus:outline-none"
            >
              <option value="recommended">Recommended</option>
              <option value="rating">Top Rated</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="fastest">Fastest Prep</option>
            </select>
          </div>
        </section>

        {/* Menu Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">
              Curated Dishes ({filteredMenu.length})
            </h2>
            {orderHistory.length > 0 && (
              <button
                onClick={() => {
                  reorderLast();
                  setIsCartOpen(true);
                }}
                className="flex items-center gap-1.5 text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline"
              >
                <History className="h-3.5 w-3.5" /> Reorder Last Meal
              </button>
            )}
          </div>

          {filteredMenu.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-white/60 dark:bg-zinc-900/40 p-12 text-center">
              <p className="text-base font-bold text-zinc-700 dark:text-zinc-200">
                No dishes match these filters.
              </p>
              <button
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedRestaurantId(null);
                  setVegOnly(false);
                  setMaxPrice(null);
                  setSpiceFilter(null);
                  setSearchQuery('');
                }}
                className="mt-4 rounded-2xl bg-orange-500 px-5 py-2 text-xs font-bold text-white"
              >
                Show All Dishes
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMenu.map((item) => {
                const qtyInCart = getItemQtyInCart(item.id);
                return (
                  <div
                    key={item.id}
                    className="group flex flex-col overflow-hidden rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
                  >
                    {/* Dish Image */}
                    <div
                      onClick={() => setActiveDishModal(item)}
                      className="relative h-48 w-full cursor-pointer overflow-hidden"
                    >
                      <DishArtwork
                        src={item.image}
                        alt={item.name}
                        category={item.category}
                        className="h-full w-full group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />

                      {/* Top Badges */}
                      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                        {item.tags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-white/90 dark:bg-zinc-900/90 px-2.5 py-0.5 text-[10px] font-bold text-zinc-800 dark:text-zinc-100 backdrop-blur"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-zinc-950/75 px-2.5 py-1 text-xs font-bold text-white backdrop-blur">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {item.rating}
                      </div>

                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white">
                        <span className="font-medium truncate">{item.restaurantName}</span>
                        <span className="shrink-0 rounded-full bg-black/50 px-2 py-0.5 text-[11px] backdrop-blur">
                          {item.prepMins} min
                        </span>
                      </div>
                    </div>

                    {/* Dish Details */}
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
                              item.isVeg ? 'border-emerald-600' : 'border-rose-600'
                            }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${
                                item.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                              }`}
                            />
                          </span>
                          <h3
                            onClick={() => setActiveDishModal(item)}
                            className="cursor-pointer font-display text-base font-bold text-zinc-900 dark:text-white leading-snug hover:text-orange-600 dark:hover:text-orange-400 transition"
                          >
                            {item.name}
                          </h3>
                        </div>
                      </div>

                      <p className="mt-0.5 text-[11px] font-medium text-orange-600/90 dark:text-orange-400">
                        {item.nameHi}
                      </p>

                      <p className="mt-2 line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed flex-1">
                        {item.description}
                      </p>

                      <div className="mt-4 flex items-center justify-between pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-extrabold tabular-nums text-zinc-900 dark:text-white">
                            ₹{item.price}
                          </span>
                          {item.originalPrice && (
                            <span className="text-xs line-through tabular-nums text-zinc-400">
                              ₹{item.originalPrice}
                            </span>
                          )}
                        </div>

                        {qtyInCart > 0 ? (
                          <div className="flex items-center gap-2 rounded-2xl bg-orange-500 px-2 py-1 text-white shadow-sm">
                            <button
                              onClick={() => removeFromCartByItemId(item.id, 1)}
                              className="rounded-xl p-1 hover:bg-white/20 transition"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-4 text-center text-xs font-extrabold tabular-nums">
                              {qtyInCart}
                            </span>
                            <button
                              onClick={() => addToCart(item, 1)}
                              className="rounded-xl p-1 hover:bg-white/20 transition"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => addToCart(item, 1)}
                            className="flex items-center gap-1 rounded-2xl border border-orange-500/30 bg-orange-500/10 px-4 py-2 text-xs font-bold text-orange-600 dark:text-orange-400 hover:bg-orange-500 hover:text-white transition"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Floating Autonomous AI Agent Orb */}
      {!isAgentOpen && (
        <button
          onClick={() => setIsAgentOpen(true)}
          className="fixed bottom-6 right-6 z-40 flex items-center gap-2.5 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 px-5 py-3.5 text-sm font-bold text-white shadow-2xl shadow-orange-500/35 hover:scale-105 transition"
        >
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-white" />
          </span>
          <Bot className="h-5 w-5" />
          <span>Speak to ZestAgent</span>
        </button>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-zinc-900 dark:bg-white px-5 py-2.5 text-xs font-bold text-white dark:text-zinc-900 shadow-xl">
          {toast}
        </div>
      )}

      {/* Modals & Drawers */}
      <AgentPanel
        isOpen={isAgentOpen}
        onClose={() => setIsAgentOpen(false)}
        messages={agentMessages}
        onSendCommand={handleAgentCommand}
        isProcessing={isAgentProcessing}
        autoCheckout={autoCheckout}
        onToggleAutoCheckout={setAutoCheckout}
        voiceReplyEnabled={voiceReplyEnabled}
        onToggleVoiceReply={setVoiceReplyEnabled}
      />

      <DishModal
        item={activeDishModal}
        onClose={() => setActiveDishModal(null)}
        onAdd={addToCart}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQty={updateCartItemQty}
        onClearCart={clearCart}
        appliedCoupon={appliedCoupon}
        onApplyCoupon={applyCoupon}
        address={address}
        onSelectAddress={(addr) => {
          addressRef.current = addr;
          setAddress(addr);
        }}
        deliverySpeed={deliverySpeed}
        onChangeSpeed={(s) => {
          speedRef.current = s;
          setDeliverySpeed(s);
        }}
        paymentMethod={paymentMethod}
        onChangePayment={(m) => {
          paymentRef.current = m;
          setPaymentMethod(m);
        }}
        totals={totals}
        onPlaceOrder={() => placeOrder(false)}
      />

      <OrderTrackerModal
        order={activeOrder}
        isOpen={isTrackerOpen}
        onClose={() => setIsTrackerOpen(false)}
      />
    </div>
  );
}
