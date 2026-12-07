"""Reviewed English explanations layered over the static source inventory.

The fallback copy describes declarations, not an unreviewed runtime trace.
"""

import re

DOMAINS = {
    "identity": ("Accounts and access", "Signs people in and checks which work they can do.", "Clients, companies, administrators", ["Protected API requests require auth:sanctum.", "Some permissions are checked inside FormRequests or controllers."]),
    "warehousing": ("Warehousing & Storage", "Clients reserve space. Warehouse companies receive stock, prepare outbound goods, and record handover.", "Clients and warehouse companies", ["A booking checks capacity and price before saving.", "Inbound and outbound movements record later physical work through separate requests.", "A failed checkout request rolls back the booking database transaction."]),
    "clearance": ("Customs Clearance", "Clients request clearance. Companies quote, request documents, process duty invoices, and update the booking stage.", "Clients and clearance companies", ["Requests, quotations, and bookings are separate records.", "Client and company stage changes have different guards.", "A client reviews the duty invoice before completion."]),
    "transportation": ("Shipping & Transportation", "Clients post jobs. Companies bid, move accepted jobs through delivery, and provide proof for client review.", "Clients and transportation companies", ["Only a pending bid on the client's job can be accepted.", "A company advances an accepted job through defined stages.", "The client accepts or rejects proof of delivery."]),
    "inventory": ("Inventory movements", "Tracks stock and the work of moving goods in and out.", "Clients and warehouse companies", ["Inbound and outbound movements have their own API routes."]),
    "payments": ("Payments", "Starts checkout and records the result of a payment event.", "Clients and Moyasar", ["Cash and bank transfer bookings do not receive a checkout URL.", "A webhook first uses metadata to find the related work; it can fall back to stored payment identifiers.", "The reviewed webhook path does not show a signature check."]),
    "communication": ("Messages and updates", "Keeps people informed through conversations, notifications, and email.", "Users and configured delivery services", ["A user's preferences can prevent a notification from being created.", "NotificationCreated and MessageSent broadcast immediately through the configured driver.", "MailService dispatches a closure; its timing depends on the queue driver."]),
    "catalog": ("Service catalog and content", "Supplies service options and public site content.", "Visitors, administrators, and companies", ["Some lists are public while writes require authentication.", "AdminCatalogObserver is registered for a defined set of models."]),
    "governance": ("Reviews and reporting", "Holds reviews, disputes, reports, and dashboard views.", "Clients, companies, and administrators", ["Access checks differ by operation; inspect the relevant method for the exact rule."]),
}

