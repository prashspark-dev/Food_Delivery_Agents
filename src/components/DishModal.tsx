import React, { useState } from 'react';
import { Clock, Flame, Minus, Plus, Star, X } from 'lucide-react';
import { AddonOption, MenuItem } from '../types';
import { DishArtwork } from './DishArtwork';

interface DishModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onAdd: (item: MenuItem, qty: number, addons: AddonOption[], instructions: string) => void;
}

export const DishModal: React.FC<DishModalProps> = ({ item, onClose, onAdd }) => {
  const [qty, setQty] = useState(1);
  const [selectedAddons, setSelectedAddons] = useState<AddonOption[]>([]);
  const [instructions, setInstructions] = useState('');

  if (!item) return null;

  const toggleAddon = (addon: AddonOption) => {
    setSelectedAddons((prev) =>
      prev.some((a) => a.id === addon.id)
        ? prev.filter((a) => a.id !== addon.id)
        : [...prev, addon]
    );
  };

  const addonTotal = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const grandTotal = (item.price + addonTotal) * qty;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white dark:bg-zinc-900 shadow-2xl border border-zinc-200 dark:border-zinc-800">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 dark:bg-zinc-900/90 text-zinc-700 dark:text-zinc-200 shadow-md backdrop-blur hover:scale-105 transition"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="h-56 w-full overflow-hidden">
          <DishArtwork
            src={item.image}
            alt={item.name}
            category={item.category}
            className="h-full w-full"
          />
        </div>

        <div className="max-h-[65vh] overflow-y-auto p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-sm border ${
                    item.isVeg ? 'border-emerald-600' : 'border-rose-600'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      item.isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                    }`}
                  />
                </span>
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {item.restaurantName}
                </span>
              </div>
              <div className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-bold text-amber-600 dark:text-amber-400">
                <Star className="h-3.5 w-3.5 fill-current" />
                {item.rating}
              </div>
            </div>

            <h3 className="mt-2 font-display text-2xl font-bold text-zinc-900 dark:text-white">
              {item.name}
            </h3>
            <p className="text-xs font-medium text-orange-600 dark:text-orange-400">
              {item.nameHi}
            </p>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {item.description}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {item.prepMins} mins
              </span>
              <span className="flex items-center gap-1">
                <Flame className="h-3.5 w-3.5 text-orange-500" /> {item.spiceLevel} spice
              </span>
              <span>{item.calories} kcal</span>
            </div>
          </div>

          {item.addons.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2.5">
                Customize Add-ons
              </h4>
              <div className="space-y-2">
                {item.addons.map((addon) => {
                  const checked = selectedAddons.some((a) => a.id === addon.id);
                  return (
                    <label
                      key={addon.id}
                      onClick={() => toggleAddon(addon)}
                      className={`flex cursor-pointer items-center justify-between rounded-2xl border px-4 py-2.5 transition ${
                        checked
                          ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-500/10'
                          : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                          {addon.name}
                        </div>
                        <div className="text-xs text-zinc-400">{addon.nameHi}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
                          +₹{addon.price}
                        </span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {}}
                          className="h-4 w-4 accent-orange-500"
                        />
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-zinc-400 block mb-1.5">
              Cooking Instructions (Optional)
            </label>
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g., Less spicy, extra crispy, no onions..."
              className="w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm text-zinc-900 dark:text-white focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 px-6 py-4">
          <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 py-1.5">
            <button
              onClick={() => setQty(Math.max(1, qty - 1))}
              className="rounded-xl p-1.5 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-6 text-center font-bold tabular-nums text-zinc-900 dark:text-white">
              {qty}
            </span>
            <button
              onClick={() => setQty(qty + 1)}
              className="rounded-xl p-1.5 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <button
            onClick={() => {
              onAdd(item, qty, selectedAddons, instructions);
              onClose();
            }}
            className="flex-1 rounded-2xl bg-gradient-to-r from-orange-500 to-rose-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-orange-500/25 hover:opacity-95 transition"
          >
            Add Item • ₹{grandTotal}
          </button>
        </div>
      </div>
    </div>
  );
};
