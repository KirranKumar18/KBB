# KB Beverages web layout

The web workspace uses the existing blue, white and teal identity with Manrope headings. It keeps the overview short and puts tasks in the feature directory. Forms retain the same validation, database queries and role restrictions as the app.

## Platform selection

Expo resolves `AppNavigator.web.tsx` and the `.web.tsx` screens when building for browsers. Android and iOS continue to resolve the original navigator and screens. Web CSS is imported only through the web navigator.

The new web screens cover the overview, feature directory, inventory and product sales report. A web record component lays out purchases, sales and audit entries in columns. Other feature screens share the web workspace and constrain forms to a readable width.

## Responsive behavior

- Desktop uses a persistent sidebar and a two-column overview. Content is capped at 1440 pixels including its padding.
- At 1200 pixels the sidebar narrows and feature groups use two columns.
- At 900 pixels navigation moves into a menu drawer. Escape closes it, focus returns to the menu button, and the page behind it is inert while open.
- At 650 pixels the overview and feature groups use one column. Inventory and report tables become labeled rows.
- Form pages are capped at 800 pixels. Their original internal width limits continue to apply.

Web routes have URLs and support browser Back and Forward. The existing Vercel configuration already rewrites page requests to `index.html` and supplies the isolation headers needed by SQLite on web.

## Verification

Verified the preview at 320, 375, 768, 1024 and 1440 pixels. Checked navigation, inventory and feature search, empty results, light and dark themes, drawer Escape/focus behavior, browser Back/Forward and manager feature restrictions. Checked narrow-browser forms, operations log, monthly reports, collections and storage for page overflow.

TypeScript and Expo web export pass. Browser checks use a separate local preview origin with a local-only backend URL, so live cloud data is not used. Native source files are unchanged by this work. Physical device behavior was not retested for these web-only changes.
