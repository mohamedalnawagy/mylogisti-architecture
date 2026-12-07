# System architecture map

The explorer opens with a layered map of **creating a warehouse booking**. Its main column shows a verified dependency path: `POST /api/warehouse-bookings` → `WarehouseBookingController.store()` → `WarehouseBookingService.create()` → `WarehouseBookingRepository.create()` → `WarehouseBooking` → the `warehouse_bookings` table. The left column holds API middleware, `auth:sanctum`, `StoreWarehouseBookingRequest`, and `WarehouseBookingDTO`. The right column holds the response and services used for capacity, payment, checkout, and an optional provider update.

This is an **example of the implemented architecture**, not a universal request pipeline. Some endpoints use different components, may implement work in a controller or model, or enter through a webhook or scheduled command. The arrows show source-backed dispatch, calls, and ORM mapping. They do not claim runtime tracing, timing, or that all side effects occur in the visual order. The [request journey](index.html) gives the specific execution and failure branches. The [ERD](erd-notes.md) gives schema relationships, which have a different meaning from calls.

## Evidence

| Relationship | Source |
|---|---|
| Route selects `store()` inside the protected group | `logisti-backend/routes/api.php:109, 225` |
| Laravel 12 registers API middleware | `logisti-backend/bootstrap/app.php:25` |
| `StoreWarehouseBookingRequest` checks and authorizes input | `logisti-backend/app/Http/Requests/WarehouseBooking/StoreWarehouseBookingRequest.php:7` |
| Controller builds the DTO, calls the service, and returns JSON | `logisti-backend/app/Http/Controllers/Api/WarehouseBookingController.php:141` |
| DTO converts a warehouse UUID to a database ID | `logisti-backend/app/DTOs/WarehouseBookingDTO.php:32` |
| Service checks capacity, creates the booking and pending payment, and prepares checkout inside `DB::transaction` | `logisti-backend/app/Services/WarehouseBookingService.php:91` |
| Repository calls `WarehouseBooking::create()` | `logisti-backend/app/Repositories/WarehouseBookingRepository.php:22` |
| Model explicitly maps to `warehouse_bookings` | `logisti-backend/app/Models/WarehouseBooking.php:16` |
| Interface bindings select the repository and notification implementation | `logisti-backend/app/Providers/AppServiceProvider.php:116, 190` |

The map is hand reviewed. [architecture-data.json](architecture-data.json) retains the broader component and route inventory; the map deliberately uses one path for readability. The analyzed backend commit and working-tree state are recorded in that JSON metadata. Production configuration and the live database are not verified.

## Screenshots

[Architecture screenshot index](system-architecture-screenshot-index.md) links actual offline Chrome captures at desktop and mobile sizes.
