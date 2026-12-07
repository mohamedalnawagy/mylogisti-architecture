# MyLogisti Architecture Explorer

Open [index.html](index.html) directly in a browser. The HTML embeds its graph data, styles, scripts, and the existing MyLogisti logo. It needs no server, CDN, or network connection.

For a complete Arabic walkthrough of every view, interaction, source reference, and coverage limit, read [USER-GUIDE.ar.md](USER-GUIDE.ar.md).

## Start exploring

- **System architecture** is the first screen. It shows a source-backed warehouse booking example with the HTTP route, controller, service, repository, model, and database table stacked as the main dependency path. Request checks and supporting work sit beside it. Click any part or arrow for its meaning and source. This is a representative path, not a rule that every endpoint follows every layer. [Architecture map notes](system-architecture-notes.md) explain its evidence and scope.
- **Business map** remains a separate destination showing the three pillars and shared capabilities.
- **Understand the system** follows six chapters across the actual actors, three business pillars, request checks, operational handoffs, records, and supporting work.
- **Follow a request** opens a searchable library with three cross-request business lifecycles and five detailed request or command traces. A lifecycle connects separate actor actions; a request trace shows one entry point and its supported success and failure paths.
- **Explore freely** opens the pillar, data relationship, background work, and request check maps. **People & roles** explains who starts and receives work. **Capabilities** lists source-backed actions by area and actor. The **Technical inventory** searches all indexed components, routes, tables, and curated capabilities.

The sidebar opens with labels on desktop. Its menu button changes only its width. **System architecture** opens the layered backend map; **Business map** opens the three-pillar map. Business areas and Request journeys expand inline. The collapsed rail shows tooltips and saves its width preference locally. Mobile navigation uses a labeled drawer. The story strip takes its own space beneath the graph, and opening a component modal preserves the graph camera and story step.

The story library leads with business lifecycles in Shipping & Transportation, Customs Clearance, and Warehousing & Storage. Their steps show the actor, action, record state, and handoff. Its searchable **Discovered actions** groups expose all 55 curated capabilities with actor and coverage status. Selecting a lifecycle step opens source evidence and related components. The webhook and scheduled commands are separate entry points. The five detailed traces retain their chapter narration, technical steps, and supported failure choices. Component dialogs lead with responsibility and show the current story context when available. **Technical details** contains every indexed method and source reference; a declaration with no reviewed execution path is labeled accordingly.

The graph supports pan, zoom, Fit, Reset, search, filters, breadcrumbs, and node dragging. Click a node or edge for details; double-click a node for its deeper explanation. Graphs fit the visible canvas on opening. The **Data relationships** view contains a complete source-based ERD index: 56 migration tables, 59 declared foreign keys, and separately marked ORM-only links. Its first screen groups the tables into nine readable areas; each area shows all its own tables and exposes cross-area links through a related-areas card. Choose an area or search a table to read it at normal size. Each table dialog lists its columns, constraints, related tables, and source lines. [ERD notes](erd-notes.md) explain evidence and limits. The method graph is an inventory of declarations, with no execution arrows. **Show all methods** reveals the complete indexed set. Light and dark preferences are saved locally. Playback illustrates documented code paths, not live traffic or measured timing.

## Reading and evidence

The first layer explains a business purpose. Component dialogs show the current story role and reviewed journeys before method inventories. Actor and capability cards keep source fields behind an expandable section. Table dialogs explain the record before listing columns and constraints. All 378 indexed components have a source-derived English summary; these summaries are orientation aids. Only the five listed request or command flows have detailed step-by-step traces. Source references and every indexed method remain available under technical details.

The reading layer is maintained in [humanize-experience.js](humanize-experience.js) and [humanize-experience.css](humanize-experience.css). Source-derived fallback summaries and reviewed overrides live in [english_copy.py](english_copy.py). When backend behavior changes, review both the generated summary and any hand-authored story text against the cited source.

## Refresh the snapshot

From the workspace root:

```powershell
python docs\architecture-explorer\build.py
```

[build.py](build.py) reads PHP source and rewrites [architecture-data.json](architecture-data.json), [discovery-matrix.json](discovery-matrix.json), [discovery-matrix.md](discovery-matrix.md), [erd-data.json](erd-data.json), and `index.html`. Presentation sources are [template.html](template.html), the CSS files, and the JavaScript files in this directory. [system-architecture.js](system-architecture.js) contains the reviewed representative dependency map; update its source references when that booking path changes. [erd_extract.py](erd_extract.py) reads migration tables, foreign keys, and model relations; [erd-experience.js](erd-experience.js) renders the ERD. [discovery_catalog.py](discovery_catalog.py) holds hand-reviewed actors, capabilities, and cross-request lifecycles; [discovery-experience.js](discovery-experience.js) renders them. [story-experience.js](story-experience.js) holds the five detailed trace narrations. [english_copy.py](english_copy.py) holds reviewed English explanations. Recheck hand-authored discovery and story metadata, route matches, and source line references after backend changes. The extractors use text patterns, not a full PHP parser.

## Coverage and evidence

This snapshot indexes 180 directly declared API routes, 14 web/auth routes, 378 components, and 56 migration tables. Fifty-five source-backed capabilities were curated across the pillars and shared work. All 180 directly declared API routes map to a capability; this is a classification, not a full trace of every action. Three cross-request lifecycles were reviewed. Five individual operations have detailed traces: warehouse browsing, warehouse booking, transport bid acceptance, a Moyasar payment webhook, and scheduled bid expiry. Business area graphs show selected components; the inventory can search or page through the complete indexes. Dynamically registered package routes are outside this index. The source commit, working-tree state, and analysis date are in the JSON metadata. [discovery-matrix.md](discovery-matrix.md) gives actor, capability, route, and story coverage. [discovery-notes.md](discovery-notes.md) records the current evidence and unresolved runtime questions; [analysis-notes.md](analysis-notes.md) is the earlier baseline review.

## Verification

Run:

```powershell
node docs\architecture-explorer\verify-logic.mjs
node docs\architecture-explorer\verify.mjs
node docs\architecture-explorer\verify-discovery.mjs
node docs\architecture-explorer\verify-erd.mjs
node docs\architecture-review\capture-navigation.mjs
node docs\architecture-review\capture-stories.mjs
```

The current [system architecture screenshots](system-architecture-screenshot-index.md), [discovery screenshots](discovery-screenshot-index.md), and [ERD screenshots](erd-screenshot-index.md) show actual desktop, tablet, and mobile states. The [story browser results](../architecture-review/story-browser-results.json) and [navigation results](../architecture-review/navigation-browser-results.json) cover the preserved interactions. These checks open `file://` in Chrome; they do not run backend requests, migrations, seeders, or jobs.

The visual refinement follows the Unslop method by Damir Sokolovsky (CC BY 4.0): [attribution](https://heydamir.design/unslop).
#   m y l o g i s t i - a r c h i t e c t u r e  
 