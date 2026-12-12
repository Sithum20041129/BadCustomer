# Bad Customer — Color & Visual Design Schema

A modern, minimalist, and approachable design system built for **Bad Customer**. The palette balances high-trust neutrality (ideal for data and risk scoring) with subtle playful energy that fits the brand's personality without feeling harsh or overly punitive.

---

## 1. Core Brand & Neutral Palette ("Crisp Slate & Signal Coral")

| Role | Color Name | Hex | RGB | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Background** | Warm Alabaster | `#FAFAFA` | `rgb(250, 250, 250)` | Main page canvas; reduces glare compared to pure white. |
| **Elevated Surface** | Pure White | `#FFFFFF` | `rgb(255, 255, 255)` | Cards, search input bars, modals, and score popups. |
| **Subtle Border** | Soft Mist | `#E5E7EB` | `rgb(229, 231, 235)` | `1px` hairline borders around cards, inputs, and dividers. |
| **Primary Text** | Deep Charcoal | `#111827` | `rgb(17, 24, 39)` | Headlines, primary labels, and key metrics. |
| **Secondary Text** | Cool Slate | `#6B7280` | `rgb(107, 114, 128)` | Subheadlines, helper descriptions, and metadata. |
| **Muted Text / Icons** | Silver Gray | `#9CA3AF` | `rgb(156, 163, 175)` | Placeholders, disabled states, and subtle timestamps. |
| **Primary Brand Accent** | Electric Cobalt | `#2563EB` | `rgb(37, 99, 235)` | Primary CTAs (`Check Score`), focus rings, and active links. |
| **Primary Hover** | Royal Cobalt | `#1D4ED8` | `rgb(29, 78, 216)` | Hover state for primary buttons and interactive links. |
| **Playful Brand Pop** | Punchy Coral | `#FF5A5F` | `rgb(255, 90, 95)` | Logo mark accent, pill badges, and witty brand highlights. |

---

## 2. Semantic "Bad Percentage" Score Scale

Because **Bad Customer** communicates probability rather than a binary label, use a three-tier soft-tinted semantic scale so store owners can scan order risks effortlessly.

| Risk Tier | Percentage Range | Foreground / Gauge Hex | Soft Badge Fill Hex | Border Tint Hex | Visual Meaning |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Low Return Risk** | `0% – 25%` | `#10B981` (Emerald) | `#ECFDF5` (Mint Tint) | `#A7F3D0` | Safe to ship COD; normal buyer behavior. |
| **Moderate / Caution** | `26% – 60%` | `#F59E0B` (Warm Amber) | `#FFFBEB` (Soft Cream) | `#FDE68A` | Mixed history; consider OTP/WhatsApp verification. |
| **High Return Risk** | `61% – 100%` | `#EF4444` (Signal Rose) | `#FEF2F2` (Blush Tint) | `#FECACA` | Frequent COD refusals; recommend prepaid only. |

---

## 3. Ready-to-Use CSS Custom Properties

Copy and paste these variables directly into your global stylesheet (`globals.css` or `variables.css`):

```css
:root {
  /* Surfaces & Backgrounds */
  --bg-canvas: #FAFAFA;
  --bg-surface: #FFFFFF;
  --bg-subtle: #F3F4F6;

  /* Borders */
  --border-default: #E5E7EB;
  --border-focus: #2563EB;

  /* Typography */
  --text-primary: #111827;
  --text-secondary: #6B7280;
  --text-muted: #9CA3AF;
  --text-inverse: #FFFFFF;

  /* Brand Accents */
  --brand-primary: #2563EB;
  --brand-primary-hover: #1D4ED8;
  --brand-pop: #FF5A5F;
  --brand-pop-tint: #FFF1F2;

  /* Semantic Risk Score Colors */
  --risk-low-fg: #10B981;
  --risk-low-bg: #ECFDF5;
  --risk-low-border: #A7F3D0;

  --risk-med-fg: #F59E0B;
  --risk-med-bg: #FFFBEB;
  --risk-med-border: #FDE68A;

  --risk-high-fg: #EF4444;
  --risk-high-bg: #FEF2F2;
  --risk-high-border: #FECACA;

  /* Elevation & Radii */
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-full: 9999px;
  --shadow-card: 0 1px 3px rgba(17, 24, 39, 0.04), 0 8px 24px rgba(17, 24, 39, 0.04);
}
```

---

## 4. Typography & UI Guidelines

* **Primary UI & Headings:** `Plus Jakarta Sans` or `Inter` (Weights: `500`, `600`, `700`) — clean geometric curves keep the app friendly and legible.
* **Data, Phone Numbers & Risk Scores:** `JetBrains Mono` (with `font-variant-numeric: tabular-nums`) — ensures percentages like `12%` and `84%` align neatly in tables and score gauges.
* **The 80/15/5 Rule:**
  * **80%** Warm Alabaster (`#FAFAFA`) and Pure White (`#FFFFFF`) surfaces.
  * **15%** Deep Charcoal (`#111827`) and Cool Slate (`#6B7280`) typography.
  * **5%** Electric Cobalt (`#2563EB`), Punchy Coral (`#FF5A5F`), and semantic risk badges.