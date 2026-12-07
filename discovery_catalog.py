"""Source-anchored capability and actor curation for the offline explorer.

This is editorial analysis of the current source tree. Route reachability means a
declaration exists in the analyzed route file, not that production enables it.
"""
from __future__ import annotations

import re
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[2] / "logisti-backend"


def source(path: str, symbol: str = "", needle: str = "") -> dict:
    full = BACKEND / path
    lines = full.read_text(encoding="utf-8").splitlines()
    pattern = needle or (rf"\bfunction\s+{re.escape(symbol)}\s*\(" if symbol else "")
    line = next((i for i, text in enumerate(lines, 1) if pattern and re.search(pattern, text)), 1)
    return {"file": "logisti-backend/" + path, "line": line, "symbol": symbol}


PILLARS = [
    {"id":"transportation","name":"Shipping & Transportation","summary":"Clients post transport jobs, companies bid and carry the work, and clients review delivery evidence.","domains":["transportation"]},
    {"id":"clearance","name":"Customs Clearance","summary":"Clients request clearance, companies quote and process documents, and clients review duty invoices.","domains":["clearance"]},
    {"id":"warehousing","name":"Warehousing & Storage","summary":"Clients reserve space; companies receive, prepare, and release goods through stock movements.","domains":["warehousing","inventory"]},
]


def actor(id, name, kind, starts, sees, does, assigned_by, receives, produces, next_actor, ref):
    return dict(id=id,name=name,kind=kind,starts=starts,sees=sees,does=does,assignedBy=assigned_by,receives=receives,produces=produces,next=next_actor,ref=source(*ref))


ACTORS = [
    actor('visitor','Visitor','Public caller','Opens a public listing or content endpoint.','Public warehouse and catalog results.','Searches and reads public information.','No assignment is required.','API responses.','Search filters; no account record required.','A client may later sign in and request work.',('routes/api.php','',r"Route::get\('/warehouses'")),
    actor('client','Client','Explicit application role','Registers or signs in, then requests or reviews service work.','Own requests, bookings, jobs, movements, and permitted conversations.','Creates work, accepts offers, pays, submits documents, and reviews delivery evidence.','The user account has user_type=client and the client role is seeded.','Offers, stage updates, invoices, and notifications.','Requests, decisions, documents, and completion approval.','A service company or a payment event may act next.',('app/Models/User.php','isClient')),
    actor('signed-in','Signed-in user','Shared access context, not a separate role','Uses a route protected by auth:sanctum.','Its own profile, notifications, and permitted conversations; further scope depends on the action.','Updates its profile or reads shared account information.','Authentication succeeds for a client, company, or administrator.','Responses and notifications scoped to the account.','Profile changes, messages, or read-state changes.','Another participant may respond to later work.',('routes/api.php','','auth:sanctum')),
    actor('company','Company user','Explicit application role','Signs in with an active company and relevant service profile.','Company-scoped jobs, bookings, warehouses, and movements.','Publishes or processes service work according to its profile.','The user account has user_type=company and a company role.','Open requests, accepted work, documents, and client decisions.','Offers, status updates, inbound/outbound work, and evidence.','The client may accept, pay, or review; a scheduler may close old work.',('app/Models/User.php','isCompany')),
    actor('transport-company','Transportation company user','Company service profile','An active transport company sees posted jobs or accepted work.','Jobs and bids visible through transport queries and ownership checks.','Submits bids, advances an accepted job, and uploads proof of delivery.','A company user is linked to transportationCompany; this is not a separate login role.','New-job and accepted-bid notifications.','Bid, job stage changes, proof-of-delivery entry.','The client reviews the proof.',('app/Http/Controllers/Api/TransportationJobController.php','updateStatus')),
    actor('clearance-company','Clearance company user','Company service profile','An active clearance agent sees open requests or accepted bookings.','Scoped requests, quotations, and company bookings.','Quotes, requests documents, updates stages, and uploads a duty invoice.','A company user is linked to clearanceAgent; this is not a separate login role.','New-request and quotation-acceptance notifications.','Quotation, document request, stage update, duty invoice.','The client sends documents or reviews the invoice.',('app/Http/Controllers/Api/ClearanceBookingController.php','requestDocuments')),
    actor('warehouse-company','Warehouse company user','Company service profile','A company lists space or receives booking and stock-movement work.','Its warehouses, bookings, inbounds, and outbounds.','Manages space, records incoming stock, prepares outgoing goods, and records handover.','A company user owns warehouses through its company record; no separate role was found.','Booking and outbound requests; company-scoped work.','Warehouse listings, inbound records, outbound preparation and handover.','The client may pay or request another movement.',('app/Services/OutboundService.php','updateCompanyDetailsForUser')),
    actor('admin','Administrator','Explicit application role','Signs in to administration routes or protected operations.','Broader catalog, dashboard, report, and service records where handlers allow.','Manages catalogs, verification decisions, user status, and selected moderation actions.','The user account has user_type=admin and the admin role is seeded.','Operational and moderation data.','Approval, catalog, report, and account changes.','The affected client or company can continue its work.',('app/Models/User.php','isAdmin')),
    actor('moyasar','Moyasar','External system participant','Sends a payment event to the public webhook endpoint.','Only the event data supplied to the endpoint is visible in source.','Calls the webhook; the application matches and applies the event.','External integration, not a local user role.','Checkout or payment context sent to the gateway.','A payment event payload.','The application acknowledges and may update related work.',('routes/api.php','',r"Route::post\('/webhooks/moyasar'")),
    actor('scheduler','Scheduler','Infrastructure process','Invokes registered commands if the deployed scheduler runs.','Stored records queried by each command.','Expires bids and quotations, closes completed work, and handles warehouse reminders.','Declared in routes/console.php; production execution is unverified.','Schedule definitions.','Status updates, logs, and console counts.','Users may see changed statuses later.',('routes/console.php','','Schedule::command')),
    actor('driver','Named driver / courier','Field-level business participant','A company records a driver name, phone, or clearance documents.','No driver account view was found in the analyzed backend.','Physical collection or transport is described by company-recorded fields and statuses.','No driver assignment endpoint or driver login role was found.','The code stores driver contact or document paths.','No direct API action was established for this participant.','A company user records handover or proof; a client reviews the result.',('app/Services/OutboundService.php','updateCompanyDetails')),
]


