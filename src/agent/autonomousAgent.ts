import { MENU_ITEMS, PROMO_CODES, SAVED_ADDRESSES } from '../data/menuData';
import {
  AgentActionStep,
  AppActions,
  CartItem,
  CategoryId,
  MenuItem,
  OrderRecord,
  SpiceLevel,
} from '../types';

export interface AgentContextSnapshot {
  cart: CartItem[];
  cartSubtotal: number;
  appliedCoupon: string | null;
  activeOrder: OrderRecord | null;
  orderHistory: OrderRecord[];
  autoCheckout: boolean;
  vegOnly: boolean;
}

export interface AgentExecutionPlan {
  reply: string;
  steps: AgentActionStep[];
  matchedItems?: MenuItem[];
  runActions: () => Promise<void>;
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  ek: 1,
  एक: 1,
  two: 2,
  double: 2,
  do: 2,
  दो: 2,
  three: 3,
  triple: 3,
  teen: 3,
  तीन: 3,
  four: 4,
  char: 4,
  chaar: 4,
  चार: 4,
  five: 5,
  paanch: 5,
  panch: 5,
  पांच: 5,
  पाँच: 5,
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[₹,?!.।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectLanguageHint(raw: string): 'hi' | 'en' {
  const hasDevanagari = /[\u0900-\u097F]/.test(raw);
  const hinglishMarkers = /\b(karo|kardo|kar do|lagao|laga do|bhejo|khana|chahiye|mujhe|mera|meri|aur|dikhao|hatao|saaf|khaali|mangwa|teekha|meetha|sasta|andar|kitna|kahan|pahuncha)\b/i;
  if (hasDevanagari || hinglishMarkers.test(raw)) return 'hi';
  return 'en';
}

function extractBudget(norm: string): number | null {
  const patterns = [
    /(?:under|below|less than|within|max|budget|upto|up to)\s*(?:rs\.?|inr|rupees?)?\s*(\d{2,4})/,
    /(\d{2,4})\s*(?:ke andar|ke niche|se kam|rupees|rs|inr|mein|me)/,
    /under\s*(\d{2,4})/,
  ];
  for (const p of patterns) {
    const m = norm.match(p);
    if (m && m[1]) {
      return parseInt(m[1], 10);
    }
  }
  return null;
}

function extractQuantityBefore(segment: string): number {
  const digitMatch = segment.match(/\b(\d{1,2})\b/);
  if (digitMatch) {
    const n = parseInt(digitMatch[1], 10);
    if (n >= 1 && n <= 15) return n;
  }
  const tokens = segment.split(' ');
  for (const t of tokens) {
    if (NUMBER_WORDS[t]) return NUMBER_WORDS[t];
  }
  return 1;
}

function scoreMenuItem(item: MenuItem, query: string): number {
  const q = normalize(query);
  if (!q) return 0;

  let score = 0;
  const nameLower = item.name.toLowerCase();
  const nameHiLower = item.nameHi.toLowerCase();

  if (nameLower === q || nameHiLower === q) score += 100;
  if (nameLower.includes(q) || nameHiLower.includes(q)) score += 60;

  for (const alias of item.aliases) {
    const a = alias.toLowerCase();
    if (q === a) score += 90;
    else if (q.includes(a)) score += 55 + a.length;
    else if (a.includes(q) && q.length >= 3) score += 35;
  }

  // Token overlap
  const qTokens = q.split(' ').filter((w) => w.length >= 3);
  for (const token of qTokens) {
    if (
      ['order', 'add', 'want', 'give', 'please', 'karo', 'kardo', 'chahiye', 'mangwa', 'food', 'eat', 'khana', 'something', 'kuch'].includes(
        token
      )
    ) {
      continue;
    }
    if (nameLower.includes(token)) score += 22;
    if (item.description.toLowerCase().includes(token)) score += 8;
    if (item.category.replace('_', ' ').includes(token)) score += 15;
    if (item.tags.some((t) => t.toLowerCase().includes(token))) score += 12;
  }

  return score;
}

function findBestCoupon(subtotal: number) {
  let best: { code: string; savings: number; title: string } | null = null;
  for (const promo of PROMO_CODES) {
    if (subtotal < promo.minOrder) continue;
    let savings = 0;
    if (promo.discountType === 'percent') {
      savings = Math.min(Math.round((subtotal * promo.value) / 100), promo.maxDiscount ?? 999);
    } else if (promo.discountType === 'flat') {
      savings = promo.value;
    } else if (promo.discountType === 'free_delivery') {
      savings = promo.value;
    }
    if (!best || savings > best.savings) {
      best = { code: promo.code, savings, title: promo.title };
    }
  }
  return best;
}

function delay(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

export function buildAgentPlan(
  rawInput: string,
  ctx: AgentContextSnapshot,
  actions: AppActions
): AgentExecutionPlan {
  const norm = normalize(rawInput);
  const lang = detectLanguageHint(rawInput);
  const steps: AgentActionStep[] = [];
  const tasks: Array<() => void> = [];

  const pushStep = (tool: string, label: string, detail: string, fn?: () => void) => {
    steps.push({
      id: `step-${steps.length + 1}-${Date.now()}`,
      tool,
      label,
      detail,
      status: 'running',
    });
    if (fn) tasks.push(fn);
  };

  // 1. Theme commands
  if (/\b(dark mode|dark theme|night mode)\b|डार्क मोड/i.test(rawInput)) {
    const turnOff = /\b(off|disable|light)\b|बंद/i.test(rawInput);
    pushStep(
      'set_theme',
      turnOff ? 'Switch to Light Mode' : 'Enable Dark Mode',
      'Updating app appearance',
      () => actions.setDarkMode(!turnOff)
    );
    return {
      reply:
        lang === 'hi'
          ? turnOff
            ? 'लाइट मोड ऑन कर दिया गया है।'
            : 'डार्क मोड चालू कर दिया गया है।'
          : turnOff
          ? 'Switched the app to Light Mode.'
          : 'Dark Mode is now enabled.',
      steps,
      runActions: async () => {
        for (const t of tasks) {
          await delay(180);
          t();
        }
      },
    };
  }

  if (/\b(light mode|light theme)\b|लाइट मोड/i.test(rawInput)) {
    pushStep('set_theme', 'Switch to Light Mode', 'Updating app appearance', () => actions.setDarkMode(false));
    return {
      reply: lang === 'hi' ? 'लाइट मोड चालू कर दिया गया है।' : 'Switched to Light Mode.',
      steps,
      runActions: async () => {
        for (const t of tasks) {
          await delay(180);
          t();
        }
      },
    };
  }

  // 2. Track Order
  if (
    /\b(track|where is my order|order status|rider|eta)\b|कहाँ पहुंचा|कहां पहुंचा|ऑर्डर ट्रैक|राइडर/i.test(
      rawInput
    )
  ) {
    if (ctx.activeOrder) {
      pushStep('open_tracker', 'Open Live Tracker', `Tracking #${ctx.activeOrder.id}`, () =>
        actions.openTracker(true)
      );
      return {
        reply:
          lang === 'hi'
            ? `आपका ऑर्डर #${ctx.activeOrder.id} अभी "${ctx.activeOrder.status.replace('_', ' ')}" स्टेज पर है। राइडर ${ctx.activeOrder.riderName} लगभग ${ctx.activeOrder.etaMins} मिनट में पहुँचेंगे। मैंने लाइव ट्रैकर खोल दिया है!`
            : `Order #${ctx.activeOrder.id} is currently "${ctx.activeOrder.status.replace('_', ' ')}". ${ctx.activeOrder.riderName} will arrive in ~${ctx.activeOrder.etaMins} mins. Opening live tracker now.`,
        steps,
        runActions: async () => {
          for (const t of tasks) {
            await delay(180);
            t();
          }
        },
      };
    } else {
      return {
        reply:
          lang === 'hi'
            ? 'अभी कोई एक्टिव ऑर्डर नहीं है। आप चाहें तो मुझे बोलकर नया ऑर्डर कर सकते हैं!'
            : 'You do not have an active order right now. Tell me what you are craving and I can order it for you!',
        steps: [
          {
            id: 'step-check',
            tool: 'check_orders',
            label: 'Check Active Orders',
            detail: 'No active delivery found',
            status: 'done',
          },
        ],
        runActions: async () => {},
      };
    }
  }

  // 3. Reorder Last Meal
  if (/\b(reorder|repeat last|same as last|last order)\b|पिछला ऑर्डर|दोबारा ऑर्डर/i.test(rawInput)) {
    if (ctx.orderHistory.length > 0) {
      const last = ctx.orderHistory[0];
      pushStep('reorder_last', 'Clone Previous Order', `Restoring ${last.items.length} item(s) to cart`, () => {
        actions.reorderLast();
        actions.openCart(true);
      });
      return {
        reply:
          lang === 'hi'
            ? `आपका पिछला ऑर्डर (${last.items.map((i) => i.item.name).join(', ')}) कार्ट में फिर से जोड़ दिया है!`
            : `Added your last order (${last.items.map((i) => i.item.name).join(', ')}) back into your cart and opened checkout.`,
        steps,
        runActions: async () => {
          for (const t of tasks) {
            await delay(200);
            t();
          }
        },
      };
    }
  }

  // 4. Clear Cart
  if (/\b(clear cart|empty cart|remove all|delete cart)\b|कार्ट साफ़|कार्ट खाली|सब हटाओ/i.test(rawInput)) {
    pushStep('clear_cart', 'Clear Cart', 'Removing all items from your cart', () => actions.clearCart());
    return {
      reply: lang === 'hi' ? 'आपका कार्ट पूरी तरह साफ़ कर दिया गया है।' : 'Your cart has been cleared.',
      steps,
      runActions: async () => {
        for (const t of tasks) {
          await delay(180);
          t();
        }
      },
    };
  }

  // 5. Reset Filters
  if (/\b(reset filter|show all|all items|clear filter)\b|सब दिखाओ|फ़िल्टर हटाओ/i.test(rawInput)) {
    pushStep('reset_filters', 'Reset Menu Filters', 'Showing all restaurants & dishes', () => {
      actions.setCategory('all');
      actions.setSearchQuery('');
      actions.setVegOnly(false);
      actions.setMaxPrice(null);
      actions.setSpiceFilter(null);
    });
    return {
      reply: lang === 'hi' ? 'सभी फ़िल्टर हटा दिए गए हैं, अब पूरा मेन्यू दिख रहा है।' : 'All filters cleared — showing the full menu.',
      steps,
      runActions: async () => {
        for (const t of tasks) {
          await delay(180);
          t();
        }
      },
    };
  }

  // 6. Remove specific item from cart
  if (/\b(remove|delete|hatao|hatado|निकालो|हटाओ)\b/i.test(rawInput) && !/\b(filter|फिल्टर)\b/i.test(rawInput)) {
    let bestItem: MenuItem | null = null;
    let bestScore = 0;
    for (const item of MENU_ITEMS) {
      const s = scoreMenuItem(item, norm);
      if (s > bestScore) {
        bestScore = s;
        bestItem = item;
      }
    }
    if (bestItem && bestScore >= 25) {
      const target = bestItem;
      const inCart = ctx.cart.some((c) => c.item.id === target.id);
      if (inCart) {
        pushStep('remove_from_cart', 'Remove Item', `Removing ${target.name} from cart`, () =>
          actions.removeFromCartByItemId(target.id, 1)
        );
        return {
          reply:
            lang === 'hi'
              ? `${target.name} को कार्ट से हटा दिया गया है।`
              : `Removed ${target.name} from your cart.`,
          steps,
          runActions: async () => {
            for (const t of tasks) {
              await delay(180);
              t();
            }
          },
        };
      }
    }
  }

  // Check auxiliary logistics/coupon intents that can combine with ordering OR stand alone
  const wantsCheckout =
    /\b(checkout|place order|place my order|confirm order|pay now|buy now|order now)\b|ऑर्डर कर दो|ऑर्डर कन्फर्म|चेकआउट|मंगवा दो|बुक कर दो/i.test(
      rawInput
    );
  const wantsBestCoupon =
    /\b(best coupon|apply coupon|promo|discount|offer|code)\b|कूपन|डिस्काउंट|ऑफ़र/i.test(rawInput);
  const explicitCouponMatch = rawInput.toUpperCase().match(/\b(ZEST20|FIRST50|FREEDEL)\b/);
  const wantsExpress = /\b(express|fast delivery|jaldi|जल्दी|एक्सप्रेस)\b/i.test(rawInput);
  const wantsUPI = /\b(upi|gpay|phonepe|paytm)\b|यूपीआई/i.test(rawInput);
  const wantsCOD = /\b(cod|cash on delivery|cash)\b|कैश/i.test(rawInput);
  const wantsCard = /\b(card|credit|debit)\b|कार्ड/i.test(rawInput);

  let matchedAddress = null as typeof SAVED_ADDRESSES[number] | null;
  if (/\b(office|work|ऑफिस|दफ्तर)\b/i.test(rawInput)) {
    matchedAddress = SAVED_ADDRESSES.find((a) => a.id === 'addr-office') ?? null;
  } else if (/\b(home|ghar|घर)\b/i.test(rawInput)) {
    matchedAddress = SAVED_ADDRESSES.find((a) => a.id === 'addr-home') ?? null;
  } else if (/\b(studio|gym|स्टूडियो)\b/i.test(rawInput)) {
    matchedAddress = SAVED_ADDRESSES.find((a) => a.id === 'addr-gym') ?? null;
  }

  // Parse dietary/filter constraints
  const wantsVeg = /\b(veg|vegetarian|pure veg|शाकाहारी|वेज)\b/i.test(rawInput) && !/\bnon[\s-]?veg\b/i.test(rawInput);
  const wantsVegan = /\b(vegan|वीगन|plant based)\b/i.test(rawInput);
  const wantsSpicy = /\b(spicy|hot|fiery|teekha|तीखा|स्पाइसी|चटपटा)\b/i.test(rawInput);
  const wantsHealthy = /\b(healthy|light|low cal|salad|fit|हेल्दी)\b/i.test(rawInput);
  const wantsSweet = /\b(sweet|dessert|meetha|मीठा)\b/i.test(rawInput);
  const budget = extractBudget(norm);

  // Category detection
  const categoryPatterns: Array<{ cat: CategoryId; re: RegExp }> = [
    { cat: 'pizza', re: /\b(pizza|pizzas)\b|पिज़्ज़ा|पिज्जा/i },
    { cat: 'burgers', re: /\b(burger|burgers|fries)\b|बर्गर|फ्राइज़/i },
    { cat: 'biryani', re: /\b(biryani|handi)\b|बिरयानी/i },
    { cat: 'indian', re: /\b(paneer|naan|dal|chole|kulcha|north indian)\b|पनीर|नान|दाल|छोले/i },
    { cat: 'south_indian', re: /\b(dosa|idli|vada|south indian)\b|डोसा|इडली|वड़ा/i },
    { cat: 'asian', re: /\b(noodles|hakka|manchurian|chinese|asian|tofu|poke|bowl)\b|नूडल्स|चाइनीज़|मंचूरियन/i },
    { cat: 'desserts', re: /\b(cake|dessert|coffee|coke|cola|mojito|drink|ice cream|sweet)\b|केक|कॉफ़ी|कोक|ड्रिंक|मिठाई/i },
  ];

  let detectedCategory: CategoryId | null = null;
  for (const cp of categoryPatterns) {
    if (cp.re.test(rawInput)) {
      detectedCategory = cp.cat;
      break;
    }
  }

  // 7. Try parsing specific item additions (split by 'and', 'aur', 'और', ',', '&', 'plus', 'with')
  const segments = rawInput
    .split(/\b(?:and|aur|plus|with)\b|और|,|&/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const itemsToAdd: Array<{ item: MenuItem; qty: number }> = [];
  const isSearchOnlyIntent =
    /\b(show|find|search|browse|filter|list|recommend|suggest|dikhao|batao|खोजो|दिखाओ|बताओ)\b/i.test(
      rawInput
    ) && !/\b(add|order|buy|get me|mangwa|kar do|kardo|ऑर्डर|जोड़ो|डालो)\b/i.test(rawInput);

  if (!isSearchOnlyIntent) {
    for (const seg of segments) {
      const segNorm = normalize(seg);
      // Skip segments that are purely checkout/coupon/address commands
      if (
        /^(checkout|place order|confirm|apply coupon|best coupon|express|upi|cod|cash|home|office|studio)$/i.test(
          segNorm
        )
      ) {
        continue;
      }

      let best: MenuItem | null = null;
      let bestScore = 0;

      for (const item of MENU_ITEMS) {
        if (wantsVeg && !item.isVeg) continue;
        if (wantsVegan && !item.isVegan) continue;
        const score = scoreMenuItem(item, segNorm);
        if (score > bestScore) {
          bestScore = score;
          best = item;
        }
      }

      if (best && bestScore >= 30) {
        const qty = extractQuantityBefore(segNorm);
        const existing = itemsToAdd.find((x) => x.item.id === best!.id);
        if (existing) {
          existing.qty += qty;
        } else {
          itemsToAdd.push({ item: best, qty });
        }
      }
    }
  }

  // 8. If user said "order dinner for 2 under 700" or "mujhe kuch spicy khana hai order karo" (generic craving + order verb)
  const hasOrderVerb = /\b(order|add|get me|bring|send|mangwa|kardo|kar do|lagao|ऑर्डर|मंगवा|भेजो)\b/i.test(
    rawInput
  );

  if (itemsToAdd.length === 0 && (hasOrderVerb || isSearchOnlyIntent || wantsVeg || wantsVegan || wantsSpicy || wantsHealthy || wantsSweet || budget !== null || detectedCategory !== null)) {
    let candidates = MENU_ITEMS.filter((item) => {
      if (wantsVeg && !item.isVeg) return false;
      if (wantsVegan && !item.isVegan) return false;
      if (wantsSpicy && item.spiceLevel !== 'spicy') return false;
      if (wantsHealthy && item.calories > 500 && !item.tags.includes('Healthy')) return false;
      if (wantsSweet && item.category !== 'desserts') return false;
      if (detectedCategory && detectedCategory !== 'all' && item.category !== detectedCategory) return false;
      if (budget !== null && item.price > budget) return false;
      return true;
    });

    candidates.sort((a, b) => b.rating - a.rating);

    // Apply UI filters autonomously so user sees the curated grid!
    pushStep(
      'filter_menu',
      'Curate Matching Menu',
      [
        wantsVeg ? 'Veg Only' : null,
        wantsVegan ? 'Vegan' : null,
        wantsSpicy ? 'Spicy' : null,
        budget ? `Under ₹${budget}` : null,
        detectedCategory ? `Category: ${detectedCategory}` : null,
      ]
        .filter(Boolean)
        .join(' • ') || 'Ranking top dishes',
      () => {
        if (detectedCategory) actions.setCategory(detectedCategory);
        else actions.setCategory('all');
        if (wantsVeg || wantsVegan) actions.setVegOnly(true);
        if (wantsSpicy) actions.setSpiceFilter('spicy');
        if (budget !== null) actions.setMaxPrice(budget);
        actions.setSortBy('rating');
      }
    );

    if (hasOrderVerb && candidates.length > 0) {
      // Pick up to 2 dishes fitting budget if budget is given, or top 1 dish
      const peopleMatch = rawInput.match(/\bfor\s*(\d)\b|(\d)\s*लोगों/i);
      const peopleCount = peopleMatch ? Math.min(4, parseInt(peopleMatch[1] || peopleMatch[2], 10)) : 1;

      if (budget !== null) {
        let running = 0;
        for (const c of candidates) {
          if (itemsToAdd.length >= Math.max(1, peopleCount)) break;
          if (running + c.price <= budget) {
            itemsToAdd.push({ item: c, qty: 1 });
            running += c.price;
          }
        }
        if (itemsToAdd.length === 0) {
          itemsToAdd.push({ item: candidates[0], qty: 1 });
        }
      } else {
        itemsToAdd.push({ item: candidates[0], qty: peopleCount > 1 ? peopleCount : 1 });
      }
    } else {
      // Pure discovery / recommendation response
      const top = candidates.slice(0, 4);
      const summaryNames = top.map((i) => `${i.name} (₹${i.price})`).join(', ');
      return {
        reply:
          top.length > 0
            ? lang === 'hi'
              ? `मैंने आपके लिए मेन्यू फ़िल्टर कर दिया है! टॉप विकल्प: ${summaryNames}। आप चाहें तो बोल सकते हैं "इनमें से पहला वाला ऑर्डर कर दो"।`
              : `I filtered the menu for you! Top picks: ${summaryNames}. Say "order the first one" or tap + Add anytime.`
            : lang === 'hi'
            ? 'माफ़ कीजिए, इन शर्तों के साथ कोई डिश नहीं मिली। क्या मैं बजट या फ़िल्टर थोड़ा बढ़ा दूँ?'
            : 'No dishes matched all those exact constraints. Want me to relax the budget or spice filter?',
        steps,
        matchedItems: top,
        runActions: async () => {
          for (const t of tasks) {
            await delay(180);
            t();
          }
        },
      };
    }
  }

  // Execute Item Additions
  let projectedSubtotal = ctx.cartSubtotal;
  if (itemsToAdd.length > 0) {
    for (const entry of itemsToAdd) {
      projectedSubtotal += entry.item.price * entry.qty;
      pushStep(
        'add_to_cart',
        `Add ${entry.qty}× ${entry.item.name}`,
        `₹${entry.item.price * entry.qty} • ${entry.item.restaurantName}`,
        () => actions.addToCart(entry.item, entry.qty)
      );
    }
  }

  // Execute Address / Speed / Payment updates
  if (matchedAddress) {
    const addr = matchedAddress;
    pushStep('set_address', `Set Address: ${addr.label}`, addr.line1, () =>
      actions.setAddressByIdOrLabel(addr.id)
    );
  }
  if (wantsExpress) {
    pushStep('set_delivery_speed', 'Enable Express Delivery', 'Priority 15–18 min dispatch', () =>
      actions.setDeliverySpeed('express')
    );
  }
  if (wantsUPI) {
    pushStep('set_payment', 'Select Payment: UPI', 'Instant UPI checkout ready', () =>
      actions.setPaymentMethod('upi')
    );
  } else if (wantsCOD) {
    pushStep('set_payment', 'Select Payment: Cash on Delivery', 'Pay on arrival', () =>
      actions.setPaymentMethod('cod')
    );
  } else if (wantsCard) {
    pushStep('set_payment', 'Select Payment: Card', 'Saved Visa ending 4242', () =>
      actions.setPaymentMethod('card')
    );
  }

  // Coupon handling
  let appliedPromoNote = '';
  if (explicitCouponMatch) {
    const code = explicitCouponMatch[1];
    pushStep('apply_coupon', `Apply Promo ${code}`, 'Validating discount rules', () => {
      actions.applyCoupon(code);
    });
    appliedPromoNote = code;
  } else if (wantsBestCoupon || itemsToAdd.length > 0 || wantsCheckout) {
    const best = findBestCoupon(projectedSubtotal);
    if (best && ctx.appliedCoupon !== best.code) {
      pushStep(
        'optimize_coupon',
        `Auto-Apply Best Coupon (${best.code})`,
        `Saves ₹${best.savings} • ${best.title}`,
        () => actions.applyCoupon(best.code)
      );
      appliedPromoNote = `${best.code} (-₹${best.savings})`;
    }
  }

  // Checkout / Place Order handling
  const hasCartAfterAdditions = ctx.cart.length > 0 || itemsToAdd.length > 0;
  if (wantsCheckout && hasCartAfterAdditions) {
    if (ctx.autoCheckout) {
      pushStep(
        'place_order',
        'Autonomous Checkout',
        'Confirming order & dispatching rider',
        () => {
          actions.placeOrder(true);
        }
      );
      pushStep('open_tracker', 'Launch Live Order Tracker', 'Tracking kitchen & rider ETA', () => {
        actions.openTracker(true);
      });
    } else {
      pushStep('open_cart', 'Open Checkout Review', 'Ready for your 1-tap confirmation', () => {
        actions.openCart(true);
      });
    }
  } else if (itemsToAdd.length > 0 && !wantsCheckout) {
    // Open cart briefly or keep user browsing — let's open cart if user explicitly asked to add/order
    if (/\b(cart|checkout)\b|कार्ट/i.test(rawInput)) {
      pushStep('open_cart', 'Open Cart', 'Showing updated cart summary', () => actions.openCart(true));
    }
  } else if (/\b(open cart|show cart|view cart|my cart)\b|कार्ट दिखाओ|कार्ट खोलो/i.test(rawInput)) {
    pushStep('open_cart', 'Open Cart Drawer', 'Viewing current items & bill', () => actions.openCart(true));
    return {
      reply: lang === 'hi' ? 'आपका कार्ट खोल दिया गया है।' : 'Opened your cart drawer.',
      steps,
      runActions: async () => {
        for (const t of tasks) {
          await delay(180);
          t();
        }
      },
    };
  }

  // Build natural bilingual response
  if (steps.length > 0) {
    const addedSummary = itemsToAdd.map((i) => `${i.qty}× ${i.item.name}`).join(', ');
    let replyParts: string[] = [];

    if (lang === 'hi') {
      if (addedSummary) replyParts.push(`मैंने ${addedSummary} आपके कार्ट में जोड़ दिया है`);
      if (matchedAddress) replyParts.push(`डिलीवरी पता "${matchedAddress.label}" सेट कर दिया है`);
      if (appliedPromoNote) replyParts.push(`बेस्ट कूपन ${appliedPromoNote} लागू किया है`);
      if (wantsCheckout && hasCartAfterAdditions) {
        replyParts.push(
          ctx.autoCheckout
            ? 'और आपका ऑर्डर कन्फर्म करके लाइव ट्रैकर शुरू कर दिया है! 🚀'
            : 'और चेकआउट खोल दिया है — बस "Place Order" पर टैप करें!'
        );
      } else if (!wantsCheckout && addedSummary) {
        replyParts.push('क्या मैं इसे चेकआउट कर दूँ? बस बोलें "ऑर्डर कर दो"!');
      }
    } else {
      if (addedSummary) replyParts.push(`Added ${addedSummary} to your cart`);
      if (matchedAddress) replyParts.push(`set delivery address to ${matchedAddress.label}`);
      if (appliedPromoNote) replyParts.push(`auto-applied coupon ${appliedPromoNote}`);
      if (wantsCheckout && hasCartAfterAdditions) {
        replyParts.push(
          ctx.autoCheckout
            ? 'and placed your order autonomously! Live tracking is now open. 🚀'
            : 'and opened checkout for your 1-tap confirmation!'
        );
      } else if (!wantsCheckout && addedSummary) {
        replyParts.push('Say "checkout now" whenever you want me to place the order.');
      }
    }

    return {
      reply: replyParts.join(', ').replace(/,([^,]*)$/, ' $1') || (lang === 'hi' ? 'काम पूरा हो गया!' : 'Done!'),
      steps,
      matchedItems: itemsToAdd.map((i) => i.item),
      runActions: async () => {
        for (const t of tasks) {
          await delay(220);
          t();
        }
      },
    };
  }

  // Fallback helpful conversational guidance
  return {
    reply:
      lang === 'hi'
        ? 'मैं आपका ZestAgent हूँ! आप मुझसे ऐसे बोल सकते हैं: "2 पनीर टिक्का पिज़्ज़ा और 1 कोक ऑर्डर करो", "300 के अंदर कुछ तीखा वेज दिखाओ", "बेस्ट कूपन लगाओ", या "ऑर्डर कन्फर्म करो"।'
        : 'I am ZestAgent! Try saying: "Order 2 Paneer Tikka Pizza and 1 Coke", "Find something spicy & vegan under ₹350", "Apply best coupon", or "Place my order to Office".',
    steps: [
      {
        id: 'step-help',
        tool: 'agent_ready',
        label: 'Awaiting Specific Command',
        detail: 'Supports Hindi, Hinglish & English voice/text',
        status: 'done',
      },
    ],
    runActions: async () => {},
  };
}
