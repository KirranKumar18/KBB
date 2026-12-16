# Phone and web layouts

Expo resolves `Screen.web.tsx` for the browser and `Screen.tsx` for Android/iOS. The web overrides added in this change preserve the previous form, sign-in, settings, planning and record layouts. Web navigation, CSS and receipt previews are unchanged.

The phone workspace uses Home, Stock, Sales, Convert and More navigation. Forms hide that navigation while entering data. Back returns to All features, and Back from All features returns to Home. Feature search and expandable categories keep the full feature list accessible.

Phone purchase, sale and conversion forms use `components/mobile-form.tsx`: scrollable fields, 48–54 point controls, a footer action above the keyboard and a collapsible bill summary. Purchase inputs start blank instead of displaying sample amounts. Native Android keyboard behavior is set to resize.

The native production planner separates new plans from saved plans. The underlying SQLite queries, Supabase mutation services, realtime subscription, role checks and demo login are shared with web. Demo changes remain local.

When changing transaction behavior, update both platform screen controllers or extract the behavior into a shared hook/service. Keep web layout changes in the `.web.tsx` overrides and phone presentation changes in native files.

Device interaction testing is left to the owner. TypeScript and Metro exports provide compile/build validation only.