def C(id, pillar, name, actor_id, entry, summary, components, records, states='', evidence=None, analysis='reviewed', story=''):
    return dict(id=id,pillar=pillar,name=name,actor=actor_id,entry=entry.split('|') if entry else [],summary=summary,components=components.split('|') if components else [],records=records.split('|') if records else [],states=states,extraRef=source(*evidence) if evidence else None,analysis=analysis,story=story)


CAPABILITIES = [
    # Transportation: commercial steps and the operational delivery path.
    C('transport-post','transportation','Post a transport job','client','POST /api/transportation-jobs','A client records a transport job and the service notifies active provider users.','TransportationJobController|TransportationJobService|TransportationJobRepository','transportation_jobs','new job',('app/Services/TransportationJobService.php','createJob'),'reviewed','transport-lifecycle'),
    C('transport-browse','transportation','Browse and scope transport jobs','client','GET /api/transportation-jobs|GET /api/transportation-jobs/{uuid}','Job listings and detail views are scoped by role and ownership.','TransportationJobController|TransportationJobService|TransportationJobRepository','transportation_jobs','read only',('app/Services/TransportationJobService.php','getUserJobs'),'indexed'),
    C('transport-bid','transportation','Submit and list transport bids','transport-company','POST /api/transportation-jobs/{uuid}/bids|GET /api/transportation-jobs/{uuid}/bids','A company submits an offer; the service expires its stale bid first and blocks another active bid.','TransportationBidController|TransportationBidService|TransportationBidRepository','transportation_bids|transportation_jobs','pending; expired',('app/Services/TransportationBidService.php','submitBid'),'reviewed','transport-lifecycle'),
    C('transport-decide','transportation','Accept, reject, or cancel a bid','client','POST /api/transportation-bids/{uuid}/accept|POST /api/transportation-bids/{uuid}/reject|POST /api/transportation-bids/{uuid}/cancel','The job owner accepts or rejects an offer; the company can cancel its own bid. Acceptance prepares payment and advances the job.','TransportationBidController|TransportationBidService','transportation_bids|transportation_jobs|payments','pending → accepted/rejected/cancelled',('app/Http/Controllers/Api/TransportationBidController.php','accept'),'reviewed','transport-lifecycle'),
    C('transport-stage','transportation','Advance a transport job','transport-company','PATCH /api/transportation-jobs/{uuid}/status','The company that owns the accepted bid moves the job from order_initiated to picked_up to in_transit.','TransportationJobController|TransportationJobService','transportation_jobs','order_initiated → picked_up → in_transit',('app/Services/TransportationJobService.php','advanceStage'),'reviewed','transport-lifecycle'),
    C('transport-proof','transportation','Upload and review delivery proof','transport-company','PATCH /api/transportation-jobs/{uuid}/upload-proof-of-delivery|PATCH /api/transportation-jobs/{uuid}/action-proof-of-delivery','The company uploads proof while in transit; the owning client accepts it to complete the job or rejects it back to in_transit.','TransportationJobController|TransportationJobService','transportation_jobs','in_transit → delivered → completed or in_transit',('app/Services/TransportationJobService.php','reviewProofOfDelivery'),'reviewed','transport-lifecycle'),
    C('transport-cancel','transportation','Cancel a transport job','client','POST /api/transportation-jobs/{uuid}/cancel','The cancellation method changes a non-closed job to cancelled and logs a reason. Its owner check contains a TODO and does not reject on mismatch in that method.','TransportationJobController|TransportationJobService','transportation_jobs','active → cancelled; closed rejected',('app/Services/TransportationJobService.php','cancelJob'),'gap','transport-lifecycle'),
    C('transport-maintain','transportation','Expire bids and close completed jobs','scheduler','CLI transportation-bids:expire|CLI transportation-jobs:close-completed','Scheduled commands expire pending bids past valid_until and close completed jobs after the configured period.','ExpireTransportationBids|CloseCompletedTransportationJobs','transportation_bids|transportation_jobs','pending → expired; completed → closed',('routes/console.php','','transportation-bids:expire'),'conditional','transport-lifecycle'),

    # Clearance: request, quotation, document, invoice, review, completion.
    C('clearance-request','clearance','Request customs clearance','client','POST /api/clearance-requests|GET /api/clearance-requests|GET /api/clearance-requests/{uuid}','A client creates a request and draft booking; active agents are notified of the open work.','ClearanceRequestController|ClearanceRequestService|ClearanceRequestRepository','clearance_requests|clearance_bookings','open_for_bids; draft',('app/Services/ClearanceRequestService.php','createClearanceRequest'),'reviewed','clearance-lifecycle'),
    C('clearance-quote','clearance','Submit and browse clearance quotations','clearance-company','POST /api/clearance-requests/{uuid}/quotations|GET /api/clearance-requests/{uuid}/quotations','An agent quotes an open request. Stale quotations are expired and another active quotation from that agent is rejected.','ClearanceQuotationController|ClearanceQuotationService|ClearanceQuotationRepository','clearance_quotations|clearance_requests','pending; expired',('app/Services/ClearanceQuotationService.php','submitQuotation'),'reviewed','clearance-lifecycle'),
    C('clearance-accept','clearance','Accept or cancel a clearance quotation','client','POST /api/clearance-quotations/{uuid}/accept|POST /api/clearance-quotations/{uuid}/cancel','The request owner accepts a pending or already accepted quotation; the company can cancel its own quotation. Acceptance updates the draft booking and prepares payment.','ClearanceQuotationController|ClearanceQuotationService','clearance_quotations|clearance_bookings|payments','draft → pending; quotation accepted',('app/Services/ClearanceQuotationService.php','acceptQuotation'),'reviewed','clearance-lifecycle'),
    C('clearance-booking','clearance','Create and view clearance bookings','client','POST /api/clearance-bookings|GET /api/clearance-bookings|GET /api/clearance-bookings/{uuid}','A client creates a booking with payment; list and detail responses are scoped to permitted users.','ClearanceBookingController|ClearanceBookingService','clearance_bookings|payments','pending',('app/Services/ClearanceBookingService.php','createBookingWithPayment'),'indexed','clearance-lifecycle'),
    C('clearance-stage','clearance','Change a clearance booking stage','clearance-company','PATCH /api/clearance-bookings/{uuid}/status','Company, admin, and client status actions have distinct checks. A client may only mark completed; cleared cannot be set manually.','ClearanceBookingController|ClearanceBookingWorkflowService','clearance_bookings','in_clearance; under_inspection; completed; hold; delayed',('app/Services/ClearanceBookingWorkflowService.php','checkStatusChange'),'reviewed','clearance-lifecycle'),
    C('clearance-doc-request','clearance','Request extra documents','clearance-company','PATCH /api/clearance-bookings/{uuid}/request-documents','The assigned company adds a uniquely named requested document and informs the client.','ClearanceBookingController|ClearanceBookingWorkflowService','clearance_bookings','requested document pending',('app/Services/ClearanceBookingWorkflowService.php','requestDocument'),'reviewed','clearance-lifecycle'),
    C('clearance-doc-submit','clearance','Submit requested documents','client','PATCH /api/clearance-bookings/{uuid}/submit-requested-documents','The owning client supplies a requested file. When all required files exist, the booking can move to documents_submitted.','ClearanceBookingController|ClearanceBookingWorkflowService','clearance_bookings','pending document → submitted',('app/Services/ClearanceBookingWorkflowService.php','submitDocument'),'reviewed','clearance-lifecycle'),
    C('clearance-duty-upload','clearance','Issue a customs duty invoice','clearance-company','PATCH /api/clearance-bookings/{uuid}/upload-customs-duty-invoice','The assigned company adds one pending duty invoice, moves the stage to cleared, and informs the client.','ClearanceBookingController|ClearanceBookingWorkflowService','clearance_bookings','invoice pending; stage cleared',('app/Services/ClearanceBookingWorkflowService.php','uploadDutyInvoice'),'reviewed','clearance-lifecycle'),
    C('clearance-duty-review','clearance','Accept or reject a duty invoice','client','PATCH /api/clearance-bookings/{uuid}/action-customs-duty-invoice','The owning client decides the latest pending invoice. Acceptance completes the booking; rejection returns it to under_inspection.','ClearanceBookingController|ClearanceBookingWorkflowService','clearance_bookings','pending invoice → accepted/rejected; completed or under_inspection',('app/Services/ClearanceBookingWorkflowService.php','reviewDutyInvoice'),'reviewed','clearance-lifecycle'),
    C('clearance-cancel','clearance','Cancel a clearance request','client','POST /api/clearance-requests/{uuid}/cancel','The owning client cancels a request and related records in a transaction.','ClearanceRequestController|ClearanceRequestService|ClearanceRequestRepository','clearance_requests|clearance_quotations','cancelled',('app/Services/ClearanceRequestService.php','cancel'),'reviewed','clearance-lifecycle'),
    C('clearance-maintain','clearance','Expire quotations and close completed bookings','scheduler','CLI clearance-quotations:expire|CLI clearance-bookings:close-completed','Scheduled commands expire stale pending quotations and close completed bookings after the configured period.','ExpireClearanceQuotations|CloseCompletedBookings','clearance_quotations|clearance_bookings','pending → expired; completed → closed',('routes/console.php','','clearance-quotations:expire'),'conditional','clearance-lifecycle'),

    # Warehousing includes the stock-movement domain; the component IDs stay unchanged.
    C('warehouse-discover','warehousing','Find and check warehouse space','visitor','GET /api/warehouses|GET /api/warehouses/{uuid}|GET /api/warehouses/{uuid}/check-availability','A visitor searches visible warehouses and can ask whether a requested amount of space is available.','WarehouseController|WarehouseService|WarehousePricingService','warehouses','read only',('app/Http/Controllers/Api/WarehouseController.php','index'),'reviewed','warehouse-lifecycle'),
    C('warehouse-manage','warehousing','Publish and manage warehouse space','warehouse-company','POST /api/warehouses|PUT /api/warehouses/{uuid}|PATCH /api/warehouses/{uuid}/status|GET /api/warehouses/{uuid}/my-space','A company manages its warehouse listing, status, and view of booked space.','WarehouseController|WarehouseService|WarehouseRepository','warehouses|warehouse_services','listing and status changes',('app/Http/Controllers/Api/WarehouseController.php','store'),'indexed','warehouse-lifecycle'),
    C('warehouse-book','warehousing','Reserve warehouse space','client','POST /api/warehouse-bookings|GET /api/warehouse-bookings|GET /api/warehouse-bookings/{uuid}','The service checks capacity and price, then stores a booking and pending payment in one transaction.','WarehouseBookingController|WarehouseBookingService|WarehousePricingService|WarehouseBookingRepository','warehouse_bookings|payments','booking created; payment pending',('app/Services/WarehouseBookingService.php','create'),'reviewed','warehouse-lifecycle'),
    C('warehouse-change','warehousing','Change, cancel, or extend a booking','client','PATCH /api/warehouse-bookings/{uuid}|POST /api/warehouse-bookings/{uuid}/cancel|POST /api/warehouse-bookings/extend|DELETE /api/warehouse-bookings/{uuid}','Booking actions change the stored reservation; an extension checks extra capacity, prices it, and creates a pending payment.','WarehouseBookingController|WarehouseBookingExtensionController|WarehouseBookingExtensionService','warehouse_bookings|warehouse_booking_extensions|payments','active/pending → cancelled; extension pending',('app/Services/WarehouseBookingExtensionService.php','create'),'reviewed','warehouse-lifecycle'),
    C('stock-catalog','warehousing','Manage client stock records','client','GET /api/inventories|POST /api/inventories|PUT /api/inventories/{uuid}|PATCH /api/inventories/{uuid}/status|DELETE /api/inventories/{uuid}|GET /api/warehouse-inventory','Inventory records are scoped to a client and reused by warehouse movements.','InventoryController|InventoryService|InventoryRepository','inventories|warehouse_booking_inventories','stock item status',('app/Http/Controllers/Api/InventoryController.php','store'),'indexed','warehouse-lifecycle'),
    C('inbound-receive','warehousing','Record goods arriving at a warehouse','warehouse-company','POST /api/inbounds|GET /api/inbounds|GET /api/inbounds/{uuid}','A company or admin records incoming items against a booking, checks free capacity and item ownership, then informs the client.','InboundController|InboundService|WarehouseBookingInventory','inbounds|warehouse_booking_inventories|warehouse_bookings','inbound created',('app/Services/InboundService.php','createForUser'),'reviewed','warehouse-lifecycle'),
    C('inbound-pay','warehousing','Pay an inbound charge','client','POST /api/inbounds/{uuid}/pay','The owning client starts payment for an inbound movement and the service logs the payment action.','InboundController|InboundService|Payment','inbounds|payments|warehouse_bookings','payment pending',('app/Services/InboundService.php','payForUser'),'reviewed','warehouse-lifecycle'),
    C('outbound-request','warehousing','Request goods to leave storage','client','POST /api/outbounds|GET /api/outbounds|GET /api/outbounds/{uuid}','The owning client or an admin creates an outbound request against booking inventory; the warehouse provider is notified.','OutboundController|OutboundService|Outbound','outbounds|warehouse_booking_inventories|warehouse_bookings','pending',('app/Services/OutboundService.php','createForUser'),'reviewed','warehouse-lifecycle'),
    C('outbound-prepare','warehousing','Prepare an outbound shipment','warehouse-company','PATCH /api/outbounds/{uuid}/company-details','The warehouse company records loading, shipment size, driver contact, and fees. A fee moves the outbound to pending_payment; no fee makes it ready_for_pickup.','OutboundController|OutboundService|Outbound','outbounds','pending → pending_payment or ready_for_pickup',('app/Services/OutboundService.php','updateCompanyDetails'),'reviewed','warehouse-lifecycle'),
    C('outbound-pay','warehousing','Pay an outbound charge','client','POST /api/outbounds/{uuid}/pay','The owning client requests checkout for a chargeable outbound; an existing pending invoice URL can be reused.','OutboundController|OutboundService|Payment','outbounds|payments','pending_payment; later webhook may mark ready',('app/Services/OutboundService.php','pay'),'reviewed','warehouse-lifecycle'),
    C('outbound-handover','warehousing','Record pickup or return','warehouse-company','PATCH /api/outbounds/{uuid}/status','Only ready_for_pickup outbounds can be marked picked_up or returned. Pickup releases booked space and consumes inventory through derived status.','OutboundController|OutboundService|Outbound','outbounds|warehouse_bookings|inventories','ready_for_pickup → picked_up or returned',('app/Services/OutboundService.php','updateStatus'),'reviewed','warehouse-lifecycle'),
    C('shipment-read','warehousing','Read combined inbound and outbound shipments','client','GET /api/shipments|GET /api/shipments/{uuid}','A unified read view merges inbound and outbound movements and scopes them to the caller.','ShipmentController|ShipmentReadService|WarehouseMovementScopeService','inbounds|outbounds','read only',('app/Http/Controllers/Api/ShipmentController.php','index'),'reviewed','warehouse-lifecycle'),
    C('warehouse-maintain','warehousing','Expire, close, and remind about warehouse bookings','scheduler','CLI warehouse-bookings:expire|CLI warehouse-bookings:close-completed|CLI warehouse-bookings:notify-upcoming','Daily commands update old bookings and prepare reminders if the deployed scheduler runs.','ExpireWarehouseBookings|CloseCompletedWarehouseBookings|NotifyUpcomingWarehouseBookings','warehouse_bookings','pending/active/completed transitions by command',('routes/console.php','','warehouse-bookings:expire'),'conditional','warehouse-lifecycle'),

    # Shared, administration, and configured integration work.
    C('account-auth','shared','Register and sign in','client','POST /api/auth/register|POST /api/auth/login|POST /api/auth/login/verify-otp|POST /api/auth/social-login','Account endpoints register users, verify one-time codes, and support configured social identity providers.','RegisteredUserController|OTPAuthController|SocialAuthController|AuthService|OTPService','users|email_verification_tokens','account active; token issued',('app/Models/User.php','isClient'),'indexed'),
    C('company-verification','administration','Complete and review company verification','company','POST /api/complete-profile|POST /api/complete-verification|GET /api/verification/{uuid?}|PATCH /api/verification/{uuid}/status|PATCH /api/verification/{uuid}/service-status','A company submits profile and verification data; protected actions review company and service status.','CompanyProfileController|CompanyProfileService|Company','companies|clearance_agents|transportation_companies|company_warehouse_profiles','verification and service statuses',('app/Http/Controllers/Auth/CompanyProfileController.php','updateVerificationStatus'),'indexed'),
    C('payment-webhook','shared','Apply a payment event','moyasar','POST /api/webhooks/moyasar','The webhook matches an event to stored work and delegates a payment-state update. The analyzed handler does not verify a signature.','WebhookController|MoyasarWebhookService|Payment','payments|warehouse_bookings|transportation_jobs|clearance_bookings|inbounds|outbounds','payment and related work states',('app/Services/MoyasarWebhookService.php','handle'),'reviewed'),
    C('payment-read','shared','Read payments and invoice data','client','GET /api/payments|GET /api/payments/{id}|GET /api/payments/invoice/{uuid}','Protected endpoints list payments, show one payment, and produce invoice data.','PaymentController|PaymentService|InvoiceDataService','payments','read only',('app/Http/Controllers/Api/PaymentController.php','invoice'),'indexed'),
    C('notifications','shared','Read and manage notifications','signed-in','GET /api/notifications|PATCH /api/notifications/read-all|GET /api/notifications/preferences|PUT /api/notifications/preferences','Users read their own notifications and preferences. Broadcast delivery depends on the configured driver.','NotificationController|UserNotificationService|NotificationCreated','notifications|users','read/unread; preference changes',('app/Services/UserNotificationService.php','send'),'conditional'),
    C('chat','shared','Exchange messages','signed-in','GET /api/chat|POST /api/chat|GET /api/chat/{uuid}/messages|POST /api/chat/{uuid}/messages','Authorized participants open conversations and send messages; live delivery uses the configured broadcast driver.','ChatController|ChatService|ChatMessageDelivery','conversations|messages','message saved',('app/Services/ChatMessageDelivery.php','send'),'conditional'),
    C('disputes-reviews','shared','Raise disputes and leave reviews','client','POST /api/disputes|POST /api/reviews|GET /api/reviews','Users can raise a dispute or review completed work; resolution and visibility are checked per handler.','DisputeController|DisputeService|ReviewController|ReviewService','disputes|reviews','dispute and review records',('app/Http/Controllers/Api/DisputeController.php','store'),'indexed'),
    C('reports-dashboards','administration','Read administrator dashboard and manage reports','admin','GET /api/admin/dashboard|GET /api/reports|POST /api/reports','The administrator dashboard summarizes platform work; report actions create and read stored reports.','AdminDashboardController|ReportController','reports|payments|bookings|jobs','read and report writes',('app/Http/Controllers/Api/ReportController.php','store'),'indexed'),
    C('catalog-content','administration','Manage catalogs and site content','admin','GET /api/cargo-types|POST /api/cargo-types|GET /api/ports|POST /api/ports|GET /api/cms/pages|POST /api/cms/pages','Public lists and protected writes manage service options and site content. Observer registration watches selected catalog models.','CargoTypeController|PortController|CmsController|AdminCatalogObserver','cargo_types|ports|cms_pages','catalog status/content changes',('app/Providers/AppServiceProvider.php','','AdminCatalogObserver'),'indexed'),
    C('contact-subscribers','administration','Submit a contact request or subscription','visitor','POST /api/contact-store|POST /api/subscribers','Public endpoints store a contact request or subscriber address for later administrator handling.','ContactController|SubscriberController|ContactInquiryService','contact_us|subscribers','new contact or subscriber',('app/Http/Controllers/Api/ContactController.php','store'),'indexed'),
    C('file-upload','shared','Upload or sign a file upload','visitor','POST /api/upload-image|POST /api/generate-upload-url','Public, rate-limited upload endpoints store files or issue signed upload URLs through the configured disk.','FileUploadController|FileUploadService','stored files','driver-dependent',('app/Http/Controllers/Api/FileUploadController.php','upload'),'conditional'),
]

