## Documentation Boundaries

- **`AGENTS.md`**: Keep this file strictly to core rules that apply universally across ~99% of agentic runs. Do not add system-specific notes, subsystem details, or one-off learned mistakes here.
- **`docs/`**: Place technical deep dives, implementation details, system/subsystem-specific guidance, and learned mistakes under `docs/`.
- **User-facing files (e.g., `README.md`)**: Keep them warm, approachable, and easy to skim. High-level stack/framework notes are fine, but avoid dense technical details or deep dives into how specific routes or internals are implemented—put those in `docs/` instead.

## Tools & Environment

- Do not hold back from suggesting good ideas just because a tool is not currently installed.
- Never install tools on the host machine yourself without explicit direction from the user.

## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