REVIEWED_COMPONENT_COPY = {
    "AuthService": "Handles sign-in, one-time codes, registration, and password reset operations.",
    "ChatMessageDelivery": "Stores a chat message and attempts a live broadcast to other participants.",
    "ChatService": "Finds or starts conversations and handles messages between their participants.",
    "ClearanceBookingWorkflowService": "Checks clearance booking stage changes, requested documents, and duty invoices.",
    "ClearanceQuotationService": "Handles company quotations and the client's decision to accept or cancel one.",
    "ClearanceRequestService": "Creates clearance requests and finds the companies to notify.",
    "FileUploadController": "Receives file upload requests and returns the upload result.",
    "LoginRequest": "Checks the submitted sign-in details and applies its login rate limit.",
    "ProfileWarehouseRules": "Checks optional warehouse profile details, including location, storage types, security level, and capacity fields.",
    "CompleteVerificationRequest": "Checks the details submitted to complete account verification.",
    "RegisterUserRequest": "Checks the details submitted to create a user account.",
    "WarehouseBookingService": "Checks available space and price, saves a warehouse booking and pending payment, and prepares checkout when needed.",
    "WarehousePricingService": "Checks whether a warehouse can supply the requested space and calculates the booking price.",
    "WarehouseBookingRepository": "Creates and finds warehouse bookings for the booking operations that use it.",
    "WarehouseBookingController": "Receives warehouse booking requests and returns the booking or a documented error.",
    "StoreWarehouseBookingRequest": "Checks the warehouse, space type, quantity, duration, start date, and caller before a booking is created.",
    "BookingCheckoutService": "Returns no checkout link for cash or bank transfer; otherwise asks Moyasar to create an invoice.",
    "TransportationBidService": "Handles transport bids, including the accepted bid's payment and job changes.",
    "MoyasarWebhookService": "Matches an incoming payment event to related work and passes it to the relevant status handler.",
    "WebhookController": "Receives Moyasar payment events and returns the processing status.",
    "ExpireTransportationBids": "Marks pending transport bids expired when their valid-until time has passed.",
    "ExpireClearanceQuotations": "Marks pending clearance quotations expired when their valid-until time has passed.",
    "ExpireWarehouseBookings": "Completes warehouse bookings after their effective storage period ends and notifies the parties; it records goods still on hand.",
    "NotifyUpcomingWarehouseBookings": "Reminds clients one day before an active warehouse booking starts and records that the reminder was sent.",
    "CloseCompletedBookings": "Marks clearance bookings closed seven days after their recorded completion and closes any linked conversation.",
    "CloseCompletedTransportationJobs": "Marks eligible completed transport jobs closed and closes any linked conversation.",
    "CloseCompletedWarehouseBookings": "Marks eligible completed warehouse bookings closed and closes any linked conversation.",
    "ResolveServiceType": "Reads the Current-Service header, checks its value, and adds the selected service type to the request.",
    "ProtectDocs": "Redirects visitors to the documentation login page when their documentation session is not authenticated.",
    "EnsureEmailIsVerified": "Stops protected requests from accounts that have not verified their email address.",
    "SecurityHeaders": "Adds security headers to the outgoing HTTP response.",
    "ProfileRequests": "Collects request diagnostics when profiling is enabled.",
    "AdminCatalogObserver": "Responds when a registered catalog model is created.",
    "MessageSent": "Carries a newly sent message to its broadcast channel.",
    "NotificationCreated": "Carries a newly created notification to its broadcast channel.",
    "RoleNotificationBroadcast": "Carries a role-targeted notification to its broadcast channel.",
    "AppServiceProvider": "Registers application bindings, rate limits, and catalog observers during boot.",
}

ACTION_WORDS = {
    "index": "browse", "getAll": "browse", "all": "browse", "paginate": "browse",
    "show": "view", "find": "find", "store": "create", "create": "create",
    "update": "change", "destroy": "remove", "delete": "remove",
    "accept": "accept", "reject": "reject", "cancel": "cancel",
    "approve": "approve", "resolve": "resolve", "pay": "pay for",
    "send": "send", "notify": "notify", "expire": "expire",
    "upload": "upload", "download": "download", "export": "export",
}

SUBJECT_NAMES = {
    "Auth": "account access", "OTPAuth": "one-time-code sign-in",
    "Cms": "site content", "FileUpload": "file uploads",
    "AdminDashboard": "the administrator dashboard",
    "ClientDashboard": "the client dashboard",
    "CompanyDashboard": "the company dashboard",
    "CommonSetting": "shared settings",
    "StoreClearance": "a clearance request",
    "Bank": "bank options", "CargoType": "cargo types",
    "Port": "ports", "VehicleType": "vehicle types",
}


def component_subject(component):
    """Turn a source identifier into a readable subject without inventing actions."""
    name = component["name"]
    kind = component["kind"]
    suffixes = {
        "controller": ("Controller",), "service": ("Service",),
        "repository": ("Repository",), "validation": ("Request", "Rules"),
        "resource": ("Resource",), "dto": ("DTO",),
        "contract": ("ServiceInterface", "RepositoryInterface", "Interface"),
        "mail": ("Mail",),
    }.get(kind, ())
    for suffix in suffixes:
        if name.endswith(suffix):
            name = name[:-len(suffix)]
            break
    if kind != "model" and name in SUBJECT_NAMES:
        return SUBJECT_NAMES[name]
    name = re.sub(r"^(Store|Update|Create|Accept|Delete|Complete|Register|List|Show)", "", name)
    if kind != "model" and name in SUBJECT_NAMES:
        return SUBJECT_NAMES[name]
    words = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", name).replace("OTP", "one-time code").strip()
    return words.lower() or component["name"]