# The rows below represent further source-backed capabilities. Their entry
# declarations are attached by the exact handler mapping below; they are not
# presented as fully traced request paths.
CAPABILITIES.extend([
    C('public-lookups','shared','Browse public company and service information','visitor','','Public endpoints expose company profiles, site pages, testimonials, and lookup lists used by service search.','CompanyController|CmsController|TestimonialController|ServiceAreaController|VehicleTypeController','companies|service_areas|vehicle_types|testimonials|cms_pages','read only',('app/Http/Controllers/Api/CompanyController.php','index'),'indexed'),
    C('account-recovery','shared','Recover account access','visitor','','One-time-code endpoints resend a code, validate it, and handle password recovery.','OTPAuthController|OTPService|AuthService','users|password_reset_tokens','code and password state',('app/Http/Controllers/Auth/OTPAuthController.php','forgotPassword'),'indexed'),
    C('session-profile','shared','Read and update a signed-in account','signed-in','','A signed-in user can view account information, change their profile or password, and sign out; a user detail view limits private fields by viewer.','AuthenticatedSessionController|UserController|UserService','users','profile and session changes',('app/Http/Controllers/Api/UserController.php','updateProfile'),'indexed'),
    C('service-areas','shared','Manage service areas','company','','Company users can add or remove their areas; administrators can manage global areas and edit status or ordering.','ServiceAreaController|ServiceAreaService','service_areas','area visibility and ownership',('app/Http/Controllers/Api/ServiceAreaController.php','store'),'indexed'),
    C('admin-contact','administration','Review contacts and subscribers','admin','','Protected handlers list contact requests and subscribers, change status, remove subscribers, and reply to a contact request.','ContactController|SubscriberController|ContactInquiryService','contact_us|subscribers','review and reply',('app/Http/Controllers/Api/ContactController.php','reply'),'indexed'),
    C('admin-notifications','administration','Broadcast an administrator notice','admin','','An administrator-only endpoint broadcasts a notification request to users through configured delivery.','NotificationController|UserNotificationService','notifications|users','notification created',('app/Http/Controllers/Api/NotificationController.php','broadcast'),'conditional'),
    C('admin-users','administration','Review users and change account status','admin','','Administrator handlers list users and change account status; user detail fields depend on the viewer.','UserController|UserService','users','account status',('app/Http/Controllers/Api/UserController.php','index'),'indexed'),
    C('client-dashboard','shared','Read a client work summary','client','','Client dashboard endpoints summarize the caller’s work across the three services.','ClientDashboardController|ClientDashboardService','transportation_jobs|clearance_bookings|warehouse_bookings','read only',('app/Http/Controllers/Api/ClientDashboardController.php','overview'),'indexed'),
    C('company-dashboard','shared','Read a company work summary','company','','Company dashboard endpoints summarize transport, clearance, or warehouse work for the signed-in company.','CompanyDashboardController|CompanyDashboardService','transportation_jobs|clearance_bookings|warehouse_bookings','read only',('app/Http/Controllers/Api/CompanyDashboardController.php','transportation'),'indexed'),
    C('admin-disputes','administration','Resolve a dispute','admin','','An administrator can resolve an open dispute with a supported resolution type; non-admin callers receive 403.','DisputeController|DisputeService','disputes','open → resolved',('app/Http/Controllers/Api/DisputeController.php','resolve'),'reviewed'),
    C('admin-review-stats','administration','Read review statistics','admin','','An administrator-only endpoint returns platform-wide review totals and trends.','ReviewController|ReviewService','reviews','read only',('app/Http/Controllers/Api/ReviewController.php','stats'),'indexed'),
    C('order-list','shared','List orders across services','signed-in','','A signed-in caller can list clearance or transportation work by type. The warehouse type currently returns an empty placeholder.','OrderController|OrderService','clearance_bookings|transportation_jobs','read only; warehouse placeholder',('app/Http/Controllers/Api/OrderController.php','index'),'reviewed'),
])

