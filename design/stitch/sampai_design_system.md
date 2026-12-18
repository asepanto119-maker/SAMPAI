---
name: "SAMPAI Civic-Tech Design System"
description: "High-trust Indonesian e-governance design system for SAMPAI (Sistem Pelacakan Penyaluran Bansos) in Makassar, engineered for outdoor mobile legibility and authoritative desktop monitoring."
---

## Overview

SAMPAI (Sistem Pelacakan Penyaluran Bansos) is a civic-tech e-governance platform for the Makassar Social Affairs Office (Dinsos Kota Makassar), field officers (Agen Perlinsos), and beneficiary citizens (integrated with Lontara+). The visual language is **Corporate / Modern** with high-contrast clarity: crisp hierarchy, flat pure white surfaces on a soft ice-tinted canvas, subtle 1px structural borders, and zero decorative drop shadows or neon gradients. Every interface prioritizes outdoor sunlight readability for field officers, rapid anomaly scanning for Dinsos analysts, and effortless comprehension for citizens and seniors.

## Colors

The palette anchors trust in Deep Navy (`#0B1D51`) for authoritative headers and navigation sidebars, paired with Civic Blue (`#1E5BEF`) for primary actions and active states. Backgrounds use a calm Soft Ice (`#F4F7FF`) canvas with pure white (`#FFFFFF`) cards separated by crisp 1px Ice Border (`#DCE7FF`) lines. Semantic status colors are strictly functional: Success Green (`#1FA971`) for verified deliveries, Warning Amber (`#FFC233`) for priority or delayed states, and Danger Red (`#E8453C`) with soft alert fill (`#FDECEA`) for GPS anomalies and citizen disputes.

- **Deep Navy (`#0B1D51`):** Top app bars, desktop sidebar, and authoritative headers.
- **Civic Blue (`#1E5BEF`):** Primary CTA buttons, active navigation pills, and QR scanner brackets.
- **Soft Ice (`#F4F7FF`):** Page canvas and subtle inset surfaces.
- **Card Surface (`#FFFFFF`):** Primary content containers, bottom sheets, and stat cards.
- **Semantic Status:** Success (`#1FA971`), Warning (`#FFC233`), and Danger (`#E8453C` / `#FDECEA`) paired with high-contrast text tones for WCAG AA legibility.

```yaml
colors:
  primary: "#1E5BEF"
  on-primary: "#FFFFFF"
  primary-soft: "#DCE7FF"
  on-primary-soft: "#0B1D51"
  navy: "#0B1D51"
  on-navy: "#FFFFFF"
  navy-muted: "#1D2D61"
  background: "#F4F7FF"
  on-background: "#1B2440"
  surface: "#FFFFFF"
  on-surface: "#1B2440"
  on-surface-muted: "#5B6683"
  border: "#DCE7FF"
  border-strong: "#5B6683"
  success: "#19875B"
  success-soft: "#E6F7F0"
  on-success-soft: "#005233"
  warning: "#FFC233"
  on-warning: "#261900"
  warning-soft: "#FFEFD6"
  on-warning-soft: "#5C4200"
  danger: "#D64037"
  danger-strong: "#B7211E"
  on-danger-strong: "#FFFFFF"
  danger-soft: "#FDECEA"
  on-danger-soft: "#93000A"
```

## Typography

SAMPAI pairs **Plus Jakarta Sans** for crisp geometric headings and KPI metrics with **Inter** for highly legible body copy, labels, and tables, and **JetBrains Mono** for package tracking codes (e.g., `PKT-7F3K-21`), GPS coordinates, and WITA timestamps. Numerical figures use `tabular-nums` so percentages and timestamps align cleanly across cards and tables.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.1px
  mono-lg:
    fontFamily: "JetBrains Mono"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile screens (PWA Petugas and Halaman Warga) use a single-column fluid layout sized for `390px` viewports with `16px` horizontal page padding and `12px`–`16px` vertical gaps between cards. Touch targets for primary field-officer actions maintain at least `48px`–`56px` height for one-handed outdoor tapping. Desktop screens (Dashboard Dinsos) use a fixed `240px` left navy sidebar paired with a fluid main workspace (`24px` padding, `16px`–`20px` grid gaps) on `1280px+` viewports.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
```

## Elevation & Depth

SAMPAI uses **Low-contrast outlines** rather than drop shadows. Cards sit flat on the `#F4F7FF` background with a `1px` solid `#DCE7FF` border (`border border-border`). Sticky headers (`#0B1D51`) and bottom action bars use solid opaque surfaces and `1px` top/bottom borders (`border-t border-border`) without `backdrop-blur`, heavy shadows, or gradients.

## Shapes

Corners are friendly yet structured: `8px` for buttons and inputs, `12px` for standard cards and alert banners, `16px` for bottom sheets and prominent panels, and `9999px` (full pill) for status badges, filter chips, and role tags.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate for field efficiency. Button presses and filter chip toggles respond in `100ms`, while bottom sheets and tab panels transition in `200ms` with an ease-out curve. Nothing loops decoratively except subtle status indicators where explicitly required (such as the active anomaly map cluster).

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Language:** 100% **Bahasa Indonesia** across all visible UI copy, headings, labels, badges, and buttons.
- **Tone:** Clear, trustworthy, direct, and respectful — suited for Makassar public service officers, Dinsos analysts, and everyday citizens.
- **Privacy (UU PDP):** Never display 16-digit NIK numbers. Always mask beneficiary names (e.g., `S*** (RT 03)` or `S*** (RT 03 / RW 02)`) and reinforce privacy with subtle trust notes (`QR tanpa NIK · Aman UU PDP`).
- **Formatting:** Use Indonesian decimal commas (`85,6%`), thousands dots (`1.712`), monospace package codes (`PKT-7F3K-21`), and `WITA` timestamps (`10.42 WITA`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Alert** → `@components/alert.html` — `alert-info`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
