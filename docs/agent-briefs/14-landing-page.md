# Landing page: draft copy, CTA, and lazy video tour panel

## What to build

The landing page introduces Blueprint Personal Finance in a plain-spoken, trustworthy voice. The Start planning CTA opens setup for a new user or the dashboard for a returning one. A video tour panel loads one external embed only when clicked and never autoplays. Feature and reason sections use draft copy that can be replaced without changing the page structure.

## Acceptance criteria

- [ ] The hero shows the product name, a short value statement, and a Start planning CTA.
- [ ] With no saved profile, the CTA opens guided setup. With a saved profile, it opens the dashboard.
- [ ] The video tour section shows a styled “tour coming soon” panel until a URL is supplied.
- [ ] The panel accepts one external embed URL and mounts the iframe only after a click.
- [ ] The video never autoplays and makes no external request before the click.
- [ ] Feature and reasons-to-use sections render draft copy from a content module, so copy can change without changing layout.
- [ ] The page is responsive on desktop and mobile and keyboard accessible.
- [ ] The landing page renders without requiring a snapshot.
- [ ] Neobrutalist visual treatment is consistent with the rest of the app.

## Implementation notes

- Keep the page in `src/views/landing/`, with copy in a dedicated content module. Do not scatter strings through layout components.
- Use Neobrutalism `Card`, `Button`, `Badge`, `Marquee` or `Accordion`, and `Aspect Ratio` (or a Tailwind aspect wrapper) for the video panel.
- The video panel is a click-to-load card. Render a poster/placeholder first, then the iframe with `loading="lazy"` and no `autoplay`. Sanitise or validate the URL to an expected embed origin if one is configured.
- The CTA decision reads whether a valid saved snapshot exists. Reuse the storage loader; do not duplicate the profile-existence check in the page.
- Keep the page usable without JavaScript-only hover states.
- Do not add tracking, analytics, or third-party scripts.

## Test plan

- CTA routes to setup when no snapshot exists and to the dashboard when one does.
- No iframe is present before the video panel is clicked; it is present after.
- The iframe has no autoplay parameter.
- Copy renders from the content module.
- Keyboard focus reaches the CTA and video control.
- Landing renders with an empty store.

## Out of scope

- Final marketing copy and the real tour video.
- Finance explainers (ticket 15).
- Any backend or CMS.