CAPABILITY_ACTORS = {
    'stock-catalog':['client','warehouse-company','admin'],
    'transport-decide':['client','transport-company'],
    'transport-proof':['transport-company','client'],
    'clearance-accept':['client','clearance-company'],
    'service-areas':['company','admin'],
    'disputes-reviews':['client','company','admin'],
    'session-profile':['client','company','admin'],
    'public-lookups':['visitor','signed-in'],
    'order-list':['client','company','admin'],
}

ROUTE_HANDLER_CAPABILITY = {
    'OTPAuthController':{'*':'account-recovery'},
    'CmsController':{'show':'public-lookups','*':'catalog-content'},
    'TestimonialController':{'index':'public-lookups','show':'public-lookups','*':'catalog-content'},
    'CompanyController':{'*':'public-lookups'},
    'ServiceAreaController':{'index':'public-lookups','*':'service-areas'},
    'VehicleTypeController':{'index':'public-lookups','*':'catalog-content'},
    'WarehouseController':{'storageTypes':'warehouse-discover'},
    'AuthenticatedSessionController':{'*':'session-profile'},
    'SubscriberController':{'*':'admin-contact'},
    'ContactController':{'*':'admin-contact'},
    'CargoTypeController':{'*':'catalog-content'},
    'PortController':{'*':'catalog-content'},
    'BankController':{'*':'catalog-content'},
    'InventoryController':{'show':'stock-catalog'},
    'NotificationController':{'broadcast':'admin-notifications','*':'notifications'},
    'UserController':{'index':'admin-users','changeStatus':'admin-users','*':'session-profile'},
    'CompanyDashboardController':{'*':'company-dashboard'},
    'ClientDashboardController':{'*':'client-dashboard'},
    'DisputeController':{'resolve':'admin-disputes'},
    'ReportController':{'*':'reports-dashboards'},
    'ReviewController':{'stats':'admin-review-stats','*':'disputes-reviews'},
    'OrderController':{'*':'order-list'},
    'ChatController':{'*':'chat'},
}


