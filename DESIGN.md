# Prism — Design System
## Prismatic Dark

A design system for Prism — the AI chat knowledge organiser. Every decision here is grounded in the product's core metaphor: white light entering a prism and splitting into its component wavelengths. The palette, typography, and motion all express that idea without stating it literally.

---

## Color Tokens

```css
:root {
  /* Backgrounds */
  --color-bg-base:        #0A0B0F;  /* near-black with blue tint — deep space */
  --color-bg-surface:     #111318;  /* card and panel surfaces */
  --color-bg-elevated:    #181B22;  /* modals, dropdowns, tooltips */
  --color-bg-hover:       #1E2230;  /* hover states on interactive surfaces */

  /* Borders */
  --color-border-subtle:  #1E2128;  /* dividers, card outlines */
  --color-border-default: #2A2D38;  /* input outlines, visible separators */
  --color-border-strong:  #3D4150;  /* focused inputs, active states */

  /* Accent — Violet (primary) */
  --color-violet-dim:     #3D2E8F;  /* subtle backgrounds, tags */
  --color-violet:         #7C5CFC;  /* primary buttons, active states, links */
  --color-violet-bright:  #9B7FFF;  /* hover on primary button */
  --color-violet-glow:    rgba(124, 92, 252, 0.15); /* glow effects, focus rings */

  /* Accent — Teal (secondary) */
  --color-teal-dim:       #0A3D3A;  /* subtle teal backgrounds */
  --color-teal:           #00D4C8;  /* highlights, gradients, card top borders */
  --color-teal-bright:    #33DFDA;  /* hover on teal elements */
  --color-teal-glow:      rgba(0, 212, 200, 0.12); /* ambient glow */

  /* Gradient — the signature prismatic moment */
  --gradient-prism:       linear-gradient(135deg, #7C5CFC 0%, #00D4C8 100%);
  --gradient-prism-subtle: linear-gradient(135deg, rgba(124,92,252,0.2) 0%, rgba(0,212,200,0.2) 100%);
  --gradient-prism-text:  linear-gradient(90deg, #7C5CFC 0%, #00D4C8 100%);

  /* Text */
  --color-text-primary:   #FFFFFF;
  --color-text-secondary: #8B92A5;  /* supporting text, labels */
  --color-text-muted:     #4B5163;  /* placeholders, disabled */
  --color-text-inverse:   #0A0B0F;  /* text on light/accent backgrounds */

  /* Semantic */
  --color-success:        #22C55E;
  --color-warning:        #F59E0B;
  --color-error:          #EF4444;
  --color-info:           #3B82F6;

  /* Note card label colours — the spectrum */
  --color-label-violet:   #7C5CFC;
  --color-label-teal:     #00D4C8;
  --color-label-blue:     #3B82F6;
  --color-label-emerald:  #10B981;
  --color-label-amber:    #F59E0B;
  --color-label-rose:     #F43F5E;
}
```

---

## Typography

Prism uses a deliberate contrast between a humanist serif for display and a geometric sans for interface. The serif brings warmth and intelligence — the sans brings clarity and speed.

```css
/* Import in index.html <head> */
/* 
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Geist:wght@300;400;500;600;700&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">
*/

:root {
  /* Families */
  --font-display:  'DM Serif Display', Georgia, serif;
  --font-body:     'Geist', system-ui, -apple-system, sans-serif;
  --font-mono:     'Geist Mono', 'Fira Code', monospace;

  /* Scale */
  --text-xs:    0.75rem;    /* 12px — labels, badges */
  --text-sm:    0.875rem;   /* 14px — secondary text, captions */
  --text-base:  1rem;       /* 16px — body text */
  --text-lg:    1.125rem;   /* 18px — card titles */
  --text-xl:    1.25rem;    /* 20px — section subheadings */
  --text-2xl:   1.5rem;     /* 24px — section headings */
  --text-3xl:   1.875rem;   /* 30px — page headings */
  --text-4xl:   2.25rem;    /* 36px — hero on mobile */
  --text-5xl:   3rem;       /* 48px — hero on tablet */
  --text-6xl:   3.75rem;    /* 60px — hero on desktop */

  /* Leading */
  --leading-tight:  1.2;
  --leading-snug:   1.35;
  --leading-normal: 1.6;
  --leading-loose:  1.8;

  /* Tracking */
  --tracking-tight:  -0.02em;
  --tracking-normal:  0;
  --tracking-wide:    0.06em;
  --tracking-widest:  0.12em;
}
```

