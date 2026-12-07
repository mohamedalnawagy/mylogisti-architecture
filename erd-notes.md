# Complete ERD: source and coverage

The **Data relationships** destination now opens a source-based entity relationship diagram. Its dataset is [erd-data.json](erd-data.json), embedded in [index.html](index.html). [erd_extract.py](erd_extract.py) reads Laravel migration declarations and model relation methods during the normal [build.py](build.py) refresh. It does not connect to the application database.

## Coverage

The analyzed source declares **56 migration tables**, **59 database foreign keys**, and **96 ORM relation methods** across **39 mapped models**. The first ERD screen groups all 56 tables into nine areas so it fits without zooming or vertical scrolling. Opening an area shows **every table in that area**. Search moves directly to any table. A **Related areas** card exposes every cross-area link, with source references. The diagram groups repeated foreign keys between the same two tables into one visible line; opening that line shows each underlying field and source reference. The full field list, types, nullability, primary keys, unique/index declarations, and migration references are available in each table dialog.

Eleven tables have no incoming or outgoing explicit foreign key in the indexed migrations. That does not mean they are unused or isolated at application level. For example, model relations can connect records without a database constraint. The diagram distinguishes:

- **Solid arrow:** a migration declares a foreign key. The arrow points from the child table to the referenced table.
- **Dashed line:** a model declares a relation between mapped tables, but no matching foreign-key pair was found in the indexed migrations. A model method is verified source evidence; a database constraint is not implied.
- **Dotted line:** a model declares a polymorphic relation whose runtime target cannot be resolved from the declaration alone.
- **No line:** no supported relationship was extracted. Matching field names alone do not create an ERD link.

The extractor now reads both single-line and multi-line foreign-key declarations. The latter adds `contact_inquiry_replies.contact_inquiry_id → contact_inquiries.id` and `contact_inquiry_replies.user_id → users.id`, both with migration evidence. The diagram does not claim a live schema. Migrations may not have been applied, may have been altered outside this repository, or may depend on runtime database settings. Polymorphic relations and many-to-many methods are recorded as ORM declarations; their exact runtime targets or pivot behavior require a separate implementation review. Source-derived cardinality uses the declared FK field's uniqueness and nullability; it does not prove every business-level association.

## Verification

[verify-erd.mjs](verify-erd.mjs) opened the self-contained HTML with `file://` in Chrome at 1440 × 1000 and 390 × 844 CSS pixels. It checked whole-graph fit across the overview, all business areas, flows, a component, checks, background work, and lifecycles on desktop and mobile. It checked that every table and declared FK is reachable in its area graph, along with area navigation, table search, columns, relationship evidence, camera preservation, mobile controls, dark mode, and console exceptions. The [ERD screenshot index](erd-screenshot-index.md) links twelve full-resolution captures.