def phase(id, actor_id, title, capability, detail, state, handoff):
    return dict(id=id,actor=actor_id,title=title,capability=capability,detail=detail,state=state,handoff=handoff)


LIFECYCLES = [
    {"id":"transport-lifecycle","pillar":"transportation","title":"From transport request to delivery review","intro":"A client starts the job. A company bids, then the client decides. Later company and client requests move delivery through proof and review. These are separate entry points, not one synchronous request.","phases":[
        phase('job','client','Post a job','transport-post','The service stores a job and notifies active transport provider users.','Job created','Notifies providers'),
        phase('bid','transport-company','Submit an offer','transport-bid','The company submits a bid on an open job. Another live bid from the same company is blocked.','Bid pending','Client receives offer'),
        phase('accept','client','Choose a bid','transport-decide','The job owner accepts a pending bid; payment is prepared and the job enters order_initiated.','Bid accepted; job order_initiated','Later company request'),
        phase('stage','transport-company','Move the shipment','transport-stage','The accepted company records picked_up and then in_transit; other transitions are rejected.','Job picked_up → in_transit','Later company request'),
        phase('proof','transport-company','Upload delivery proof','transport-proof','While in_transit, the company uploads proof and the job enters delivered pending client review.','Proof pending; job delivered','Client is notified'),
        phase('review','client','Accept or reject delivery','transport-proof','Acceptance completes the job. Rejection returns it to in_transit and informs the provider.','Job completed or back in_transit','Scheduled close may follow'),
        phase('close','scheduler','Close completed work','transport-maintain','A daily command can close completed jobs after its age rule, if the deployed scheduler runs.','Completed → closed','Later reads see closed status')
    ]},
    {"id":"clearance-lifecycle","pillar":"clearance","title":"From clearance request to duty review","intro":"A client opens clearance work, a company quotes, and later requests exchange documents and duty decisions. Each action is a separate API request.","phases":[
        phase('request','client','Open a clearance request','clearance-request','The service stores an open request and draft booking and notifies active clearance agents.','Request open_for_bids; booking draft','Agents receive notice'),
        phase('quote','clearance-company','Submit a quotation','clearance-quote','An agent quotes while the request is open. An existing live quotation from that agent blocks another.','Quotation pending','Client receives offer'),
        phase('accept','client','Accept an offer','clearance-accept','The owner accepts a quotation. The booking moves to pending and its document stage depends on supplied files.','Booking pending; documents_required or documents_submitted','Company receives accepted work'),
        phase('documents','clearance-company','Ask for missing documents','clearance-doc-request','The assigned company records a requested document and notifies the client.','Requested document pending','Client receives request'),
        phase('submit','client','Supply the requested file','clearance-doc-submit','The owner submits a named file; all required files can advance the document stage.','Document submitted; possibly documents_submitted','Company can continue'),
        phase('invoice','clearance-company','Issue the duty invoice','clearance-duty-upload','The company uploads one pending duty invoice and the booking stage moves to cleared.','Duty invoice pending; stage cleared','Client receives invoice notice'),
        phase('review','client','Decide the duty invoice','clearance-duty-review','Acceptance completes the booking; rejection returns it to under_inspection.','Completed or under_inspection','Scheduled close may follow'),
        phase('close','scheduler','Close completed work','clearance-maintain','A daily command can close completed bookings after its age rule, if the scheduler runs.','Completed → closed','Later reads see closed status')
    ]},
    {"id":"warehouse-lifecycle","pillar":"warehousing","title":"From space reservation to stock handover","intro":"Warehouse work continues after a reservation. The company receives goods; the client requests release; the company prepares and records pickup or return. Payment webhooks are separate incoming requests.","phases":[
        phase('space','visitor','Find storage space','warehouse-discover','A visitor searches warehouse listings and can check requested capacity.','No record changed','Client can book'),
        phase('booking','client','Reserve space','warehouse-book','The booking service checks capacity, prices the period, and creates booking and pending payment together.','Booking created; payment pending','Provider may receive notice'),
        phase('inbound','warehouse-company','Receive goods','inbound-receive','The company records inventory arriving against the booking after capacity and ownership checks.','Inbound and stock links created','Client receives notice'),
        phase('outbound','client','Request release','outbound-request','The client requests goods to leave from their booking inventory.','Outbound pending','Warehouse company receives notice'),
        phase('prepare','warehouse-company','Prepare the handover','outbound-prepare','The company records loading, quantity, driver contact, and charge.','Pending payment or ready_for_pickup','Client may need checkout'),
        phase('payment','client','Pay when charged','outbound-pay','The client requests an invoice if the outbound has a charge; a later webhook may advance payment state.','Payment pending; later webhook update','Company can hand over when ready'),
        phase('handover','warehouse-company','Record pickup or return','outbound-handover','Only a ready outbound can be picked_up or returned. Pickup affects occupancy and consumed stock.','Picked_up or returned','Later reads show movement status'),
        phase('maintenance','scheduler','Maintain old bookings','warehouse-maintain','Daily commands can expire, close, or remind about bookings if the scheduler runs.','Condition-dependent booking changes','Later reads see updated state')
    ]},
]

