"""Static, read-only Laravel inventory. Run: python build.py"""
from __future__ import annotations

import json
import base64
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from english_copy import apply as apply_english_copy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BACKEND = ROOT / "logisti-backend"


def rel(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def lines(path: Path) -> list[str]:
    return path.read_text(encoding="utf-8-sig", errors="replace").splitlines()


def ref(path: str, line: int, symbol: str = "") -> dict:
    return {"file": path, "line": line, "symbol": symbol}


DOMAIN_WORDS = [
    ("warehouse", "warehousing"), ("inventory", "inventory"), ("inbound", "inventory"),
    ("outbound", "inventory"), ("clearance", "clearance"), ("transportation", "transportation"),
    ("vehicle", "transportation"), ("payment", "payments"), ("moyasar", "payments"),
    ("checkout", "payments"), ("order", "payments"), ("invoice", "payments"), ("webhook", "payments"),
    ("auth", "identity"), ("otp", "identity"), ("user", "identity"), ("company", "identity"),
    ("password", "identity"), ("appleid", "identity"), ("googleid", "identity"), ("socialid", "identity"),
    ("notification", "communication"), ("chat", "communication"), ("message", "communication"),
    ("conversation", "communication"), ("mail", "communication"), ("contact", "communication"),
    ("cms", "catalog"), ("page", "catalog"), ("cargo", "catalog"), ("port", "catalog"),
    ("bank", "catalog"), ("servicearea", "catalog"), ("testimonial", "catalog"),
    ("subscriber", "catalog"), ("review", "governance"), ("dispute", "governance"),
    ("report", "governance"), ("dashboard", "governance"), ("shipment", "governance"),
]

DOMAINS = [
    {"id":"identity","name":"الهوية والشركات","purpose":"دخول المستخدمين والتحقق من أدوارهم وملفات الشركات.","actors":"client، company، admin","rules":["الطلب المحمي يحتاج auth:sanctum.","بعض الصلاحيات تُفحص داخل FormRequest أو Controller، وليس على route فقط."],"ref":ref("logisti-backend/routes/api.php",109)},
    {"id":"warehousing","name":"المستودعات والحجوزات","purpose":"عرض المساحات، حساب السعة والسعر، وإنشاء الحجز والدفع.","actors":"client، company","rules":["الحجز يتحقق من السعة والسعر قبل الحفظ.","إنشاء الحجز وPayment يقعان داخل transaction واحدة.","عند فشل إنشاء فاتورة الدفع يتراجع الحفظ."],"ref":ref("logisti-backend/app/Services/WarehouseBookingService.php",89)},
    {"id":"clearance","name":"التخليص الجمركي","purpose":"طلبات التخليص، عروض الأسعار، الحجوزات ومتابعة الحالة.","actors":"client، company","rules":["الطلب والعرض والحجز كيانات منفصلة.","صلاحيات الانتقال بين الحالات موزعة بين Controller وService."],"ref":ref("logisti-backend/routes/api.php",282)},
    {"id":"transportation","name":"النقل والعروض","purpose":"ينشر العميل مهمة نقل، تقدم الشركة عرضًا، ثم يقبله العميل ويبدأ الدفع.","actors":"client، transportation company","rules":["لا يُقبل إلا عرض pending يخص مهمة العميل.","العرض النشط لنفس الشركة والمهمة يمنع إرسال عرض ثانٍ.","العرض pending المنتهي يُحدّث دوريًا إلى expired."],"ref":ref("logisti-backend/app/Services/TransportationBidService.php",48)},
    {"id":"inventory","name":"المخزون والحركات","purpose":"إدارة الأصناف والحركات الداخلة والخارجة المرتبطة بالمستودعات.","actors":"client، company","rules":["تتبع عمليات inbounds وoutbounds عبر API مخصص."],"ref":ref("logisti-backend/routes/api.php",375)},
    {"id":"payments","name":"المدفوعات","purpose":"إنشاء سجل Payment وفاتورة Moyasar ثم تسوية النتيجة عبر webhook.","actors":"client، Moyasar","rules":["cash وbank_transfer لا يحتاجان checkout URL في BookingCheckoutService.","webhook يحاول تعيين الكيان من metadata ثم transaction_id.","لا يظهر تحقق توقيع webhook في المسار الذي تمت مراجعته."],"ref":ref("logisti-backend/app/Services/MoyasarWebhookService.php",59)},
    {"id":"communication","name":"المراسلة والتنبيهات","purpose":"محادثات ورسائل وتنبيهات وبريد للمستخدمين.","actors":"users، broadcast clients","rules":["تفضيلات المستخدم قد تمنع إنشاء Notification.","NotificationCreated وMessageSent يبثان فورًا عبر ShouldBroadcastNow.","MailService يؤجل إرسال البريد باستخدام dispatch closure."],"ref":ref("logisti-backend/app/Services/UserNotificationService.php",28)},
    {"id":"catalog","name":"الكتالوج والمحتوى","purpose":"البيانات المرجعية، صفحات CMS، الخدمات، وبيانات الموقع العامة.","actors":"public، admin، company","rules":["بعض قوائم الكتالوج عامة بينما الكتابة محمية.","AdminCatalogObserver يُسجل على نماذج محددة عند الإنشاء."],"ref":ref("logisti-backend/app/Providers/AppServiceProvider.php",220)},
    {"id":"governance","name":"المراجعات والتقارير","purpose":"المراجعات والنزاعات والتقارير ولوحات المتابعة.","actors":"client، company، admin","rules":["حدود الصلاحية تختلف حسب العملية وتحتاج مراجعة method المعني."],"ref":ref("logisti-backend/routes/api.php",331)},
]


def domain_for(name: str) -> str:
    n = re.sub(r"[^a-z]", "", name.lower())
    return next((d for word, d in DOMAIN_WORDS if word in n), "shared")


def components():
    items = []
    provider="\n".join(lines(BACKEND/"app/Providers/AppServiceProvider.php"))
    bindings={a:b for a,b in re.findall(r"\\App\\Contracts\\(?:Services|Repositories)\\(\w+)::class\s*,\s*\\App\\(?:Services|Repositories)\\(\w+)::class",provider)}
    folders = [
        ("app/Http/Controllers", "controller"), ("app/Services", "service"),
        ("app/Repositories", "repository"), ("app/Models", "model"),
        ("app/Http/Requests", "validation"), ("app/Http/Middleware", "middleware"),
        ("app/Events", "event"), ("app/Observers", "observer"),
        ("app/Console/Commands", "command"), ("app/Mail", "mail"),
        ("app/DTOs", "dto"), ("app/Contracts", "contract"),
        ("app/Http/Resources", "resource"), ("app/Exceptions", "exception"),
        ("app/Providers", "provider"),
    ]
    for folder, kind in folders:
        for path in sorted((BACKEND / folder).rglob("*.php")):
            src = lines(path)
            class_match = next(((i+1, m.group(1)) for i, s in enumerate(src) if (m := re.search(r"\b(?:class|interface|enum)\s+(\w+)", s))), None)
            if not class_match:
                continue
            line, name = class_match
            methods = [{"name":m.group(1),"line":i+1,"signature":s.strip()[:180]} for i,s in enumerate(src) if (m := re.search(r"\b(?:public|protected|private)\s+(?:static\s+)?function\s+(\w+)\s*\(",s))]
            relations = [{"name":methods_name(src,i),"kind":m.group(1),"target":m.group(2),"line":i+1} for i,s in enumerate(src) if (m := re.search(r"\$this->(belongsTo|hasMany|hasOne|belongsToMany|morphMany|morphTo|morphOne)\((\w+)::class",s))]
            calls = sorted(set(re.findall(r"\$this->(\w+)->(\w+)\(","\n".join(src))))
            constructor=re.search(r"function\s+__construct\s*\((.*?)\)\s*\{", "\n".join(src), re.S)
            props={m.group(2):m.group(1) for m in re.finditer(r"\b(?:private|protected|public)\s+(?:readonly\s+)?(?:\?|)([\\\w]+)\s+\$(\w+)",constructor.group(1) if constructor else "")}
            dependencies=[]
            for prop,method in calls:
                typ=props.get(prop)
                if not typ:continue
                short=typ.split("\\")[-1]
                target=bindings.get(short,short)
                call_line=next((i+1 for i,s in enumerate(src) if re.search(r"\$this->"+re.escape(prop)+r"->"+re.escape(method)+r"\(",s)),line)
                dependencies.append({"property":prop,"target":target,"method":method,"ref":ref(rel(path),call_line,method),"confidence":"Verified" if short==target or short in bindings else "Inferred"})
            features = [v for v, pat in [("transaction",r"DB::transaction\("),("cache",r"Cache::|cache\("),("HTTP",r"Http::"),("storage",r"Storage::"),("dispatch",r"\bdispatch\("),("broadcast now",r"ShouldBroadcastNow"),("broadcast queued",r"ShouldBroadcast\b")] if re.search(pat,"\n".join(src))]
            items.append({"id":f"{kind}:{name}","name":name,"kind":kind,"domain":domain_for(name),"ref":ref(rel(path),line,name),"methods":methods,"relations":relations,"calls":calls[:30],"dependencies":dependencies[:50],"features":features,"summary":summary_for(kind,name)})
    return items


def methods_name(src,i):
    for j in range(i,-1,-1):
        m = re.search(r"function\s+(\w+)\(",src[j])
        if m:return m.group(1)
    return "?"


def summary_for(kind,name):
    labels={"controller":"مدخل HTTP؛ ينسق الطلب والرد، وقد يطبق فحصًا تجاريًا مباشرًا.","service":"ينفذ منطق التطبيق أو ينسق المستودعات والتكاملات.","repository":"استعلامات وعمليات حفظ للبيانات.","model":"كيان Eloquent وعلاقاته وحالاته.","validation":"تحقق مدخلات وصلاحية FormRequest قبل Controller.","middleware":"معالجة قبل أو بعد متابعة HTTP pipeline.","event":"حدث يُرسل إلى قناة بث أو مستمع حسب تعريفه.","observer":"يتفاعل مع دورة حياة Eloquent model.","command":"نقطة دخول CLI أو مهمة مجدولة.","mail":"قالب رسالة بريد.","dto":"ينقل بيانات typed بين طبقات التنفيذ.","contract":"واجهة تعرّف اتفاقًا بين caller والتنفيذ.","resource":"يحوّل model إلى HTTP representation.","exception":"نوع خطأ أو نتيجة استثنائية.","provider":"يسجل bindings وobservers وrate limiters عند boot."}
    return labels[kind]


def routes():
    path=BACKEND/"routes/api.php"
    src=lines(path)
    imports=dict(re.findall(r"^use\s+([\\\w]+)\\(\w+);", "\n".join(src), re.M))
    # Import map in the form short class -> full namespace.
    imports={short:ns+"\\"+short for ns,short in re.findall(r"^use\s+([\\\w]+)\\(\w+);", "\n".join(src), re.M)}
    stack=[]; depth=0; out=[]
    for n, raw in enumerate(src,1):
        s=raw.strip()
        if s.startswith("//") or s.startswith("*"):
            continue
        g=re.search(r"Route::(?:(?:prefix\('([^']+)'\)->)?middleware\(([^)]*)\)|prefix\('([^']+)'\))(?:(?:->middleware\(([^)]*)\)))?->group\(function\s*\(\)\s*\{",s)
        if g:
            pre=g.group(1) or g.group(3) or ""
            mids=re.findall(r"['\"]([^'\"]+)['\"]",(g.group(2) or "")+" "+(g.group(4) or ""))
            stack.append((depth+1,pre,mids))
        m=re.search(r"Route::(get|post|put|patch|delete|match|any)\((.+?),\s*\[([^\]]+)\]",s)
        if m:
            method=m.group(1).upper(); arg=m.group(2)
            parts=re.findall(r"['\"]([^'\"]*)['\"]",arg)
            segment="".join(parts)
            prefixes=[p for _,p,_ in stack if p]
            full="/api/"+"/".join([*prefixes,segment.lstrip("/")]).strip("/")
            full=re.sub(r"/+","/",full)
            action=m.group(3)
            cm=re.search(r"([\\\w]+)::class\s*,\s*['\"](\w+)['\"]",action)
            if cm:
                cls=cm.group(1).split("\\")[-1]; fn=cm.group(2)
                direct=re.findall(r"->middleware\(([^)]*)\)",s[m.end():])
                mids=["api group",*[x for _,_,ms in stack for x in ms],*[v for d in direct for v in re.findall(r"['\"]([^'\"]+)['\"]",d)]]
                out.append({"id":f"{method} {full} #{n}","method":method,"path":full,"name":f"{cls}.{fn}","controller":cls,"action":fn,"domain":domain_for(cls),"middleware":mids,"ref":ref(rel(path),n),"coverage":"indexed"})
        elif out and "->middleware(" in s and s.startswith("->middleware("):
            out[-1]["middleware"].extend(re.findall(r"['\"]([^'\"]+)['\"]",s))
        depth+=s.count("{")-s.count("}")
        while stack and depth<stack[-1][0]:stack.pop()
    return out


def web_routes():
    out=[]
    for filename in ("web.php","auth.php"):
        path=BACKEND/"routes"/filename
        src=lines(path)
        group=[];depth=0
        for n,s in enumerate(src,1):
            if s.strip().startswith("//"):continue
            if "Route::middleware(" in s and "->group(function" in s:
                group.append((depth+1,re.findall(r"['\"]([^'\"]+)['\"]",s)))
            m=re.search(r"Route::(get|post|put|patch|delete)\(['\"]([^'\"]+)['\"]\s*,\s*(.+)",s)
            if m:
                method=m.group(1).upper();route="/"+m.group(2).lstrip("/");target=m.group(3)
                cm=re.search(r"(?:[\\\w]+\\)?(\w+)::class(?:\s*,\s*['\"](\w+)['\"])?",target)
                cls=cm.group(1) if cm else "Closure";action=cm.group(2) if cm and cm.group(2) else "__invoke" if cm else "closure"
                mids=["web group",*[x for _,ms in group for x in ms]]
                out.append({"id":f"{method} {route} #{filename}:{n}","method":method,"path":route,"name":f"{cls}.{action}","controller":cls,"action":action,"domain":domain_for(cls),"middleware":mids,"ref":ref(rel(path),n),"coverage":"indexed"})
            elif out and s.strip().startswith("->middleware("):
                out[-1]["middleware"].extend(re.findall(r"['\"]([^'\"]+)['\"]",s))
            depth+=s.count("{")-s.count("}")
            while group and depth<group[-1][0]:group.pop()
    return out


def migrations():
    out=[]
    for path in sorted((BACKEND/"database/migrations").glob("*.php")):
        src=lines(path)
        table=next((m.group(1) for s in src if (m:=re.search(r"Schema::create\(['\"]([^'\"]+)",s))),None)
        if not table:continue
        fields=[]; constraints=[]
        for i,s in enumerate(src,1):
            m=re.search(r"\$table->(\w+)\(['\"]([^'\"]+)['\"]",s)
            if m and m.group(1) not in ("index","unique","foreign"):
                fields.append(m.group(2))
            if "->unique(" in s or "->constrained(" in s or "->foreign(" in s or "->index(" in s:
                constraints.append({"text":s.strip()[:160],"line":i})
        out.append({"name":table,"domain":domain_for(table),"ref":ref(rel(path),next(i for i,s in enumerate(src,1) if "Schema::create" in s)),"fields":fields,"constraints":constraints})
    return out


def step(title,what,why,inp,outcome,file,line,symbol="",failure="",async_type="sync",tx=False,kind="process"):
    return {"title":title,"what":what,"why":why,"input":inp,"output":outcome,"ref":ref("logisti-backend/"+file,line,symbol),"failure":failure,"async":async_type,"transaction":tx,"kind":kind,"confidence":"Verified"}


def flows():
    common=lambda:step("API middleware","يمر الطلب عبر طبقة api: Sanctum stateful وSubstituteBindings وSecurityHeaders وProfileRequests، ومعها throttle:api.","تهيئة الهوية والربط وتحديد المعدل وتغليف الرد.","HTTP request","طلب مهيأ أو 429", "bootstrap/app.php",25,"withMiddleware","429 عند تجاوز الحد؛ ترتيب middleware الداخلي يعتمد على Laravel middleware priority.",kind="middleware")
    auth=lambda:step("auth:sanctum","يتحقق Laravel من هوية صاحب الطلب.","حماية عمليات المستخدم.","Bearer token أو session","User أو 401", "routes/api.php",109,"auth:sanctum","401 JSON عبر bootstrap/app.php.",kind="auth")
    unwind=lambda:step("عودة الاستجابة","SecurityHeaders يضيف headers بعد $next؛ ProfileRequests يضيف headers/logging إذا فُعّل.","توحيد حماية الرد ورصده.","Response","HTTP response", "app/Http/Middleware/SecurityHeaders.php",16,"handle",kind="response")
    return [
      {"id":"warehouse-list","title":"GET /api/warehouses · تصفح المستودعات","domain":"warehousing","endpoint":"GET /api/warehouses","plain":"زائر أو مستخدم يطلب قائمة المستودعات. يفحص النظام معايير البحث، يختار نطاق الرؤية حسب الدور، ثم يعيد النتائج.","steps":[common(),step("Route","يوجه GET /warehouses إلى WarehouseController.index.","تحديد العملية.","query parameters","Controller", "routes/api.php",94,"WarehouseController.index",kind="entry"),step("Validation","WarehouseActionRules.index يتحقق من معايير البحث داخل Controller.","رفض معايير غير صالحة.","query","validated query أو 422","app/Http/Controllers/Api/WarehouseController.php",79,"index","422 عند فشل التحقق.",kind="validation"),step("نطاق الرؤية","Controller يختار getAllAdmin أو getAll أو getAllPublic وفق المستخدم والدور.","عدم كشف مخازن غير نشطة للزائر.","User + filters","query path", "app/Http/Controllers/Api/WarehouseController.php",91,"index",kind="auth"),step("Repository","WarehouseService يفوض pagination إلى WarehouseRepository.","قراءة البيانات حسب النطاق.","filters","warehouse page", "app/Services/WarehouseService.php",41,"getAllPublic",kind="data"),step("Response","WarehouseResource::collection يعيد data وtotalCount.","تقديم القائمة.","page","200 JSON", "app/Http/Controllers/Api/WarehouseController.php",104,"index",kind="response"),unwind()],"branches":[{"id":"validation","title":"معايير غير صحيحة · 422","at":2,"why":"request->validate يرمي ValidationException.","ref":ref("logisti-backend/app/Http/Controllers/Api/WarehouseController.php",79)}]},
      {"id":"warehouse-booking","title":"POST /api/warehouse-bookings · إنشاء حجز","domain":"warehousing","endpoint":"POST /api/warehouse-bookings","plain":"العميل يرسل بيانات الحجز. يتحقق النظام من صحتها ومن توفر المساحة، يحسب السعر، يحفظ الحجز والدفع، ثم ينشئ رابط الدفع إذا لزم.","steps":[common(),auth(),step("Route","الطلب يصل إلى WarehouseBookingController.store.","تحديد معالج الحجز.","JSON body","FormRequest", "routes/api.php",225,"WarehouseBookingController.store",kind="entry"),step("FormRequest","يتحقق من وجود المستودع ونوع التخزين والكمية والمدة وتاريخ البداية.","منع مدخلات غير صالحة قبل Controller.","JSON body","validated data أو 422","app/Http/Requests/WarehouseBooking/StoreWarehouseBookingRequest.php",9,"authorize/rules","403 إذا فشل authorize، 422 إذا فشلت rules.",kind="validation"),step("DTO + Controller","WarehouseBookingDTO.fromRequest ثم WarehouseBookingService.create.","تحويل المدخلات لتنسيق العمل.","validated request","DTO", "app/Http/Controllers/Api/WarehouseBookingController.php",135,"store",kind="process"),step("سعة وسعر","WarehousePricingService.checkAvailability يفحص المساحة والسعر داخل DB::transaction.","رفض الحجز غير الممكن.","warehouse + DTO","price breakdown أو 422", "app/Services/WarehouseBookingService.php",89,"create","ValidationException؛ rollback.",tx=True,kind="rule"),step("حفظ حجز وتنبيه","Repository.create يحفظ الحجز، ثم يرسل تنبيهًا للمزود إن وُجد.","إنشاء الطلب وإبلاغ الشركة.","DTO + pricing","WarehouseBooking", "app/Services/WarehouseBookingService.php",129,"create","أي استثناء يسبب rollback للمعاملة؛ البث الخارجي ليس له rollback مضمون.",tx=True,kind="data"),step("Payment + checkout","ينشئ Payment pending؛ BookingCheckoutService يتجاوز gateway للنقد/التحويل أو ينشئ Moyasar invoice.","بدء التسوية.","booking + amount","checkout URL أو null", "app/Services/WarehouseBookingService.php",140,"create","فشل الفاتورة يرمي ValidationException؛ rollback لكتابة DB.",tx=True,kind="integration"),step("201 response","يرجع بيانات الحجز وcheckout_url.","إتمام طلب الإنشاء.","booking + URL","201 JSON", "app/Http/Controllers/Api/WarehouseBookingController.php",141,"store",kind="response"),unwind()],"branches":[{"id":"unauth","title":"هوية مفقودة · 401","at":1,"why":"auth:sanctum يرفض الطلب.","ref":ref("logisti-backend/bootstrap/app.php",105)},{"id":"validation","title":"مدخلات غير صحيحة · 422","at":3,"why":"FormRequest.rules، أو authorize ينتج 403.","ref":ref("logisti-backend/app/Http/Requests/WarehouseBooking/StoreWarehouseBookingRequest.php",9)},{"id":"capacity","title":"المساحة غير متاحة · 422","at":5,"why":"checkAvailability يعيد available=false فتُرمى ValidationException وتُلغى المعاملة.","ref":ref("logisti-backend/app/Services/WarehouseBookingService.php",106)},{"id":"gateway","title":"فشل Moyasar · 422","at":7,"why":"BookingCheckoutService يرمي ValidationException؛ DB::transaction يتراجع.","ref":ref("logisti-backend/app/Services/BookingCheckoutService.php",30)}]},
      {"id":"bid-accept","title":"POST /api/transportation-bids/{uuid}/accept · قبول عرض","domain":"transportation","endpoint":"POST /api/transportation-bids/{uuid}/accept","plain":"صاحب مهمة النقل يقبل عرضًا معلقًا. يتحقق النظام من الملكية، يحسب المبلغ، ينشئ فاتورة، يحدّث العرض والمهمة، ثم يعيد رابط الدفع.","steps":[common(),auth(),step("Route","يوجه الطلب إلى TransportationBidController.accept.","تحديد العملية.","bid UUID","Controller", "routes/api.php",310,"accept",kind="entry"),step("فحص العرض والملكية","يتأكد من وجود العرض وحالة pending وأن client_id يطابق المستخدم.","منع قبول عرض غير صالح أو غير مملوك.","UUID + User","bid أو 404/422/403", "app/Http/Controllers/Api/TransportationBidController.php",114,"accept","404 أو 422 أو 403.",kind="rule"),step("Payment + invoice","يحسب fees وVAT؛ upsert Payment؛ يستدعي MoyasarService.createInvoice.","تجهيز الدفع.","bid price + settings","Payment + invoice result", "app/Services/TransportationBidService.php",155,"acceptBidForPayment","فشل gateway يعيد result؛ في هذا المسار لا يظهر throw أو transaction، وقد يكون checkout_url null.",kind="integration"),step("تحديث العرض والمهمة","acceptBid يغلق عروضًا pending أخرى؛ يرسل Notification ويحدّث حالة المهمة.","حجز العرض المختار.","bid + payment","updated job", "app/Services/TransportationBidService.php",124,"acceptBidForPayment","استثناء غير معالج؛ لا توجد DB::transaction في هذا method.",kind="data"),step("Response","يرجع checkout_url وTransportationJobResource.","إرجاع نتيجة القبول.","job","200 JSON", "app/Http/Controllers/Api/TransportationBidController.php",133,"accept",kind="response"),unwind()],"branches":[{"id":"notfound","title":"العرض غير موجود · 404","at":3,"why":"getBidByUuid يعيد null.","ref":ref("logisti-backend/app/Http/Controllers/Api/TransportationBidController.php",117)},{"id":"forbidden","title":"ليس صاحب المهمة · 403","at":3,"why":"client_id لا يطابق المستخدم.","ref":ref("logisti-backend/app/Http/Controllers/Api/TransportationBidController.php",128)},{"id":"notpending","title":"العرض غير معلق · 422","at":3,"why":"status !== pending.","ref":ref("logisti-backend/app/Http/Controllers/Api/TransportationBidController.php",121)}]},
      {"id":"moyasar-webhook","title":"POST /api/webhooks/moyasar · تسوية دفع","domain":"payments","endpoint":"POST /api/webhooks/moyasar","plain":"Moyasar يرسل حدث دفع. يحاول النظام ربطه بسجل الدفع أو الكيان، ثم يحدّث الحالة ويرسل تنبيهًا حسب نوع الحدث.","steps":[common(),step("Route + throttle","يوجه webhook إلى WebhookController.handleMoyasar مع throttle:webhooks.","تحديد مسار الاستقبال وتحديد المعدل.","type + data","Controller أو 429", "routes/api.php",106,"handleMoyasar","429 عند تجاوز limiter.",kind="entry"),step("Controller","يمرر type وdata إلى MoyasarWebhookService.handle.","فصل HTTP عن تسوية الدفع.","event payload","status string", "app/Http/Controllers/Api/WebhookController.php",14,"handleMoyasar",kind="process"),step("تعيين الكيان","يقرأ payment/invoice ID وmetadata؛ يحاول fallback من description أو transaction_id.","ربط الحدث بالحجز أو مهمة النقل أو حركة مخزون.","untrusted payload","entity أو ignored", "app/Services/MoyasarWebhookService.php",59,"handle","بدون identifier يعيد ignored؛ لا يظهر فحص توقيع هنا.",kind="rule"),step("تحديث الحالة","يفوض إلى handler خاص بالكيان؛ يغيّر حالة Payment والكيان ويرسل تنبيهات حسب event type.","تسوية النتيجة بعد الدفع.","entity + event","updates + notifications", "app/Services/MoyasarWebhookService.php",138,"handle","كيان غير معروف يسجل warning؛ لا توجد transaction شاملة في handle.",kind="data"),step("Response","Controller يعيد status في 200 JSON حتى إن كانت ignored.","إقرار الاستلام.","status","200 JSON", "app/Http/Controllers/Api/WebhookController.php",21,"handleMoyasar",kind="response"),unwind()],"branches":[{"id":"missing","title":"لا معرّف · ignored","at":3,"why":"لا payment_id ولا invoice_id.","ref":ref("logisti-backend/app/Services/MoyasarWebhookService.php",97)},{"id":"unknown","title":"كيان غير معروف · warning","at":4,"why":"لم يُربط الحدث بكيان معروف؛ يرجع success.","ref":ref("logisti-backend/app/Services/MoyasarWebhookService.php",159)}]},
      {"id":"expire-bids","title":"CLI transportation-bids:expire · انتهاء العروض","domain":"transportation","endpoint":"CLI transportation-bids:expire","plain":"المجدول يشغّل أمرًا كل ساعة. يجد عروض النقل المعلقة التي تجاوزت valid_until ويحوّلها إلى expired.","steps":[step("Schedule","يُسجل الأمر hourly مع onOneServer.","تسوية الحالة المخزنة دوريًا.","scheduler tick","command invocation", "routes/console.php",29,"Schedule::command", "غياب scheduler أو cache lock يترك التحديث مؤجلًا؛ الحالة المقروءة قد تُحسب بالـ accessor.",async_type="scheduled",kind="entry"),step("Command","ExpireTransportationBids.handle يأخذ الوقت الحالي.","مقارنة انتهاء الصلاحية.","clock","Carbon now", "app/Console/Commands/ExpireTransportationBids.php",29,"handle",async_type="scheduled",kind="process"),step("Database update","يحدّث pending مع valid_until غير null وأقل من now إلى expired.","إزالة العروض المنتهية من الحالة المخزنة.","pending bids","affected row count", "app/Console/Commands/ExpireTransportationBids.php",35,"handle",async_type="scheduled",kind="data"),step("Log + CLI output","يسجل عدد العروض ويطبع النتيجة.","ملاحظة التشغيل.","row count","log + console output", "app/Console/Commands/ExpireTransportationBids.php",42,"handle",async_type="scheduled",kind="response")],"branches":[{"id":"none","title":"لا عروض منتهية · 0 rows","at":2,"why":"شرط query لا يجد صفوفًا.","ref":ref("logisti-backend/app/Console/Commands/ExpireTransportationBids.php",35)}]},
    ]


def main():
    try: commit=subprocess.check_output(["git","-C",str(BACKEND),"rev-parse","HEAD"],text=True).strip()
    except Exception: commit="unknown"
    try: dirty=bool(subprocess.check_output(["git","-C",str(BACKEND),"status","--porcelain"],text=True).strip())
    except Exception: dirty=True
    locked=json.loads((BACKEND/"composer.lock").read_text(encoding="utf-8"))
    framework=next((p["version"] for p in locked["packages"] if p["name"]=="laravel/framework"),"^12.0")
    data={"meta":{"title":"MyLogisti · Architecture Explorer","analyzedAt":datetime.now(timezone.utc).isoformat(timespec="seconds"),"commit":commit,"workingTreeModified":dirty,"framework":f"Laravel {framework} (composer.lock) / PHP ^8.2","scope":"Static backend source; current working tree","confidence":"Verified where source is cited"},"domains":DOMAINS,"components":components(),"routes":routes(),"webRoutes":web_routes(),"tables":migrations(),"flows":flows(),"middleware":[{"name":"API group","order":"declared prepend + Laravel framework priority","behavior":"EnsureFrontendRequestsAreStateful, SubstituteBindings, SecurityHeaders, ProfileRequests؛ throttle:api","ref":ref("logisti-backend/bootstrap/app.php",25)},{"name":"auth:sanctum","order":"protected route group","behavior":"يتحقق من الهوية؛ 401 JSON عند الفشل.","ref":ref("logisti-backend/routes/api.php",109)},{"name":"throttle:otp","order":"auth routes","behavior":"5 لكل بريد و20 لكل IP في الدقيقة؛ 429 عند التجاوز.","ref":ref("logisti-backend/app/Providers/AppServiceProvider.php",264)},{"name":"SecurityHeaders","order":"after $next for response","behavior":"يضيف CSP وHSTS عبر HTTPS وعناوين حماية.","ref":ref("logisti-backend/app/Http/Middleware/SecurityHeaders.php",16)},{"name":"ProfileRequests","order":"before and after $next if enabled","behavior":"يعد queries ويضيف debug headers ويسجل البطيء عند تفعيله.","ref":ref("logisti-backend/app/Http/Middleware/ProfileRequests.php",22)}],"integrations":[{"name":"Moyasar","purpose":"إنشاء مدفوعات وفواتير واستقبال webhook","ref":ref("logisti-backend/app/Services/MoyasarService.php",101),"status":"configured integration, runtime unknown"},{"name":"Storage / S3","purpose":"ملفات وروابط رفع موقعة حسب disk","ref":ref("logisti-backend/app/Services/FileUploadService.php",69),"status":"driver selected by runtime config"},{"name":"Broadcast","purpose":"أحداث الرسائل والتنبيهات الفورية","ref":ref("logisti-backend/app/Events/NotificationCreated.php",24),"status":"driver selected by runtime config"},{"name":"Mail queue","purpose":"dispatch closure لإرسال البريد","ref":ref("logisti-backend/app/Services/MailService.php",16),"status":"queue driver and worker runtime unknown"},{"name":"Translation","purpose":"ترجمة حقول مع cache","ref":ref("logisti-backend/app/Services/TranslationService.php",73),"status":"runtime availability unknown"}]}
    for f in data["flows"]:
        if not f["endpoint"].startswith("CLI "):
            entry_idx=next(i for i,s in enumerate(f["steps"]) if s["kind"]=="entry")
            entry=f["steps"].pop(entry_idx)
            f["steps"].insert(0,entry)
            for branch in f["branches"]:
                old=branch["at"]
                branch["at"]=0 if old==entry_idx else old+1 if old<entry_idx else old
            route=next((r for r in data["routes"] if r["method"]+" "+r["path"]==f["endpoint"]),None)
            if route:entry["ref"]=route["ref"]
    reviewed_lines={
        ("warehouse-list","Repository"):46,
        ("bid-accept","Payment + invoice"):138,
        ("bid-accept","تحديث العرض والمهمة"):158,
        ("moyasar-webhook","تعيين الكيان"):49,
    }
    for f in data["flows"]:
        for s in f["steps"]:
            s["ref"]["line"]=reviewed_lines.get((f["id"],s["title"]),s["ref"]["line"])
    apply_english_copy(data)
    data['meta']['title']='MyLogisti Architecture Explorer'
    pillar_order={name:i for i,name in enumerate(('transportation','clearance','warehousing','inventory','identity','payments','communication','catalog','governance'))}
    data['domains'].sort(key=lambda item:pillar_order.get(item['id'],99))
    for f in data["flows"]:
        for r in data["routes"]:
            if f["endpoint"]==r["method"]+" "+r["path"]:r["coverage"]="traced";r["flowId"]=f["id"]
    from discovery_catalog import build_discovery, markdown_matrix
    data["discovery"] = build_discovery(data)
    from erd_extract import build_erd
    data["erd"] = build_erd(data, BACKEND)
    (HERE/"erd-data.json").write_text(json.dumps(data["erd"],ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    (HERE/"discovery-matrix.json").write_text(json.dumps(data["discovery"],ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    (HERE/"discovery-matrix.md").write_text(markdown_matrix(data["discovery"]),encoding="utf-8")
    payload=json.dumps(data,ensure_ascii=False,separators=(",",":"))
    (HERE/"architecture-data.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    template=(HERE/"template.html").read_text(encoding="utf-8")
    brand_mark=base64.b64encode((ROOT/"logisti-web/public/images/Logo.png").read_bytes()).decode("ascii")
    template=template.replace("/*__BRAND_MARK__*/",brand_mark)
    styles="\n".join((HERE/name).read_text(encoding="utf-8") for name in ("explorer.css","visual-refinement.css","revision.css","navigation.css","story-experience.css","discovery-experience.css","erd-experience.css","compact-graphs.css","system-architecture.css","humanize-experience.css"))
    template=template.replace("/*__STYLE__*/",styles)
    app=(HERE/"explorer.js").read_text(encoding="utf-8")
    additions="\n".join((HERE/name).read_text(encoding="utf-8") for name in ("graph-layout.js","graph-ux.js","story.js","content-depth.js","revision.js","story-experience.js","discovery-experience.js","erd-experience.js","compact-graphs.js","system-architecture.js","humanize-experience.js"))
    app=app.replace("\ninit();", "\n"+additions+"\ninit();")
    template=template.replace("/*__APP__*/",app)
    (HERE/"index.html").write_text(template.replace("/*__DATA__*/", "const DATA="+payload.replace("<","\\u003c").replace("&","\\u0026")+";"),encoding="utf-8")
    print(f"Built {len(data['routes'])} API routes, {len(data['webRoutes'])} web routes, {len(data['components'])} components, {len(data['tables'])} tables, {len(data['flows'])} traced flows")


if __name__=="__main__":main()
