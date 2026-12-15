# ZarinShop Storefront & User Panel

Role & Objective: Complete Customer Storefront & User Panel (/, /products/*, /cart, /checkout, /dashboard/*)

You are a Senior Frontend Architect and UI/UX Designer. Build the complete, production-ready, RTL Persian Customer-Facing E-Commerce Storefront and User Account Panel in React, TypeScript, Tailwind CSS, Lucide Icons, Leaflet/OpenStreetMap, and shadcn/ui, fully integrated with our Node.js/Express hybrid (MongoDB + MySQL + Redis) REST API backend.

1. Design System, Localization & Portfolio Demo Mode

 * RTL & Language: 100% fluent Persian (فارسی) with <html lang="fa" dir="rtl">.

 * Typography: Load Google Font Vazirmatn and apply it globally across all components.

 * Color Palette (Luxury Navy Blue & Warm Gold):

   * Primary / Surface Dark: Deep Navy Blue (#0F172A / slate-900 and #1E293B / slate-800).

   * Accent / Primary Action: Warm Gold / Amber (#D97706 / amber-600 and #F59E0B / amber-500).

   * Background: Crisp off-white (#F8FAFC) in Light Mode, Deep Navy (#0B1120) in Dark Mode (include a Light/Dark toggle in the header).

   * Semantic Status Badges: Emerald (success / approved / delivered / inStock / isVerifiedPurchase), Amber (pending / open / medium), Sky (processing / shipped / answered), Rose (failed / rejected / cancelled / critical / outOfStock).

 * Formatting Utilities:

   * Prices: Number(amount).toLocaleString('fa-IR') + ' تومان'.

   * Dates: Jalali (Shamsi) format via new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).

   * Digits: Accept both Persian (۰-۹), Arabic (٠-٩), and English (0-9) digits in all inputs, and normalize to English digits when building query strings or numeric payloads.

 * Portfolio Demo Fallback Mode:

   * If the backend at import.meta.env.VITE_API_BASE_URL || "http://localhost:3000" is unreachable, automatically fall back to rich, realistic Persian mock data (categories, products with dynamic options, facet filters, reviews, recommendations, cart, orders, payments, and support tickets) so the entire storefront and user panel remain 100% interactive for portfolio visitors. Include a subtle header badge to switch between "اتصال زنده به سرور" and "حالت پیش‌نمایش (دمو)".

2. Core Backend Integration Rules

 * HTTP Client & Authentication:

   * Base URL: import.meta.env.VITE_API_BASE_URL || "http://localhost:3000".

   * Always send withCredentials: true / credentials: "include" (backend sets an httpOnly cookie named token) AND attach Authorization: Bearer <token> from localStorage.

   * Fetch current user session on app load via GET /api/auth/me.

 * Standard API Response & Error Parsing:

   * Response wrapper: { success: boolean, message: string, data?: T, pagination?: any, meta?: Record<string, any>, errors?: string[] }.

   * Validation Error Parsing: The backend joins multiple Joi validation messages with " | " (e.g., "رمز عبور باید حداقل ۶ کاراکتر باشد. | فرمت ایمیل نامعتبر است."). Always split error.response?.data?.message by " | " and display each message cleanly in toast notifications or form alerts.

   * HTTP 204 No Content: DELETE /api/cart and DELETE /api/reviews/:id return HTTP 204 with an empty body.

 * Hybrid Database IDs (MongoDB vs MySQL):

   * MongoDB Models (User, Category, Option, Product, Review, Discount, Interaction) use _id (24-char hex string ^[0-9a-fA-F]{24}$).

   * MySQL Models (Order, OrderItem, Payment, Ticket, Message) use id (positive integer).

 * Pagination Normalization:

   * GET /api/products returns pagination: { total, page, totalPages }.

   * All other paginated endpoints (/api/reviews/..., /api/orders/my-orders, /api/payment/my-payments, /api/support) return pagination: { totalItems, totalPages, currentPage, limit, hasNextPage, hasPrevPage }.

   * Build a unified <Pagination/> component that handles both formats seamlessly.

 * Query Parameter Sanitization:

   * Strip empty strings "", null, and undefined before sending query params.

   * Ensure date ranges (createdFrom <= createdTo) and numeric ranges (minPrice <= maxPrice, minAmount <= maxAmount) are valid before sending, as the backend rejects inverted ranges with 400.

3. Authentication Flows (/login, /register, /forgot-password & Auth Modal)

3.1. Send OTP & Verify OTP (Passwordless Login / Auto-Signup)

 * Step 1 (POST /api/auth/send-otp):

   * Body: { phoneNumber: string } (accepts 0912..., +98912..., 0098..., 98..., or Persian digits ۰۹۱۲...).

   * Response 200: data: { expiresInSeconds: 120, otp?: string }.

   * Dev Helper: If data.otp is present in the response, display a helpful dev-toast/badge with the 5-digit OTP code so testers can copy it immediately.

   * Show a 120-second expiry timer and enforce the backend's 60-second resend cooldown (429 TooManyRequests if requested earlier).

 * Step 2 (POST /api/auth/verify-otp):

   * Body: { phoneNumber: string, otp: string } (5 digits, accepts Persian digits).

   * Response: 201 Created (data: { token, user, isNewUser: true }) for new users, or 200 OK (data: { token, user, isNewUser: false }) for existing users.

   * Note: After 5 wrong OTP attempts, the backend burns the OTP and returns 429 — prompt the user to request a new code.

3.2. Full Registration with Password (POST /api/auth/register)

 * First request OTP via POST /api/auth/send-otp.

 * Submit POST /api/auth/register with body:

   * phoneNumber: string (required)

   * otp: 5-digit string (required)

   * password: string (required, 6..30 chars)

   * firstName: string (optional, 2..50 chars)

   * lastName: string (optional, 2..50 chars)

   * email: string (optional, valid email)

 * Response 201: data: { token, user }. Handle 409 Conflict for duplicate phone or email.

3.3. Password Login (POST /api/auth/login)

 * Body: { identifier: string, password: string } where identifier accepts either a phone number or an email address.

 * Response 200: data: { token, user }. Handle 401 (wrong credentials or OTP-only user without password) and 403 ("حساب کاربری شما مسدود شده است").

3.4. Forgot & Reset Password (/forgot-password)

 * Step 1 (POST /api/auth/forgot-password): Body { phoneNumber }. Returns 200 (if data?.otp is returned in dev mode, show it in a dev toast).

 * Step 2 (POST /api/auth/reset-password): Body { phoneNumber, otp, newPassword (6..30 chars) }. Invalidates all previous tokens (passwordChangedAt) and redirects to login.

3.5. Session Check & Logout

 * GET /api/auth/me: Fetches current authenticated user profile.

 * POST /api/auth/logout: Clears auth cookie and local token.

4. Public Storefront, Catalog, Recommendations & Product Details

4.1. Header, Mega Menu & Category Hierarchy (/api/categories)

 * Fetch all active categories via GET /api/categories (or root categories via GET /api/categories?parent=root and subcategories via GET /api/categories/:id/children).

 * Build a multi-level RTL Mega Menu sorted by order.

 * Support category lookup by slug (GET /api/categories/slug/:slug) and by ID (GET /api/categories/:id), displaying category title, description, image, and metaTitle/metaDescription.

 * Header includes live search input, Cart drawer trigger with item count badge, Wishlist shortcut, User Profile menu (linking to /dashboard), and if user.role === "admin", a gold button linking to /admin.

4.2. Home Page (/) — AI Recommendations & Popular Products

 * Hero Showcase & Root Categories Grid (GET /api/categories?parent=root).

 * Personalized Hybrid Recommendations Section (/api/recommendations):

   * For logged-in users, call GET /api/recommendations/my-recommendations.

   * Response: data: Product[] (up to 10 in-stock products with populated categoryId: { _id, title, slug }), meta: { count: number, isColdStart: boolean }, message: string.

   * If meta.isColdStart === false, display section header "پیشنهادات هوشمند اختصاصی شما" (Hybrid Collaborative + Content-Based engine).

   * If meta.isColdStart === true, display "پرفروش‌ترین محصولات (پیشنهاد اولیه)".

   * Provide a "بروزرسانی پیشنهادات" button calling POST /api/recommendations/refresh. If the user clicks it within 60 seconds, handle 429 TooManyRequests by showing the remaining cooldown seconds from the backend message.

 * Most Popular Products Section (GET /api/interactions/top-products?limit=10):

   * Public endpoint returning data: Array<{ productId: string, score: number, interactionCount: number, details: Product }>.

   * Render product cards using item.details and show a popularity badge with item.score and item.interactionCount.

4.3. Product Catalog & Dynamic Faceted Filtering (/products & /category/:slug)

 * Faceted Filter Sidebar (GET /api/products/filters):

   * Call GET /api/products/filters (with ?category=<categoryId> when a category is selected).

   * Response data:

     {

  price: { min: number | null; max: number | null };

  totalProducts: number;

  inStockCount: number;

  options: Array<{

    key: string;

    title: string;

    type: "string" | "number" | "boolean" | "select" | "multiselect";

    unit: string | null;

    inherited: boolean;

    min?: number | null; // when type === "number"

    max?: number | null; // when type === "number"

    values?: Array<{ value: string | boolean; count: number }>; // when type !== "number"

  }>;

}



   * Render:

     * Stats bar showing totalProducts کل کالاها and inStockCount کالای موجود.

     * Price Range Slider & inputs (minPrice, maxPrice) bounded by price.min and price.max.

     * "فقط کالاهای موجود" toggle (inStock=true).

     * Tags Filter (tags=tag1,tag2, max 10 comma-separated tags).

     * Dynamic Category Attribute Filters (only active when category is selected):

       * For option.type === "number": Render min/max inputs sending options[<key>][min]=...&options[<key>][max]=... along with option.unit.

       * For option.type === "select" | "multiselect" | "string" | "boolean": Render multi-checklists from option.values showing { value, count } badges and sending options[<key>]=val1,val2.

 * Product Grid & Sorting (GET /api/products):

   * Query params: page, limit, search, category, minPrice, maxPrice, inStock, tags, createdFrom, createdTo, sort, and options[...].

   * Sort tabs: "newest" (جدیدترین), "bestselling" (پرفروش‌ترین), "popular" (پربازدیدترین), "price_asc" (ارزان‌ترین), "price_desc" (گران‌ترین), "oldest" (قدیمی‌ترین).

4.4. Product Detail Page (/product/:slug)

 * Fetch Product: GET /api/products/slug/:slug (or GET /api/products/:id).

 * Automatic User Behavior Tracking (POST /api/interactions):

   * When a logged-in user views a product page, automatically call POST /api/interactions with { productId: product._id, action: "view", sessionId }. Track time spent on the page and send timeSpent (integer seconds 0..86400).

   * Provide a "افزودن به علاقه‌مندی‌ها (Wishlist)" button that calls POST /api/interactions with { productId: product._id, action: "wishlist" } (weight 4).

   * When clicking special CTAs or gallery thumbnails, optionally record action: "click" (weight 2; backend deduplicates repeated view and click within 10 minutes).

 * Dynamic Technical Specifications Table:

   * Call GET /api/options/category/${product.categoryId._id} to get option metadata (title, key, type, unit, guide, inherited).

   * Render product.options using the Persian title and unit (e.g. حافظه رم: 16 GB, booleans as دارد / ندارد, arrays joined with ، ).

 * Product Ratings & Reviews Section (/api/reviews):

   * Rating Summary (GET /api/reviews/product/:productId/summary):

     * Response data: { average: number, total: number, distribution: { "5": number, "4": number, "3": number, "2": number, "1": number } }. Render a 5-star breakdown progress bar card.

   * Approved Reviews List (GET /api/reviews/product/:productId):

     * Query filters: page, limit, rating (1..5), verified (true for real buyers only, false for others), sort ("newest" | "oldest" | "rating_desc" | "rating_asc").

     * Response includes data: Review[], pagination, and meta: { avgRating, totalReviews }.

     * Display reviewer name (review.userId.firstName, lastName), star rating, Jalali date, comment, and a green "خریدار واقعی محصول" badge when review.isVerifiedPurchase === true.

   * Submit Review Form (POST /api/reviews):

     * Body: { productId: product._id, rating: 1..5, comment: string (10..2000 chars) }.

     * Show success message: "نظر شما با موفقیت ثبت شد و پس از تایید مدیریت نمایش داده می‌شود". Handle 409 Conflict if the user already reviewed this product.

5. Shopping Cart, Discount Codes, Checkout & Payment Callback

5.1. Redis Shopping Cart (/cart & Cart Drawer — /api/cart)

 * GET /api/cart:

   * Returns data:

     {

  items: Array<{

    productId: string;

    title: string;

    slug: string;

    price: number;

    quantity: number;

    image: string | null;

    stock: number;

    itemTotal: number;

  }>;

  discount: {

    code: string;

    type: "percentage" | "fixed";

    value: number;

    discountAmount: number;

  } | null;

  totalAmount: number;

  discountAmount: number;

  finalAmount: number;

}



 * Cart Actions:

   * Add to Cart (POST /api/cart): Body { productId: string, quantity: number (1..100) }. (Automatically records add_to_cart interaction in backend).

   * Update Quantity (PUT /api/cart/:productId): Body { quantity: number (1..100) }.

   * Remove Single Item (DELETE /api/cart/:productId): Returns updated cart (200 OK).

   * Clear Entire Cart (DELETE /api/cart): Returns 204 No Content.

 * Discount Code Preview & Application:

   * Preview Button (POST /api/discounts/validate): Body { code: string }. Previews { discountAmount, finalAmount, discount: { code, type, value } } on the user's cart without applying it.

   * Apply Button (POST /api/cart/discount): Body { code: string }. Attaches discount to the Redis cart and returns updated cart with data.discount.discountAmount and data.finalAmount.

   * Remove Discount Button (DELETE /api/cart/discount): Removes discount from cart (data.discount = null).

5.2. Checkout & Zarinpal Payment (/checkout & /payment/verify)

 * Checkout Form (POST /api/orders/checkout):

   * Pre-fill fields from logged-in user's profile (GET /api/users/profile):

     * shippingType: "normal" (ارسال عادی: ۳ تا ۵ روز کاری — 35,000 تومان) | "express" (ارسال پیشتاز: ۱ تا ۲ روز کاری — 75,000 تومان).

     * firstName: string (2..50 chars — required if user.firstName is empty; backend automatically saves it to user's profile!)

     * lastName: string (2..50 chars — required if user.lastName is empty; backend automatically saves it to user's profile!)

     * province: string (falls back to user.location?.province)

     * city: string (falls back to user.location?.city)

     * address: string (required if user has no saved location.address or user.address)

     * postalCode: 10-digit string ^\d{10}$ (falls back to user.location?.postalCode)

     * longitude (-180..180) & latitude (-90..90) (falls back to user.location?.coordinates)

   * Show live invoice calculation: finalAmount = Math.max(0, cart.totalAmount - cart.discountAmount) + shippingCost.

   * Note: Explain to the user that submitting checkout reserves stock and discount capacity for 30 minutes.

   * Response (200 OK): data: { orderId: number, finalAmount: number, shippingCost: number, estimatedDelivery: string, paymentUrl: string }.

   * Interactive Gateway Simulator Modal: When paymentUrl is returned, extract authority = paymentUrl.split("/").pop() and display a modal with 3 options so portfolio visitors can test both local and sandbox flows:

     * "ورود به درگاه زرین‌پال" (opens paymentUrl)

     * "شبیه‌سازی پرداخت موفق بانک (Status=OK)" -> navigates to /payment/verify?Authority=${authority}&Status=OK

     * "شبیه‌سازی انصراف / خطای بانک (Status=NOK)" -> navigates to /payment/verify?Authority=${authority}&Status=NOK

 * Payment Callback Page (/payment/verify):

   * Reads Authority and Status from URL query parameters and calls GET /api/payment/verify?Authority=...&Status=....

   * On 200 OK: Shows a celebratory receipt with data.orderId and data.refId (کد رهگیری بانک), refreshes the cart state (which the backend automatically cleared), and links to /dashboard/orders/${data.orderId}.

   * On 400 / 502: Shows a clear failure/cancellation card explaining that the order was cancelled and reserved product stock and discount usage were automatically released.

6. Customer Account Panel (/dashboard/*)

Build a responsive RTL dashboard layout with a sidebar navigation containing 6 complete sections:

Section 1: پروفایل من (/dashboard/profile)

 * Endpoints: GET /api/users/profile & PATCH /api/users/profile.

 * Display Read-Only Info: phoneNumber, role, isActive, lastLogin, createdAt.

 * Editable Fields (min 1 field):

   * firstName (2..50 chars)

   * lastName (2..50 chars)

   * email (valid email, 409 if taken by another user)

   * address (max 500 chars)

   * avatar (valid image URI with live avatar preview)

 * Backend $unset Feature: Sending null or "" for email, address, or avatar removes that field in MongoDB ($unset). Provide explicit "حذف ایمیل", "حذف آدرس", and "حذف تصویر پروفایل" buttons that send null for those fields.

 * Strict Rule: Never send role or phoneNumber in PATCH /api/users/profile (backend rejects them with 400).

Section 2: آدرس و موقعیت مکانی روی نقشه (/dashboard/location)

 * Endpoint: PATCH /api/users/location.

 * Behavior: Replaces the entire user.location GeoJSON object ({ type: "Point", coordinates: [longitude, latitude], province, city, address, postalCode }); unsent optional text fields are cleared.

 * Fields & Interactive Map:

   * Interactive Leaflet/OpenStreetMap picker (defaulting to Tehran [35.6892, 51.3890] or current user.location.coordinates).

   * longitude: number (-180 to 180, required) — coordinates[0]

   * latitude: number (-90 to 90, required) — coordinates[1]

   * province: string (max 100)

   * city: string (max 100)

   * address: string (max 500)

   * postalCode: string (10 digits ^\d{10}$)

Section 3: امنیت و رمز عبور (/dashboard/security)

 * Endpoint: PATCH /api/users/change-password.

 * Fields:

   * currentPassword: string (optional for users who registered via OTP and are setting a password for the first time; required for users who already have a password!)

   * newPassword: string (required, 6..30 chars, must be different from currentPassword)

 * Token Renewal: The backend invalidates all older tokens upon password change and returns 200 OK with data: { token } plus a new cookie. Immediately update the token in localStorage/auth state so the user's session continues uninterrupted.

Section 4: سفارش‌های من و جزئیات فاکتور (/dashboard/orders)

 * List Endpoint: GET /api/orders/my-orders.

   * Query Filters:

     * status: "" | "pending" | "processing" | "shipped" | "delivered" | "cancelled"

     * paymentStatus: "" | "pending" | "success" | "failed" | "refunded"

     * minAmount & maxAmount (finalAmount range in Toman)

     * createdFrom & createdTo (ISO dates)

     * sort: "newest" | "oldest" | "amount_desc" | "amount_asc"

     * page, limit

 * Order Details Modal / Page (GET /api/orders/my-orders/:id):

   * Displays Order id (integer), status stepper (pending -> processing -> shipped -> delivered or cancelled), paymentStatus, shippingType (normal / express), shippingCost, estimatedDelivery, totalAmount, discountCode, discountAmount, finalAmount, refId, paidAt, delivery address (deliveryProvince, deliveryCity, deliveryAddress, deliveryPostalCode, deliveryLatitude, deliveryLongitude), itemized list (order.items: productId, title, quantity, price), and payment attempts (order.payments: id, amount, status, gateway, refId, paidAt, createdAt).

 * Cancel Unpaid Order (PATCH /api/orders/my-orders/:id/cancel):

   * Render a "لغو سفارش و آزادسازی موجودی" button ONLY when order.status === "pending" and order.paymentStatus === "pending".

Section 5: تاریخچه تراکنش‌های مالی (/dashboard/payments)

 * Endpoint: GET /api/payment/my-payments.

 * Query Filters:

   * status: "" | "pending" | "success" | "failed" | "refunded"

   * gateway: "" | "zarinpal" | "idpay" | "nextpay"

   * orderId: positive integer

   * minAmount & maxAmount

   * createdFrom & createdTo

   *sort: "newest" | "oldest" | "amount_desc" | "amount_asc"  

*page, limit  

Table Columns: Payment id, Linked Order (payment.Order?.id, status, finalAmount — clickable to open Order Details), Amount (amount), Gateway badge, Authority, Ref ID (refId), Status badge, Paid At (paidAt), Created At.  

Section 6: نظرات من، بازدیدهای اخیر و تیکت‌های پشتیبانی (/dashboard/reviews, /dashboard/activity, /dashboard/support)

Sub-section A — نظرات من (/dashboard/reviews):

Endpoint: GET /api/reviews/my-reviews with query { page, limit, status?: "pending" | "approved" | "rejected" }.  

Displays each review with product card (review.productId.title, slug, images), star rating (1..5), isVerifiedPurchase badge, status badge (در انتظار تایید, تایید شده, رد شده), comment, and createdAt.  

Delete Review Button: Calls DELETE /api/reviews/:id (204 No Content).  

Sub-section B — بازدیدها و علاقه‌مندی‌های اخیر (/dashboard/activity):

Endpoint: GET /api/interactions/me?limit=50.  

Displays user's recorded interactions (view, click, add_to_cart, wishlist, purchase) with product link (interaction.productId.title, slug, price), action badge, device type (metadata.deviceType), timeSpent, and timestamp.  

Sub-section C — تیکت‌های پشتیبانی (/dashboard/support):

Tickets List (GET /api/support):

Query filters: status ("open" | "pending" | "answered" | "closed"), priority ("low" | "medium" | "high" | "critical"), category ("payment" | "order" | "product" | "technical" | "other"), orderId (integer), search (in subject), createdFrom, createdTo, sort ("updated" | "newest" | "oldest" | "priority"), page, limit.  

Create New Ticket Modal (POST /api/support):

Fields: subject (required, 3..200 chars), category (dropdown), priority (dropdown), orderId (optional dropdown populated from the user's own orders via GET /api/orders/my-orders — backend validates ownership and returns 404 if order belongs to someone else), and text (first message, required, 5..5000 chars).  

Ticket Chat Conversation View (GET /api/support/:id):

Displays Ticket id (integer), subject, category, priority badge, status badge, orderId, and closedAt.  

Renders chat bubbles for ticket.messages (id, senderId, senderRole: "user" vs "admin", text, isRead, createdAt) with read-receipt checkmarks (✓✓ when isRead === true; opening the ticket automatically marks admin messages as read in the database).  

Send Reply (POST /api/support/:id/messages): Body { text: string (1..5000 chars) }. Updates ticket status to "pending". Disable the input and show "این تیکت بسته شده است" if ticket.status === "closed".  

Close Ticket (PATCH /api/support/:id/close): Allows the user to close their own ticket.

## Development

```sh
npm install
npm run dev
```
