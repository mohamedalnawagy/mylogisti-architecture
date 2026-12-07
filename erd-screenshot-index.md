# ERD screenshots

Actual Chrome viewport captures from [verify-erd.mjs](verify-erd.mjs). Desktop: 1440 × 1000 CSS pixels. Mobile: 390 × 844 CSS pixels. Device scale factor: 1. All captures open the offline [index.html](index.html) through `file://`.

| Screenshot | State | What it shows |
|---|---|---|
| [01-schema-overview-desktop.png](erd-screenshots/01-schema-overview-desktop.png) | Light, nine schema areas | The complete 56-table index fits in the canvas as grouped areas. Area links summarize source-backed relationships. |
| [02-warehouse-area-desktop.png](erd-screenshots/02-warehouse-area-desktop.png) | Light, Warehousing & Storage | All ten area tables and a boundary card for cross-area links. Primary internal foreign keys remain visible. |
| [03-table-details-desktop.png](erd-screenshots/03-table-details-desktop.png) | Light, `warehouse_bookings` overview | The table purpose and static-source coverage. |
| [04-table-columns-desktop.png](erd-screenshots/04-table-columns-desktop.png) | Light, `warehouse_bookings` columns | Field names, types, nullability, and key flags. |
| [05-foreign-key-details.png](erd-screenshots/05-foreign-key-details.png) | Light, transport bid relationship | Actual child and parent fields with migration evidence. |
| [06-transport-mobile.png](erd-screenshots/06-transport-mobile.png) | Light, Shipping & Transportation | A complete area graph in the mobile canvas, with its related-areas card. |
| [07-clearance-dark.png](erd-screenshots/07-clearance-dark.png) | Dark, Customs Clearance | Readable tables and source-backed links in the dark theme. |
| [08-cross-area-links.png](erd-screenshots/08-cross-area-links.png) | Light, warehouse related-areas dialog | Every cross-area relationship in this scope is listed with evidence. |
| [09-table-relationships.png](erd-screenshots/09-table-relationships.png) | Light, `warehouse_bookings` relationships | Incoming and outgoing declarations, including ORM-only links. |
| [10-schema-overview-mobile.png](erd-screenshots/10-schema-overview-mobile.png) | Light, nine schema areas | All areas fit without manual zoom or page scrolling. |
| [11-request-checks-mobile.png](erd-screenshots/11-request-checks-mobile.png) | Light, request checks | A compact mobile layout for the request-check inventory. |
| [12-background-work-mobile.png](erd-screenshots/12-background-work-mobile.png) | Light, background work | Delivery and scheduled-work components fit the mobile canvas. |