# Alternatives terminate the current documented path. A later retry is a new
# request and is deliberately not animated as the same synchronous execution.
LIFECYCLE_ALTERNATIVES = {
    ('transport-lifecycle','stage'):[dict(id='invalid-stage',title='Stage change refused',detail='The requested stage is not an allowed next step. The service returns 422 and does not save the requested stage.',result='The job stays at its prior stage. Later success steps are not executed on this request.',ref=source('app/Services/TransportationJobService.php',needle='Invalid stage transition'))],
    ('transport-lifecycle','review'):[dict(id='proof-rejected',title='Delivery proof rejected',detail='The client rejects the latest pending proof. The service marks it rejected, returns the job to in_transit, and notifies the provider.',result='This review ends with the job still in progress. The scheduled close step is not reached; a later company request may upload new proof.',ref=source('app/Services/TransportationJobService.php',needle=r"\$stage = \$status === 'accepted'"))],
    ('clearance-lifecycle','quote'):[dict(id='quote-refused',title='Quotation refused',detail='An agent cannot add another active quotation to a request that is closed or already has that agent’s active offer.',result='No new quotation is accepted in this request. The client cannot accept this rejected offer.',ref=source('app/Services/ClearanceQuotationService.php','submitQuotation'))],
    ('clearance-lifecycle','review'):[dict(id='duty-rejected',title='Duty invoice rejected',detail='The client rejects the pending invoice. The invoice is marked rejected, the booking returns to under_inspection, and the company is notified.',result='The booking is not completed by this review. The scheduled close step is not reached.',ref=source('app/Services/ClearanceBookingWorkflowService.php','reviewDutyInvoice'))],
    ('warehouse-lifecycle','booking'):[dict(id='capacity-refused',title='Space request rejected',detail='The capacity check reports unavailable space. The booking service throws a validation error inside DB::transaction.',result='No booking or pending payment is committed from this request. Inbound and outbound work cannot follow this rejected booking.',ref=source('app/Services/WarehouseBookingService.php','create'))],
    ('warehouse-lifecycle','handover'):[dict(id='handover-refused',title='Handover refused',detail='The outbound is not ready_for_pickup. The service throws inside its transaction and does not change the status to picked_up or returned.',result='No pickup or return is recorded by this request. A later request may try again after the outbound becomes ready.',ref=source('app/Services/OutboundService.php',needle='Outbound must be ready for pickup'))],
}