### Type roles

| Role | Font | Size | Weight | Usage |
|---|---|---|---|---|
| Hero display | DM Serif Display | 48–60px | 400 | Landing page H1 |
| Hero italic | DM Serif Display italic | 48–60px | 400 | Gradient word in hero |
| Section heading | DM Serif Display | 30–36px | 400 | Section titles |
| UI heading | Geist | 18–20px | 600 | Card titles, modal headers |
| Body | Geist | 16px | 400 | Paragraphs, descriptions |
| Label | Geist | 12px | 500 | Uppercase tracking-widest tags |
| Mono | Geist Mono | 13px | 400 | Character counts, code |

---

## Spacing

An 8px base grid. Every spacing value is a multiple of 4.

```css
:root {
  --space-1:   4px;
  --space-2:   8px;
  --space-3:   12px;
  --space-4:   16px;
  --space-5:   20px;
  --space-6:   24px;
  --space-8:   32px;
  --space-10:  40px;
  --space-12:  48px;
  --space-16:  64px;
  --space-20:  80px;
  --space-24:  96px;
  --space-32:  128px;
}
```

---

## Border Radius

Prism uses rounded corners — friendly but not bubbly.

```css
:root {
  --radius-sm:   6px;    /* tags, badges, small inputs */
  --radius-md:   10px;   /* buttons, inputs */
  --radius-lg:   14px;   /* cards */
  --radius-xl:   20px;   /* modals, panels */
  --radius-full: 9999px; /* pill buttons, avatars */
}
```

---

## Shadows and Glow

```css
:root {
  /* Elevation */
  --shadow-sm:  0 1px 2px rgba(0,0,0,0.4);
  --shadow-md:  0 4px 12px rgba(0,0,0,0.5);
  --shadow-lg:  0 8px 32px rgba(0,0,0,0.6);
  --shadow-xl:  0 16px 48px rgba(0,0,0,0.7);

  /* Prismatic glow — use sparingly, one element at a time */
  --glow-violet: 0 0 24px rgba(124, 92, 252, 0.35);
  --glow-teal:   0 0 24px rgba(0, 212, 200, 0.25);
  --glow-prism:  0 0 32px rgba(124, 92, 252, 0.2), 0 0 64px rgba(0, 212, 200, 0.1);
}
```

---

## Component Patterns

### Primary button — the Split button
```css
.btn-primary {
  background: var(--gradient-prism);
  color: var(--color-text-primary);
  font-family: var(--font-body);
  font-size: var(--text-base);
  font-weight: 600;
  padding: var(--space-3) var(--space-6);
  border-radius: var(--radius-full);
  border: none;
  cursor: pointer;
  transition: opacity 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
  box-shadow: var(--glow-prism);
}

.btn-primary:active {
  transform: translateY(0);
  opacity: 1;
}
```

### Ghost button
```css
.btn-ghost {
  background: transparent;
  color: var(--color-text-secondary);
  font-family: var(--font-body);
  font-size: var(--text-sm);
  font-weight: 500;
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border-default);
  cursor: pointer;
  transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}

.btn-ghost:hover {
  color: var(--color-text-primary);
  border-color: var(--color-border-strong);
  background: var(--color-bg-hover);
}
```

### Note card
```css
.note-card {
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border-subtle);
  border-radius: var(--radius-lg);
  border-top: 3px solid var(--color-violet); /* changes per label colour */
  padding: var(--space-5);
  transition: border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease;
}

.note-card:hover {
  border-color: var(--color-border-default);
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}
```

### Input / textarea
```css
.input-box {
  background: var(--color-bg-surface);
  border: 1px solid var(--color-border-default);
  border-radius: var(--radius-xl);
  color: var(--color-text-primary);
  font-family: var(--font-body);
  font-size: var(--text-base);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.input-box:focus-within {
  border-color: var(--color-violet);
  box-shadow: 0 0 0 3px var(--color-violet-glow);
  outline: none;
}
```

