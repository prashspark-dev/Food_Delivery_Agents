export type CategoryId =
  | 'all'
  | 'pizza'
  | 'burgers'
  | 'biryani'
  | 'indian'
  | 'south_indian'
  | 'asian'
  | 'desserts';

export type SpiceLevel = 'mild' | 'medium' | 'spicy';

export interface AddonOption {
  id: string;
  name: string;
  nameHi: string;
  price: number;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  reviewCount: string;
  deliveryTimeMins: number;
  distanceKm: number;
  badge?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  nameHi: string;
  aliases: string[];
  description: string;
  price: number;
  originalPrice?: number;
  category: Exclude<CategoryId, 'all'>;
  restaurantId: string;
  restaurantName: string;
  image: string;
  isVeg: boolean;
  isVegan?: boolean;
  spiceLevel: SpiceLevel;
  rating: number;
  prepMins: number;
  calories: number;
  tags: string[];
  addons: AddonOption[];
}

export interface CartItem {
  cartItemId: string;
  item: MenuItem;
  quantity: number;
  selectedAddons: AddonOption[];
  instructions?: string;
}

export interface PromoCode {
  code: string;
  title: string;
  description: string;
  discountType: 'percent' | 'flat' | 'free_delivery';
  value: number;
  minOrder: number;
  maxDiscount?: number;
}

export interface Address {
  id: string;
  label: string;
  line1: string;
  city: string;
  etaOffsetMins: number;
}

export type PaymentMethod = 'upi' | 'card' | 'cod';
export type DeliverySpeed = 'standard' | 'express';

export type OrderStatus =
  | 'confirmed'
  | 'preparing'
  | 'picked_up'
  | 'arriving'
  | 'delivered';

export interface OrderRecord {
  id: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  taxes: number;
  total: number;
  couponCode: string | null;
  address: Address;
  paymentMethod: PaymentMethod;
  deliverySpeed: DeliverySpeed;
  status: OrderStatus;
  etaMins: number;
  placedAt: string;
  riderName: string;
  riderPhone: string;
  placedByAgent?: boolean;
}

export type AgentActionStatus = 'running' | 'done' | 'skipped' | 'warning';

export interface AgentActionStep {
  id: string;
  tool: string;
  label: string;
  detail: string;
  status: AgentActionStatus;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
  timestamp: string;
  steps?: AgentActionStep[];
  matchedItems?: MenuItem[];
  isVoice?: boolean;
}

export interface AppActions {
  setCategory: (cat: CategoryId) => void;
  setSearchQuery: (q: string) => void;
  setVegOnly: (veg: boolean) => void;
  setMaxPrice: (price: number | null) => void;
  setSpiceFilter: (spice: SpiceLevel | null) => void;
  setSortBy: (sort: 'recommended' | 'rating' | 'price_asc' | 'fastest') => void;
  addToCart: (item: MenuItem, quantity?: number, addons?: AddonOption[], instructions?: string) => void;
  removeFromCartByItemId: (itemId: string, quantity?: number) => boolean;
  clearCart: () => void;
  applyCoupon: (code: string | null) => { ok: boolean; message: string };
  setAddressByIdOrLabel: (query: string) => Address | null;
  setDeliverySpeed: (speed: DeliverySpeed) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  openCart: (open: boolean) => void;
  placeOrder: (placedByAgent?: boolean) => OrderRecord | null;
  openTracker: (open: boolean) => void;
  reorderLast: () => boolean;
  setDarkMode: (dark: boolean) => void;
}