def build_discovery(data: dict) -> dict:
    route_map = {r['method']+' '+r['path']:r for r in data['routes']}
    components = {c['name']:c for c in data['components']}
    caps=[];claimed=set();unresolved=[]
    for raw in CAPABILITIES:
        cap={k:v for k,v in raw.items() if k not in ('entry','extraRef')}
        cap['actors']=CAPABILITY_ACTORS.get(raw['id'],[raw['actor']])
        cap['entryPoints']=[]
        for wanted in raw['entry']:
            if wanted.startswith('CLI '):
                cap['entryPoints'].append({'label':wanted,'kind':'scheduled command','ref':source('routes/console.php',needle=re.escape(wanted[4:]))})
                continue
            route=route_map.get(wanted)
            if route:
                cap['entryPoints'].append({'label':wanted,'kind':'HTTP route','ref':route['ref'],'routeId':route['id']})
                claimed.add(route['id'])
            else: unresolved.append({'capability':raw['id'],'entry':wanted})
        cap['components']=[{'id':components[name]['id'],'name':name,'ref':components[name]['ref']} for name in raw['components'] if name in components]
        cap['records']=raw['records']
        cap['analysisStatus']=raw['analysis']
        cap['evidence']=[x for x in [raw['extraRef'],*(entry['ref'] for entry in cap['entryPoints'][:2])] if x]
        cap['confidence']='Verified' if cap['entryPoints'] and raw['extraRef'] else 'Inferred'
        cap['status']='Conditional on runtime configuration' if raw['analysis']=='conditional' else 'Implemented routes; full trace pending' if raw['analysis']=='indexed' else 'Reachable route with ownership gap' if raw['analysis']=='gap' else 'Representative behavior source-reviewed; other actions indexed'
        caps.append(cap)
    by_cap={c['id']:c for c in caps}
    for route in data['routes']:
        if route['id'] in claimed: continue
        actions=ROUTE_HANDLER_CAPABILITY.get(route['controller'],{})
        owner=actions.get(route['action'],actions.get('*'))
        if not owner: continue
        by_cap[owner]['entryPoints'].append({'label':route['method']+' '+route['path'],'kind':'HTTP route','ref':route['ref'],'routeId':route['id'],'analysis':'Indexed action; full execution not traced'})
        claimed.add(route['id'])
    extras={raw['id']:raw['extraRef'] for raw in CAPABILITIES}
    for cap in caps:
        cap['evidence']=[x for x in [extras.get(cap['id']),*(entry['ref'] for entry in cap['entryPoints'][:2])] if x]
        cap['confidence']='Verified' if cap['entryPoints'] and extras.get(cap['id']) else 'Inferred'
    reviewed_endpoints={f['endpoint'] for f in data['flows']}
    route_coverage=[{'id':r['id'],'method':r['method'],'path':r['path'],'controller':r['controller'],'action':r['action'],'ref':r['ref'],'capabilities':[c['id'] for c in caps if any(x.get('routeId')==r['id'] for x in c['entryPoints'])],'status':'Detailed request trace' if r['method']+' '+r['path'] in reviewed_endpoints else 'Mapped capability; action indexed' if r['id'] in claimed else 'Indexed route; capability review pending'} for r in data['routes']]
    component_coverage=[]
    direct_handlers={r['controller'] for r in data['routes']}
    for component in data['components']:
        linked=[c['id'] for c in caps if any(x['id']==component['id'] for x in c['components'])]
        status=('Linked to curated capability; individual calls may still need review' if linked else
                'Direct route handler indexed; behavior not reviewed in depth' if component['name'] in direct_handlers else
                'Source declaration indexed; reachability not reviewed')
        component_coverage.append({'id':component['id'],'name':component['name'],'kind':component['kind'],'domain':component['domain'],'ref':component['ref'],'capabilities':linked,'status':status})
    table_coverage=[{'name':table['name'],'domain':table['domain'],'ref':table['ref'],'status':'Migration table indexed; runtime usage not reviewed for every action'} for table in data['tables']]
    life=[]
    by_id={c['id']:c for c in caps}
    for journey in LIFECYCLES:
        item={k:v for k,v in journey.items() if k!='phases'}
        item['phases']=[{**p,'entryPoints':by_id[p['capability']]['entryPoints'],'ref':by_id[p['capability']]['evidence'][0],'confidence':by_id[p['capability']]['confidence'],'alternatives':LIFECYCLE_ALTERNATIVES.get((journey['id'],p['id']),[])} for p in journey['phases']]
        life.append(item)
    traces=[{'id':f['id'],'title':f['title'],'pillar':f['domain'],'endpoint':f['endpoint'],'steps':len(f['steps']),'branches':len(f['branches'])} for f in data['flows']]
    story_coverage=[{'pillar':p['id'],'capabilities':sum(c['pillar']==p['id'] for c in caps),'lifecycle':next((x['id'] for x in life if x['pillar']==p['id']),None),'requestTraces':[f['id'] for f in traces if f['pillar']==p['id']],'actors':sorted({actor for c in caps if c['pillar']==p['id'] for actor in c['actors']})} for p in PILLARS]
    return {'pillars':PILLARS,'actors':ACTORS,'capabilities':caps,'lifecycles':life,'requestTraces':traces,'storyCoverage':story_coverage,'routeCoverage':route_coverage,'componentCoverage':component_coverage,'tableCoverage':table_coverage,'unresolvedSelectors':unresolved,'coverage':{'apiRoutesIndexed':len(data['routes']),'apiRoutesMapped':len(claimed),'apiRoutesUnmapped':len(data['routes'])-len(claimed),'webRoutesIndexed':len(data['webRoutes']),'componentsIndexed':len(data['components']),'componentsLinkedToCuratedCapabilities':sum(bool(x['capabilities']) for x in component_coverage),'tablesIndexed':len(data['tables']),'requestTracesReviewed':len(data['flows']),'crossRequestLifecyclesReviewed':len(life),'capabilitiesCurated':len(caps)}}


