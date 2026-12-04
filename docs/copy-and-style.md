# Copy & Visual Style Notes

- **No middle-dot separators (`·`)**: Do not join metadata or labels with middle dots (e.g. `A · B`). Use plain commas, separate elements, or structured layout spacing instead.
- **Avoid em-dash spam (`—`)**: Keep copy direct with short sentences and plain punctuation.
- **No card-kit repetition**: Reserve rounded pills for interactive buttons/controls; keep content sections open on the drafting grid using hairlines, typographic bands, and ledgers.
- **Dark-only**: Never introduce a bright/light "flashbang" mode.
- **Colors in `oklab`**: Define all CSS and SVG colors in `oklab(...)` (and use `in oklab` for gradients and `color-mix()`). The only exception is `<meta name="theme-color">`, which stays hex for browser chrome compatibility. For very dark glows on the canvas, pair `in oklab` gradients with blur and subtle normal-blended noise dithering to prevent 8-bit banding.
- **Accent colors belong to the mechanism**: cobalt and teal are only for the cog dial, the hero gear diagram, and the focus ring. Content (labels, paths, toggles, code blocks, hover states) stays in the ink grays. If a link needs to look like a link, underline it with `decoration-line-strong`; do not tint it.
- **No decorative accent marks**: no short colored bars above headings, no colored left border on code blocks, no colored pills on disclosure toggles. Use plain text with a small chevron.
- **Concrete copy over slogans**: say what a thing does ("Keeps syncing while your devices sleep") rather than "X everywhere" or "Safe by default". Avoid stock verbs on buttons such as "Explore" and "Inspect".

## Plain words first, tech names second

Visitors were skipping the copy because every line was a stack of protocol and library names. Body text now says what a thing does for the person using it ("works with most email accounts", "uses no CPU when nothing on screen moves"). The technical names (IMAP, JMAP, Docker, licenses, repo paths) live only in the small grey meta lines and inside the install disclosures, where the people who want them will look. If a sentence only makes sense to someone who has used the tool, rewrite it or move the term to the meta line.
