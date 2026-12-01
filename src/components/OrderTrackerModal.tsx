import React from 'react';
import { Bot, CheckCircle2, ChefHat, Clock, MapPin, Navigation, Phone, X } from 'lucide-react';
import { OrderRecord, OrderStatus } from '../types';

interface OrderTrackerModalProps {
  order: OrderRecord | null;
  isOpen: boolean;
  onClose: () => void;
}

const STAGES: Array<{ id: OrderStatus; label: string; sub: string }> = [
  { id: 'confirmed', label: 'Order Confirmed', sub: 'Kitchen accepted your order' },
  { id: 'preparing', label: 'Chef Preparing', sub: 'Freshly cooked & packed hot' },
  { id: 'picked_up', label: 'Rider Picked Up', sub: 'Out on the fastest route' },
  { id: 'arriving', label: 'Arriving Soon', sub: 'Approaching your doorstep' },
  { id: 'delivered', label: 'Delivered', sub: 'Enjoy your meal!' },
];

export const OrderTrackerModal: React.FC<OrderTrackerModalProps> = ({
  order,
  isOpen,
  onClose,
}) => {
  if (!isOpen || !order) return null;

  const currentIndex = STAGES.findIndex((s) => s.id === order.status);
  const progressPct = Math.round(((currentIndex + 1) / STAGES.length) * 100);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-xl overflow-hidden rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl">
        {/* Top Gradient Header */}
        <div className="bg-gradient-to-r from-zinc-900 via-zinc-900 to-orange-950 p-6 text-white">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                  LIVE ORDER #{order.id}
                </span>
                {order.placedByAgent && (
                  <span className="flex items-center gap-1 rounded-full bg-orange-500/25 px-2.5 py-0.5 text-xs font-bold text-orange-200">
                    <Bot className="h-3 w-3" /> Ordered by ZestAgent
                  </span>
                )}
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold">
                {order.status === 'delivered'
                  ? 'Order Delivered! Enjoy 🎉'
                  : `Arriving in ${order.etaMins} mins`}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-300">
                Delivering to {order.address.label} • {order.address.line1}
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-full bg-white/10 p-2 text-white hover:bg-white/20 transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Animated Route Map */}
          <div className="mt-5 relative rounded-2xl bg-zinc-800/70 border border-white/10 p-4 overflow-hidden">
            <div className="flex items-center justify-between text-xs text-zinc-300 mb-3">
              <span className="flex items-center gap-1.5">
                <ChefHat className="h-4 w-4 text-orange-400" /> Kitchen
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-emerald-400" /> {order.address.label}
              </span>
            </div>
            <div className="relative h-2.5 w-full rounded-full bg-zinc-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-400 transition-all duration-700"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div
              className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-orange-300 transition-all"
            >
              <Navigation className="h-3.5 w-3.5" />
              {STAGES[currentIndex]?.sub}
            </div>
          </div>
        </div>

        {/* Stages Stepper */}
        <div className="p-6 space-y-5 max-h-[55vh] overflow-y-auto">
          <div className="space-y-3">
            {STAGES.map((stage, idx) => {
              const done = idx <= currentIndex;
              const active = idx === currentIndex;
              return (
                <div key={stage.id} className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition ${
                      done
                        ? 'bg-emerald-500 text-white'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'
                    } ${active ? 'ring-4 ring-emerald-500/20' : ''}`}
                  >
                    {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                  </div>
                  <div className="flex-1">
                    <div
                      className={`text-sm font-bold ${
                        done ? 'text-zinc-900 dark:text-white' : 'text-zinc-400'
                      }`}
                    >
                      {stage.label}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">{stage.sub}</div>
                  </div>
                  {active && order.status !== 'delivered' && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-orange-500">
                      <Clock className="h-3.5 w-3.5" /> Live
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Rider Card */}
          <div className="flex items-center justify-between rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500/15 text-xl">
                🛵
              </div>
              <div>
                <div className="text-sm font-bold text-zinc-900 dark:text-white">
                  {order.riderName}
                </div>
                <div className="text-xs text-zinc-500">Delivery Partner • 4.9★ Rated</div>
              </div>
            </div>
            <a
              href={`tel:${order.riderPhone}`}
              onClick={(e) => e.preventDefault()}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-600 dark:text-emerald-400"
            >
              <Phone className="h-3.5 w-3.5" /> Call
            </a>
          </div>

          {/* Items Summary */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 text-xs space-y-1.5">
            <div className="font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Order Summary ({order.paymentMethod.toUpperCase()})
            </div>
            {order.items.map((ci) => (
              <div key={ci.cartItemId} className="flex justify-between text-zinc-700 dark:text-zinc-300">
                <span>
                  {ci.quantity}× {ci.item.name}
                </span>
                <span className="font-semibold tabular-nums">
                  ₹{(ci.item.price + ci.selectedAddons.reduce((s, a) => s + a.price, 0)) * ci.quantity}
                </span>
              </div>
            ))}
            <div className="flex justify-between border-t border-zinc-200 dark:border-zinc-800 pt-2 mt-2 text-sm font-bold text-zinc-900 dark:text-white">
              <span>Total Paid</span>
              <span className="tabular-nums">₹{order.total}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
