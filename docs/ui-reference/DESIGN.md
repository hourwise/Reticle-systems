---
name: Reticle
colors:
  surface: '#fbf9f5'
  surface-dim: '#dbdad9'
  surface-bright: '#faf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f5f3f3'
  surface-container: '#f0eeea'
  surface-container-high: '#e9e8e7'
  surface-container-highest: '#e3e2e2'
  on-surface: '#1b1c1c'
  on-surface-variant: '#40484c'
  inverse-surface: '#303030'
  inverse-on-surface: '#f2f0f0'
  outline: '#71787c'
  outline-variant: '#c0c8cc'
  surface-tint: '#306579'
  primary: '#003342'
  on-primary: '#ffffff'
  primary-container: '#0e4b5e'
  on-primary-container: '#87bad0'
  inverse-primary: '#9acee5'
  secondary: '#5f5e5c'
  on-secondary: '#ffffff'
  secondary-container: '#e1dfdb'
  on-secondary-container: '#636360'
  tertiary: '#462800'
  on-tertiary: '#ffffff'
  tertiary-container: '#613d0f'
  on-tertiary-container: '#dca971'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#baeaff'
  primary-fixed-dim: '#9acee5'
  on-primary-fixed: '#001f29'
  on-primary-fixed-variant: '#114d60'
  secondary-fixed: '#e4e2de'
  secondary-fixed-dim: '#c8c6c3'
  on-secondary-fixed: '#1b1c1a'
  on-secondary-fixed-variant: '#474744'
  tertiary-fixed: '#ffddbb'
  tertiary-fixed-dim: '#f2bc83'
  on-tertiary-fixed: '#2b1700'
  on-tertiary-fixed-variant: '#633f11'
  background: '#faf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e3e2e2'
  accent-petrol: '#0e4b5e'
  text-ink: '#2d2e2e'
  border-stone: '#e5e3df'
  success-sage: '#7d8a7a'
  error-terracotta: '#b25d4c'
typography:
  display-typewriter:
    fontFamily: Hanken Grotesk
    fontSize: 40px
    fontWeight: '500'
    lineHeight: 52px
    letterSpacing: -0.02em
  display-typewriter-mobile:
    fontFamily: Hanken Grotesk
    fontSize: 28px
    fontWeight: '500'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Hanken Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-md:
    fontFamily: Hanken Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-mono:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
  label-caps:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.08em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 40px
  xxl: 64px
  gutter: 24px
  margin-desktop: 48px
  max-width: 1280px
---

## Brand & Style

This design system is built on the principle of "Define before you build," embodying an aesthetic of **Intelligent Precision**. It prioritizes clarity of information and structural integrity over decorative flair. The personality is calm, authoritative, and trustworthy, tailored for professional environments where high-stakes decisions require extreme focus.

The visual style is **Modern Minimalist** with an emphasis on **Information Architecture**. It rejects fleeting trends like neon gradients or "AI-glow" in favor of a stable, grounded interface that mimics the reliability of physical documents. The design uses a "warm paper" foundation to reduce eye strain and provide a sense of permanence. The emotional response is one of clarity and focus, achieved through rigid layouts, intentional whitespace, and a high-contrast, professional palette.

## Colors

The design system utilizes a strictly light-mode interface based on a warm paper aesthetic. Dark mode or black background implementations are prohibited to maintain rendering consistency.

- **Surface (#fbf9f5):** The foundational "paper" color used for the main application background.
- **Surface-Container (#f0eeea):** Used for nested sections, sidebars, and structural elements to provide subtle contrast against the main surface.
- **Accent (Petrol #0e4b5e):** The primary brand color, used for critical actions, active states, and focus indicators.
- **Text (Ink #2d2e2e):** A high-contrast graphite used for all primary reading experiences to ensure maximum legibility.
- **Borders (#e5e3df):** A neutral stone-grey for structural lines.

Functional states use muted, desaturated tones: Sage for "Accepted by user" or success states, and Terracotta for "Attention Required" or errors.

## Typography

This system uses a dual-font strategy to differentiate between human-centric interface elements and technical data.

- **Hanken Grotesk:** The primary UI typeface. It is used for all headlines, body text, and primary buttons. It provides a sharp, professional edge while remaining approachable.
- **JetBrains Mono:** Reserved exclusively for technical IDs, metadata, classification tags, and timestamps. This font signals "source material" and raw data to the user.

**The Typewriter Interaction:**
Used for the "Define" phase inquiries. 
- **Animation:** Characters must reveal quickly to simulate active generation.
- **Interaction:** Any user click or keypress during the reveal must instantly "skip" the animation and show the full text block.
- **Accessibility:** If `prefers-reduced-motion` is detected, the typewriter animation must be disabled, rendering the text instantly.

## Layout & Spacing

The layout follows a **Fixed Grid** philosophy for desktop environments to maintain optimal line lengths for reading complex technical documentation.

- **Grid Model:** 12-column grid with 24px gutters.
- **Rhythm:** An 8px linear scale (using the 4px base unit) governs all internal component spacing and padding.
- **Desktop:** Primary content is centered within a 1280px max-width container. Navigation is typically fixed to the left, while the right-hand panel is reserved for the "Evidence" inspector.
- **Mobile:** Transition to a fluid single-column layout. Global margins reduce to 16px, and typography scales to `-mobile` variants to minimize vertical scrolling.

## Elevation & Depth

Hierarchy is conveyed through **Tonal Layering** and **Subtle Outlines** rather than traditional shadows.

- **Surface Levels:** The base application uses the Surface color (#fbf9f5). Cards, modals, and secondary containers use a pure white (#ffffff) background to create a subtle perceived lift.
- **Outlines:** Use 1px solid borders in Stone (#e5e3df) to define boundaries.
- **Active States:** Avoid heavy drop shadows. Indicate active or "pressed" states using a 2px interior stroke of Petrol or a subtle darkening of the border color.
- **Hover Effects:** Interactive cards should experience a slight sharpening/darkening of the border rather than a change in elevation or shadow.

## Shapes

The shape language is **Soft (0.25rem)**, emphasizing the "precision-engineered" feel of the product.

- **Standard UI:** Buttons, inputs, and selection rows use the base `rounded-sm` (2px) or `rounded` (4px) radius.
- **Modular Units:** Evidence Cards use `rounded-lg` (8px) to distinguish them as discrete, portable units of information.
- **Status Badges:** These are the only elements permitted to use a full "pill" shape, providing a visual break from the otherwise rigid, rectangular layout.

## Components

- **Buttons:** Primary buttons are solid Petrol with white text. Secondary buttons use a Stone border with Ink text. Always use `label-caps` for action text.
- **Evidence Cards:** Pure white background with a 1px Stone border. Top-right must feature a `label-mono` timestamp. Bottom-left must contain a classification tag.
- **Terminology:** 
    - Use **RECENT DECISION** instead of "Latest Commit."
    - Use **Accepted by user** instead of "Approved by Tech Lead."
- **Input Fields:** Sharp, rectangular fields with a 1px Stone border. Focus states transition the border to Petrol; do not use glows or outer rings.
- **Requirement Rows:** Horizontal items with high-contrast Ink text. Active/Selected rows are marked with a 4px Petrol left-border accent.
- **Status Badges:** Pill-shaped. Use Petrol (Active), Stone (Draft), Sage (Accepted), and Terracotta (Attention Required).
- **Typewriter Question:** Positioned at the top of the "Define" view. Uses `display-typewriter` text with a static block cursor following the last revealed character.