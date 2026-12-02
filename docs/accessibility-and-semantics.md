# Accessibility & Semantic HTML Guidelines

This site treats accessibility and clean document semantics as a baseline requirement, not an afterthought.

## Avoid `<div>` Spam

Reach for native HTML landmarks and sectioning elements first. Only use `<div>` or `<span>` when no semantic element fits (for example, purely visual layout wrappers or decorative SVG containers).

| Purpose | Prefer | Avoid |
| --- | --- | --- |
| Top-level site banner | `<header>` | `<div class="header">` |
| Primary navigation | `<nav aria-label="...">` | `<div class="nav">` |
| Main page content (once per page) | `<main>` | `<div class="main">` |
| Thematic page sections | `<section aria-labelledby="...">` | `<div class="section">` |
| Self-contained project/feature cards or entries | `<article>` | `<div class="card">` |
| Complementary/tangential info | `<aside>` | `<div class="sidebar">` |
| Footer / colophon | `<footer>` | `<div class="footer">` |
| Interactive actions | `<button type="button">` | `<div onclick="...">` |
| Navigation to another URL or section anchor | `<a href="...">` | `<div onclick="location=...">` |
| Lists of items, links, or specs | `<ul>`, `<ol>`, `<dl>` | Stacked `<div>`s |
| Figures, diagrams, screenshots | `<figure>` + `<figcaption>` | `<div>` + `<p>` |

## Landmarks, Headings, and Document Outline

- Every page must have a single `<h1>` and a logical, non-skipping heading hierarchy (`h1` → `h2` → `h3`).
- Give every `<section>` an accessible name via `aria-labelledby` pointing to its heading.
- Include a visually hidden "Skip to main content" link as the first focusable element in `<body>`.
- Use `aria-current="true"` / `aria-current="location"` on the active section indicator in navigation.

## Interactive Controls & Custom Widgets (e.g. Cog Navigation)

- Decorative cogs and mechanical motifs must be hidden from assistive tech (`aria-hidden="true"`, `focusable="false"`).
- Any interactive cog/dial navigation must have full keyboard support (`Tab`, `ArrowUp`/`ArrowDown` or `ArrowLeft`/`ArrowRight`, `Home`/`End`, `Enter`/`Space`) and clear focus indicators (`:focus-visible`).
- Pair visual rotation or section switching with standard semantic anchor links (`<a href="#section-id">`) inside a `<nav>` so screen readers, keyboard users, and reduced-motion users can navigate effortlessly without needing pointer drag gestures.
- Respect `prefers-reduced-motion: reduce`: disable continuous or scroll-driven rotations and replace animated transitions with instant or minimal opacity changes.
- Respect `prefers-contrast` and maintain WCAG AA contrast (at least 4.5:1 for body text, 3:1 for large text and UI controls).