### Label / badge
```css
.label {
  font-family: var(--font-body);
  font-size: var(--text-xs);
  font-weight: 500;
  letter-spacing: var(--tracking-widest);
  text-transform: uppercase;
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-sm);
}
```

---

## Hero Typography

The signature moment — the gradient text on the hero headline.

```css
.hero-title {
  font-family: var(--font-display);
  font-size: clamp(var(--text-4xl), 6vw, var(--text-6xl));
  font-weight: 400;
  line-height: var(--leading-tight);
  letter-spacing: var(--tracking-tight);
  color: var(--color-text-primary);
}

.hero-title-gradient {
  background: var(--gradient-prism-text);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  font-style: italic; /* DM Serif Display italic for the gradient word */
}
```

Usage in JSX:
```jsx
<h1 className="hero-title">
  AI chats are where good ideas go to disappear.{' '}
  <span className="hero-title-gradient">Not anymore.</span>
</h1>
```

---

## Motion

All animations use `transform` and `opacity` only — GPU accelerated, never laggy.

```css
:root {
  --duration-fast:    100ms;
  --duration-default: 200ms;
  --duration-slow:    350ms;
  --duration-enter:   500ms;

  --ease-default: cubic-bezier(0.16, 1, 0.3, 1); /* snappy ease out */
  --ease-spring:  cubic-bezier(0.34, 1.56, 0.64, 1); /* slight overshoot */
  --ease-linear:  linear;
}

/* Respect reduced motion — always */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

### Card entrance animation
```css
@keyframes card-enter {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.note-card {
  animation: card-enter var(--duration-enter) var(--ease-default) both;
}

/* Stagger each card */
.note-card:nth-child(1) { animation-delay: 0ms; }
.note-card:nth-child(2) { animation-delay: 60ms; }
.note-card:nth-child(3) { animation-delay: 120ms; }
.note-card:nth-child(4) { animation-delay: 180ms; }
.note-card:nth-child(5) { animation-delay: 240ms; }
.note-card:nth-child(6) { animation-delay: 300ms; }
```

---

## Layout

```css
:root {
  --layout-max-width:     1200px;
  --layout-content-width: 760px;   /* landing page prose width */
  --layout-sidebar-width: 240px;
  --layout-nav-height:    60px;
  --layout-padding-x:     var(--space-6); /* default horizontal padding */
}

/* Responsive padding */
@media (max-width: 768px) {
  :root {
    --layout-padding-x: var(--space-4);
  }
}
```

---

## The Signature Element

**The prismatic card entrance.** When a user hits Split and notes appear, each card fades and rises into place with a staggered delay — like wavelengths of light separating as they pass through a prism. The top border of each card carries a different spectrum colour. Together the grid is the prism output made visual.

This is the one motion moment in the product. Everything else is static or micro-transition only. The entrance earns attention because everything else is quiet.

---

## What to avoid

- Never animate `background-color`, `box-shadow`, `filter`, or `width/height` — these cause repaints and lag
- Never use more than two accent colours in the same component
- Never use the gradient on more than one element per screen — it loses power if overused
- Never use `font-weight: 700` or `800` in Geist — `600` is the heaviest weight Prism uses
- Never use pure `#000000` black — always use `--color-bg-base` for backgrounds
- Never put teal and violet at equal visual weight — violet leads, teal accents

---

## Quick reference — most used values

| Token | Value | Use |
|---|---|---|
| `--color-bg-base` | `#0A0B0F` | Page background |
| `--color-bg-surface` | `#111318` | Cards, panels |
| `--color-violet` | `#7C5CFC` | Primary buttons, active states |
| `--color-teal` | `#00D4C8` | Accents, gradients, borders |
| `--gradient-prism` | violet → teal | Split button, hero text |
| `--font-display` | DM Serif Display | Hero and section headings |
| `--font-body` | Geist | All UI text |
| `--radius-lg` | `14px` | Note cards |
| `--radius-full` | `9999px` | Primary button |
| `--shadow-md` | `0 4px 12px rgba(0,0,0,0.5)` | Card hover |
