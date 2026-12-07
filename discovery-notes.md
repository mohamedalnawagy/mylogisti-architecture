# Discovery review and limits

Analyzed on 2026-12-02 against Laravel 12.47.0 and backend commit `adfde950c2d64b23aa788d0d38bb101c2957d7fb`, including the backend's existing uncommitted changes. The explorer is a static source review. Its diagrams do not show live requests, production configuration, or measured behavior. No backend code or data was changed for this work.

## What was inspected

The review read directly declared API and web routes, controllers, services, request classes, models, migrations, commands, schedule declarations, event and notification code, configuration, and representative tests. [discovery-matrix.md](discovery-matrix.md) links every curated capability to its entry points, records, components, actors, and source lines. [discovery-matrix.json](discovery-matrix.json) also records an individual status for each indexed route, component, and table.

The index contains 180 directly declared API routes, 14 web/auth routes, 378 component declarations, and 56 migration tables. All 180 API route declarations map to one of 55 curated capabilities. This mapping classifies a route; it does not trace every action. Five requests or commands have detailed execution traces. Three broader lifecycles connect separate requests and scheduled processes across Shipping & Transportation, Customs Clearance, and Warehousing & Storage.

## Actors and capabilities beyond the initial examples

The code explicitly distinguishes client, company, and administrator users. Company service profiles lead to distinct transport, clearance, and warehouse work. Public callers, an authenticated user context, the Moyasar webhook sender, and the scheduler are other entry contexts. A driver or courier is named in stored fields, but no driver login role or driver-operated endpoint was established. The discovery catalog preserves that distinction rather than presenting a driver as an application user.

The curated capabilities include operational work after commercial agreement: transport stage changes and delivery-proof review; clearance document requests, stage changes, and duty-invoice review; warehouse inbound, outbound preparation, pickup, return, and occupancy changes. Shared work includes accounts, payment events, messages, notifications, catalog administration, file uploads, and reporting. The [coverage matrix](discovery-matrix.md) gives the full source-backed list and the actor/story coverage for each pillar.

## Evidence and unresolved questions

- **Verified in source:** Direct route declarations, quoted methods, service decisions, model/migration definitions, and schedule registration have file and line references. The detailed traces follow concrete implementation paths. The cross-request lifecycles are assembled from those entry points and status changes; their arrows mean a documented business handoff, not a synchronous method call.
- **Inferred:** A data association derived only from matching field names is marked as inferred in the data view. It is not a verified foreign key. The named driver is a conceptual participant inferred from fields, not an authenticated role.
- **Unknown at runtime:** Whether the scheduler, queue worker, mail, broadcast, storage, database driver, or external integration is enabled and healthy in production. A declaration or configuration value cannot settle this.
- **Analysis gaps:** The `TransportationJobService.cancelJob` owner-mismatch branch contains a TODO and does not reject there. The surrounding request guard must be reviewed before claiming that cancellation always enforces ownership. Many indexed actions have a capability mapping but no complete branch, permission, and side-effect trace. Dynamically registered package routes are outside the direct-route count.

## How to read coverage

“Indexed” means a declaration was found. “Linked to a curated capability” means a source-reviewed classification connects that component to a business action. “Detailed request trace” means the actual implementation steps and supported branches were reviewed. “Conditional on runtime configuration” means code registers work whose production execution is not established. An unlinked component is an analysis gap, not evidence that it is unreachable. The explorer exposes the complete indexed inventory, while overview graphs deliberately show selected items so their labels remain readable.

## Verification

The self-contained `index.html` was opened with `file://` in headless Chrome at 1440 × 1000 and 390 × 844 CSS pixels. The browser checks exercised the three-pillar overview, actor and capability search, complete route inventory, the three lifecycles, two terminal alternative outcomes, a detailed request branch, mobile navigation, dark theme, a component modal, viewport and story-step preservation, and reduced-motion media emulation. The current captures are indexed in [discovery-screenshot-index.md](discovery-screenshot-index.md). No console exception occurred in that run. This is technical verification, not a study with first-time readers.
