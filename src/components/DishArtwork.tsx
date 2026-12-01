import React, { useState } from 'react';
import { CategoryId } from '../types';

interface DishArtworkProps {
  src: string;
  alt: string;
  category: Exclude<CategoryId, 'all'>;
  className?: string;
}

const CATEGORY_ART: Record<
  Exclude<CategoryId, 'all'>,
  { bg: string; emoji: string; accent: string; label: string }
> = {
  pizza: {
    bg: 'from-orange-500/20 via-amber-400/20 to-rose-500/20',
    emoji: '🍕',
    accent: '#FF5A1F',
    label: 'Wood-Fired Pizza',
  },
  burgers: {
    bg: 'from-amber-500/20 via-orange-400/20 to-yellow-500/20',
    emoji: '🍔',
    accent: '#D97706',
    label: 'Gourmet Burger',
  },
  biryani: {
    bg: 'from-yellow-500/20 via-orange-500/20 to-red-500/20',
    emoji: '🍲',
    accent: '#EA580C',
    label: 'Royal Handi',
  },
  indian: {
    bg: 'from-rose-500/20 via-orange-400/20 to-amber-500/20',
    emoji: '🍛',
    accent: '#E11D48',
    label: 'Indian Classic',
  },
  south_indian: {
    bg: 'from-emerald-500/20 via-lime-400/20 to-amber-400/20',
    emoji: '🥞',
    accent: '#16A34A',
    label: 'South Indian',
  },
  asian: {
    bg: 'from-teal-500/20 via-emerald-400/20 to-cyan-500/20',
    emoji: '🍜',
    accent: '#0D9488',
    label: 'Asian Bowl',
  },
  desserts: {
    bg: 'from-pink-500/20 via-purple-400/20 to-indigo-400/20',
    emoji: '🍨',
    accent: '#DB2777',
    label: 'Sweet & Chilled',
  },
};

export const DishArtwork: React.FC<DishArtworkProps> = ({
  src,
  alt,
  category,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const art = CATEGORY_ART[category];

  if (failed || !src) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center bg-gradient-to-br ${art.bg} overflow-hidden ${className}`}
      >
        <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/25 blur-xl" />
        <div className="absolute -left-6 -bottom-6 h-24 w-24 rounded-full bg-white/20 blur-xl" />
        <span className="text-5xl drop-shadow-sm select-none" role="img" aria-label={alt}>
          {art.emoji}
        </span>
        <span className="mt-2 rounded-full bg-white/80 dark:bg-zinc-900/80 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-zinc-700 dark:text-zinc-200 backdrop-blur">
          {art.label}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};
