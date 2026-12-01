# Zestify — Modern Food Delivery App with Autonomous Voice AI Agent

A sleek, modern food delivery web application built with **React + TypeScript + Tailwind CSS + Vite**, featuring **ZestAgent** — an autonomous bilingual (Hindi, Hinglish & English) voice and text ordering agent.

## Features

- **Autonomous Voice & Chat Agent (`ZestAgent`)**:
  - Built-in **Web Speech API** voice recognition (`hi-IN` & `en-IN`) + optional Text-to-Speech voice replies.
  - Multi-step autonomous action pipeline with live action trace (`filter_menu`, `add_to_cart`, `optimize_coupon`, `set_address`, `set_delivery_speed`, `set_payment`, `place_order`, `open_tracker`).
  - Understands natural Hindi, Hinglish, and English commands:
    - *"2 paneer tikka pizza aur 1 coke add karo aur best coupon lagao"*
    - *"Mujhe kuch teekha veg khana hai 300 ke andar dikhao"*
    - *"Order veg dinner for 2 under ₹700 and apply best coupon"*
    - *"Set address to office, express delivery, pay via UPI and place my order"*
    - *"Where is my order? Track it now"*
- **Modern Food Delivery Experience**:
  - Category carousel, restaurant filtering, Pure Veg & Spicy filters, budget caps, and sorting.
  - Dish customization modal with add-ons and cooking instructions.
  - Smart Cart drawer with automatic promo validation (`ZEST20`, `FIRST50`, `FREEDEL`), address switcher, Express/Standard delivery, and payment selection.
  - Real-time Live Order Tracker with animated route progress and stage simulation.
  - Light & Dark Mode support.

## Run Locally

```bash
npm install
npm run dev
```