def markdown_matrix(discovery: dict) -> str:
    cov=discovery['coverage']
    lines=['# Backend discovery and coverage matrix','',
        'This is a static review of the analyzed backend source. A route declaration establishes a possible entry point, not that the feature is enabled in production. The three lifecycle maps connect separate requests and scheduled processes; they are not one synchronous trace.','',
        f"Indexed: {cov['apiRoutesIndexed']} direct API routes, {cov['webRoutesIndexed']} web/auth routes, {cov['componentsIndexed']} components, {cov['tablesIndexed']} migration tables. {cov['capabilitiesCurated']} capabilities curated; {cov['apiRoutesMapped']} API routes mapped to one of them; {cov['apiRoutesUnmapped']} remain route-indexed only. {cov['requestTracesReviewed']} request/command traces and {cov['crossRequestLifecyclesReviewed']} cross-request lifecycles reviewed.",'',
        f"Component coverage: {cov['componentsLinkedToCuratedCapabilities']} of {cov['componentsIndexed']} indexed declarations are explicitly linked to a curated capability. Every indexed component and table has an individual status in `discovery-matrix.json`; an unlinked declaration is not proof that it is unreachable.",'',
        '## Actors','', '| Actor | Evidence class | Involvement | Source |','|---|---|---|---|']
    for a in discovery['actors']:
        r=a['ref'];lines.append(f"| {a['name']} | {a['kind']} | {a['starts']} | `{r['file']}:{r['line']}` |")
    lines += ['','## Story coverage by pillar','', '| Pillar | Curated capabilities | Cross-request lifecycle | Detailed request traces | Actors represented |','|---|---:|---|---|---|']
    for row in discovery['storyCoverage']:
        name=next(p['name'] for p in PILLARS if p['id']==row['pillar'])
        lines.append(f"| {name} | {row['capabilities']} | `{row['lifecycle']}` | {', '.join('`'+x+'`' for x in row['requestTraces']) or 'None'} | {', '.join(row['actors'])} |")
    lines += ['','### Detailed request and command traces','', '| Trace | Entry point | Source steps | Reviewed branches |','|---|---|---:|---:|']
    for row in discovery['requestTraces']:
        lines.append(f"| `{row['id']}` | `{row['endpoint']}` | {row['steps']} | {row['branches']} |")
    lines += ['','## Story coverage by actor','', '| Actor | Curated capabilities started | Lifecycle phases | Direct request traces |','|---|---:|---|---|']
    for actor_item in discovery['actors']:
        actor_id=actor_item['id']
        owned=[c for c in discovery['capabilities'] if actor_id in c['actors']]
        phases=[f"{l['id']}:{p['id']}" for l in discovery['lifecycles'] for p in l['phases'] if p['actor']==actor_id]
        trace_ids=sorted({t['id'] for t in discovery['requestTraces'] if any(e['label']==t['endpoint'] for c in owned for e in c['entryPoints'])})
        lines.append(f"| {actor_item['name']} | {len(owned)} | {', '.join('`'+x+'`' for x in phases) or 'None established'} | {', '.join('`'+x+'`' for x in trace_ids) or 'None'} |")
    lines += ['','## Capabilities','', '| Pillar / area | Capability | Actor | Entry points | Records and states | Components | Story | Evidence | Analysis status |','|---|---|---|---|---|---|---|---|---|']
    for c in discovery['capabilities']:
        entry='<br>'.join('`'+x['label']+'`' for x in c['entryPoints']) or 'No matched entry'
        comps=', '.join('`'+x['name']+'`' for x in c['components'])
        evidence='<br>'.join('`'+x['file']+':'+str(x['line'])+'`' for x in c['evidence'][:2])
        pillar=next((p['name'] for p in PILLARS if p['id']==c['pillar']),c['pillar'].title())
        lines.append(f"| {pillar} | {c['name']} | {', '.join(c['actors'])} | {entry} | {', '.join(c['records'])}; {c['states']} | {comps} | {c['story'] or 'Inventory only'} | {evidence} | {c['status']} |")
    lines += ['','## Indexed routes not assigned to a curated capability','', 'These routes remain accessible in the complete technical inventory. A missing mapping is an analysis gap, not proof that the route is unused.','', '| Route | Handler | Source |','|---|---|---|']
    for r in discovery['routeCoverage']:
        if not r['capabilities']: lines.append(f"| `{r['method']} {r['path']}` | `{r['controller']}.{r['action']}` | `{r['ref']['file']}:{r['ref']['line']}` |")
    if not any(not r['capabilities'] for r in discovery['routeCoverage']):
        lines.append('| None among directly declared API routes | — | — |')
    lines += ['','## Evidence gaps','',
        '- `User` defines `client`, `company`, and `admin` types. Driver name, phone, and document fields exist, but no driver login role, assignment endpoint, or driver action was established. Treat driver as a named business participant, not an application user.',
        '- `TransportationJobService.cancelJob` contains an owner-mismatch branch with no rejection; review the request guard before relying on ownership for that operation.',
        '- Scheduler registration and configured external drivers do not establish that workers or integrations run in production.',
        '- Mapping every directly declared API route to a capability does not mean every branch, policy, validation rule, or side effect was traced. Only five request or command paths have detailed execution traces; other actions remain indexed.',
        '- Field-name links in the data map remain inferred unless a migration constraint or ORM relation is cited.','']
    if discovery['unresolvedSelectors']:
        lines+=['## Curated entry selectors not found','']+[f"- {x['capability']}: `{x['entry']}`" for x in discovery['unresolvedSelectors']]
    return '\n'.join(lines)+'\n'