def noun_phrase(subject):
    if subject.startswith(("a ", "an ", "the ")) or subject in {
        "bank options", "cargo types", "ports", "vehicle types", "shared settings",
        "file uploads", "inventory", "account access", "site content",
        "notification preferences", "social login", "one-time-code sign-in",
    }:
        return subject
    return ("an " if subject[:1] in "aeiou" else "a ") + subject


def declared_actions(component):
    actions = []
    for method in component["methods"]:
        name = method["name"]
        verb = next((v for prefix, v in ACTION_WORDS.items() if name == prefix or
                     (name.startswith(prefix) and len(name) > len(prefix) and name[len(prefix)].isupper())), None)
        if verb and verb not in actions:
            actions.append(verb)
    return actions[:4]


def natural_join(items):
    if len(items) < 2:
        return items[0] if items else ""
    return ", ".join(items[:-1]) + " and " + items[-1]


def component_summary(component):
    name, kind = component["name"], component["kind"]
    if name in REVIEWED_COMPONENT_COPY:
        return REVIEWED_COMPONENT_COPY[name]
    subject, actions = component_subject(component), declared_actions(component)
    activity = natural_join(actions)
    if kind == "controller":
        return f"Handles requests to {activity} {subject}." if actions else f"Receives requests about {subject}."
    if kind == "service":
        return f"Handles the work to {activity} {subject}." if actions else f"Contains the application's {subject} operations."
    if kind == "repository":
        methods = [m["name"].lower() for m in component["methods"]]
        writes = any(m.startswith(("create", "store", "update", "save", "delete", "destroy", "mark", "expire")) for m in methods)
        reads = any(m.startswith(("find", "get", "all", "paginate", "list", "count", "has")) for m in methods)
        if writes and reads:
            return f"Reads and changes stored information about {subject}."
        if writes:
            return f"Changes stored information about {subject}."
        return f"Finds stored information about {subject}."
    if kind == "model":
        relations = [re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", r["name"]).lower() for r in component.get("relations", [])[:2]]
        related = f" It declares links to {natural_join(relations)}." if relations else ""
        return f"Represents {noun_phrase(subject)} stored in the application.{related}"
    if kind == "validation":
        action = "creating" if name.startswith(("Store", "Create", "Register")) else "changing" if name.startswith(("Update", "Complete")) else "using"
        return f"Checks the submitted details before {action} {noun_phrase(subject)}."
    if kind == "resource":
        return f"Shapes {subject} information for an API response."
    if kind == "dto":
        return f"Groups the {subject} details used by an operation."
    if kind == "contract":
        role = "repository" if "Repository" in name else "service"
        return f"Specifies which {subject} operations a {role} must provide."
    if kind == "command":
        return f"Defines a command for {subject}; its source shows which records it changes."
    if kind == "middleware":
        return f"Runs the {subject} request check when a route includes it."
    if kind == "event":
        return f"Carries {subject} information to a configured event receiver."
    if kind == "observer":
        return f"Responds to a {subject} model change."
    if kind == "mail":
        return f"Defines the email sent for {subject}."
    if kind == "exception":
        return f"Represents a {subject} failure that callers can handle."
    if kind == "provider":
        return f"Registers {subject} bindings and startup behavior."
    return f"Source-indexed part of {subject}."

FLOWS = {
    "warehouse-list": {
        "title": "Browse warehouses", "plain": "A visitor asks to see available warehouses. The API checks the search fields, chooses which records the visitor may see, and returns a page of results.",
        "steps": [
            ("Request arrives", "GET /api/warehouses selects WarehouseController.index.", "Find the operation that handles the request.", "Search query", "Controller action", "No route-specific rejection is documented here."),
            ("Request checks", "The API group prepares the request and applies rate limiting.", "Protect and prepare every API request.", "HTTP request", "Prepared request", "A rate limit can return 429."),
            ("Check search fields", "WarehouseActionRules.index validates the query in the controller.", "Reject unsupported search values.", "Query parameters", "Validated query", "Invalid values return 422."),
            ("Choose what is visible", "The controller selects the admin, company, or public query path.", "Keep private or inactive warehouses out of the public list.", "Caller and filters", "Query scope", "No separate rejection is documented for this choice."),
            ("Read warehouses", "WarehouseService delegates the paginated query to WarehouseRepository.", "Fetch the records in the chosen scope.", "Filters and scope", "Page of warehouses", "A database exception follows Laravel's exception handling."),
            ("Build the result", "WarehouseResource formats each record and the controller includes totalCount.", "Return a consistent list to the caller.", "Page of records", "200 JSON response", "No branch is documented here."),
            ("Return through checks", "SecurityHeaders adds response headers after the controller returns. ProfileRequests may add diagnostics when enabled.", "Finish the response on its way out.", "HTTP response", "Response with configured headers", "The optional profiler depends on runtime configuration."),
        ],
        "branches": {"validation": ("Invalid search values · 422", "Request validation throws ValidationException; the API exception renderer returns JSON 422.")},
    },
    "warehouse-booking": {
        "title": "Reserve warehouse space", "plain": "A signed-in client requests space. The system checks the dates and quantity, calculates availability and price, creates a booking and pending payment, then prepares checkout if needed.",
        "steps": [
            ("Request arrives", "POST /api/warehouse-bookings selects WarehouseBookingController.store.", "Start the reservation operation.", "Booking request", "Controller action", "The route requires authentication."),
            ("Request checks", "The API group prepares the request and applies rate limiting.", "Apply checks shared by API routes.", "HTTP request", "Prepared request", "A rate limit can return 429."),
            ("Identify the client", "auth:sanctum checks the caller's token or session.", "Tie the reservation to a known user.", "Authentication credentials", "Authenticated user", "Missing identity returns 401 JSON."),
            ("Validate the booking", "StoreWarehouseBookingRequest checks the warehouse UUID, unit, storage type, quantity, duration, and start date.", "Reject invalid reservations before work begins.", "Booking fields", "Validated values", "Authorization can return 403; invalid fields return 422."),
            ("Prepare the operation", "The controller builds WarehouseBookingDTO and calls WarehouseBookingService.create.", "Pass validated values into the booking operation.", "Validated request", "Booking DTO", "ValidationException is returned as 422 by this controller."),
            ("Check space and price", "Inside DB::transaction, WarehousePricingService checks availability and calculates the price.", "Avoid reserving space that cannot be supplied.", "Warehouse, quantity, dates", "Price breakdown or rejection", "Unavailable space raises ValidationException and rolls back the transaction."),
            ("Save the booking", "The repository creates WarehouseBooking. The service then sends a provider notification if a recipient exists.", "Record the request and tell the provider.", "Booking DTO and price", "Booking record and optional notification", "A later exception rolls back database writes; an external broadcast may already have occurred."),
            ("Prepare payment", "The service creates a pending Payment. BookingCheckoutService skips the gateway for cash or bank transfer; otherwise it requests a Moyasar invoice.", "Give the client a way to pay when required.", "Booking and total price", "Checkout URL or null", "Invoice failure raises ValidationException and rolls back database writes."),
            ("Return the booking", "The controller returns the booking and checkout_url.", "Show the client what was reserved and what to do next.", "Booking and checkout result", "201 JSON response", "No additional branch is documented here."),
            ("Return through checks", "SecurityHeaders adds response headers. ProfileRequests may add diagnostics when enabled.", "Finish the HTTP response.", "HTTP response", "Response with configured headers", "Optional profiling depends on runtime configuration."),
        ],
        "branches": {"unauth": ("Not signed in · 401", "auth:sanctum rejects the request before booking work; the API exception renderer returns JSON 401."), "validation": ("Invalid booking · 422", "FormRequest rules reject invalid fields before the controller runs. Its authorize method can separately return 403."), "capacity": ("Space unavailable · 422", "WarehouseBookingService.create throws ValidationException before booking or payment creation. DB::transaction rolls back; WarehouseBookingController.store returns JSON 422 with the booking rejection message and validation errors."), "gateway": ("Checkout failed · 422", "BookingCheckoutService throws ValidationException. DB::transaction rolls back booking and payment writes, while a provider notification broadcast may already have happened. WarehouseBookingController.store returns JSON 422.")},
    },
    "bid-accept": {
        "title": "Accept a transport bid", "plain": "The client who posted a transport job accepts a pending bid. The system calculates the amount, requests an invoice, updates the bid and job, and returns a checkout link when one exists.",
        "steps": [
            ("Request arrives", "POST /api/transportation-bids/{uuid}/accept selects TransportationBidController.accept.", "Start the acceptance operation.", "Bid UUID", "Controller action", "The route requires authentication."),
            ("Request checks", "The API group prepares and rate-limits the request.", "Apply shared API checks.", "HTTP request", "Prepared request", "A rate limit can return 429."),
            ("Identify the client", "auth:sanctum identifies the caller.", "Know who is accepting the bid.", "Authentication credentials", "Authenticated user", "Missing identity returns 401 JSON."),
            ("Check the bid", "The controller checks that the bid exists, is pending, and belongs to the caller's job.", "Prevent acceptance of another client's or an inactive bid.", "Bid UUID and user", "Eligible bid", "Missing bid returns 404; wrong state 422; wrong owner 403."),
            ("Prepare payment", "The service adds platform fees and VAT, upserts Payment, and asks MoyasarService for an invoice.", "Calculate what is due and request checkout.", "Bid price and settings", "Payment and invoice result", "The reviewed method does not throw on an unsuccessful invoice result; checkout_url may be null."),
            ("Update bid and job", "The service accepts the bid, closes other pending bids, notifies the company, and updates the job stage.", "Reserve the chosen offer and advance the job.", "Bid and payment", "Updated job", "This method has no enclosing DB::transaction; an exception can interrupt its write sequence."),
            ("Return checkout", "The controller returns checkout_url and TransportationJobResource.", "Show the next payment step.", "Updated job", "200 JSON response", "No further branch is documented here."),
            ("Return through checks", "SecurityHeaders adds response headers after the controller returns.", "Finish the response.", "HTTP response", "Response with configured headers", "Optional profiling depends on runtime configuration."),
        ],
        "branches": {"notfound": ("Bid not found · 404", "getBidByUuid returns null."), "forbidden": ("Not the job owner · 403", "The job's client_id does not match the caller."), "notpending": ("Bid is not pending · 422", "The controller requires status=pending.")},
    },
    "moyasar-webhook": {
        "title": "Process a payment update", "plain": "Moyasar posts a payment event. The API finds the related booking, job, or movement, updates its state when the event matches, and returns an acknowledgement.",
        "steps": [
            ("Payment event arrives", "POST /api/webhooks/moyasar reaches WebhookController.handleMoyasar with a webhook rate limit.", "Receive and limit inbound payment events.", "Event type and data", "Controller action", "Excess requests can return 429."),
            ("Request checks", "The API group prepares the request and applies its general rate limit.", "Apply shared API checks.", "HTTP request", "Prepared request", "A rate limit can return 429."),
            ("Pass event to service", "The controller passes type and data to MoyasarWebhookService.handle.", "Keep the HTTP entry point small.", "Webhook body", "Service status", "The reviewed controller does not validate a webhook signature."),
            ("Find related work", "The service uses metadata, description, or transaction_id to identify the payment target.", "Know which record the event should change.", "Untrusted event data", "Related entity or ignored status", "Without a payment or invoice identifier it returns ignored."),
            ("Apply the event", "A handler for that entity may update Payment and business state and send notifications.", "Reflect paid or failed status in the related work.", "Entity and event type", "Record changes and possible notifications", "An unknown entity is logged; handle has no encompassing transaction."),
            ("Acknowledge receipt", "The controller returns the service status as JSON with HTTP 200.", "Complete the webhook request.", "Status string", "200 JSON response", "Even ignored events receive HTTP 200 here."),
            ("Return through checks", "SecurityHeaders adds response headers on the way out.", "Finish the response.", "HTTP response", "Response with configured headers", "Optional profiling depends on runtime configuration."),
        ],
        "branches": {"missing": ("No payment identifier · ignored", "Neither payment_id nor invoice_id is present; the service returns ignored."), "unknown": ("No related record · warning", "The service logs a warning and returns success when it cannot identify a target.")},
    },
    "expire-bids": {
        "title": "Expire old transport bids", "plain": "Every hour, the scheduler can run a command that marks pending bids as expired when their valid_until date has passed. Actual scheduling depends on the deployed worker.",
        "steps": [
            ("Scheduled command", "routes/console.php registers transportation-bids:expire hourly with onOneServer.", "Keep stored bid status close to the date shown to users.", "Scheduler tick", "Command invocation", "If the scheduler does not run, stored rows are not updated by this command."),
            ("Check the time", "ExpireTransportationBids.handle reads the current time.", "Compare each bid's validity date.", "Clock", "Current time", "A command failure is reported through console/log handling."),
            ("Expire matching bids", "The command updates pending bids with a non-null valid_until earlier than now.", "Stop expired offers from remaining pending in storage.", "Pending bids", "Number of changed rows", "If no rows match, the count is zero."),
            ("Report the result", "The command logs and prints the number of bids changed.", "Make the scheduled run observable.", "Updated row count", "Log and console output", "No retry behavior is defined in this command."),
        ],
        "branches": {"none": ("Nothing to expire · 0 rows", "The query finds no pending bid past valid_until.")},
    },
}

MIDDLEWARE = [
    ("API request checks", "Declared API group; final order may be affected by Laravel priority", "Stateful Sanctum handling, route binding, security headers, optional profiling, and general API rate limiting."),
    ("auth:sanctum", "Protected API route group", "Identifies the caller. An unauthenticated API request receives JSON 401."),
    ("throttle:otp", "Authentication routes", "Limits OTP attempts by email and IP. Excess requests receive 429."),
    ("SecurityHeaders", "After the next handler returns", "Adds content security and other response headers; adds HSTS only for HTTPS."),
    ("ProfileRequests", "Around the next handler when enabled", "Counts queries and may add debug headers or log a slow request. It is inactive when profiling is disabled."),
]

INTEGRATIONS = [
    ("Moyasar", "Creates payment invoices and receives payment events.", "Configured integration; availability at runtime is unknown."),
    ("File storage / S3", "Stores uploads and can issue signed upload URLs.", "The selected storage disk depends on runtime configuration."),
    ("Broadcast delivery", "Sends message and notification events to connected users.", "The broadcast driver depends on runtime configuration."),
    ("Mail dispatch", "Queues a closure that sends email.", "The queue driver and worker state are unknown."),
    ("Translation", "Translates selected fields and uses cache.", "Service availability at runtime is unknown."),
]


def apply(data):
    for domain in data["domains"]:
        domain["name"], domain["purpose"], domain["actors"], domain["rules"] = DOMAINS[domain["id"]]
    for component in data["components"]:
        component["summary"] = component_summary(component)
    for flow in data["flows"]:
        copy = FLOWS[flow["id"]]
        flow["title"], flow["plain"] = copy["title"], copy["plain"]
        assert len(flow["steps"]) == len(copy["steps"]), flow["id"]
        for step, text in zip(flow["steps"], copy["steps"]):
            step["title"], step["what"], step["why"], step["input"], step["output"], step["failure"] = text
        for branch in flow["branches"]:
            branch["title"], branch["why"] = copy["branches"][branch["id"]]
    for entry, text in zip(data["middleware"], MIDDLEWARE):
        entry["name"], entry["order"], entry["behavior"] = text
    for entry, text in zip(data["integrations"], INTEGRATIONS):
        entry["name"], entry["purpose"], entry["status"] = text
    return data
