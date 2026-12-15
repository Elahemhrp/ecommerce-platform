/**
 * @swagger
 * tags:
 *   - name: Order
 *     description: Checkout, my orders and order management
 */

/**
 * @swagger
 * components:
 *   parameters:
 *     OrderId:
 *       in: path
 *       name: id
 *       required: true
 *       schema:
 *         type: integer
 *         minimum: 1
 *       description: Order ID
 *   schemas:
 *     Checkout:
 *       type: object
 *       description: |
 *         Every field is optional if the user already has a name and a saved address.
 *         The address falls back to the address saved with PATCH /api/users/location.
 *         The first and last name are required to place an order.
 *         If the user has none, send them here and they are saved in the profile.
 *       properties:
 *         shippingType:
 *           type: string
 *           enum: [normal, express]
 *           default: normal
 *         firstName:
 *           type: string
 *           example: Elahe
 *         lastName:
 *           type: string
 *           example: Moharrampour
 *         address:
 *           type: string
 *           example: Valiasr St, No 10
 *         city:
 *           type: string
 *           example: Tehran
 *         province:
 *           type: string
 *           example: Tehran
 *         postalCode:
 *           type: string
 *           description: 10 digits
 *           example: "1234567890"
 *         recipientPhone:
 *           type: string
 *           description: Recipient mobile number (any common format, stored as 09xxxxxxxxx). Defaults to the account phone.
 *           example: "09123456789"
 *         note:
 *           type: string
 *           maxLength: 500
 *           description: Optional note for the courier
 *           example: Please call before delivery
 *         longitude:
 *           type: number
 *           description: Optional. When `address` is sent, coordinates are NOT taken from the profile location.
 *           example: 51.389
 *         latitude:
 *           type: number
 *           example: 35.6892
 *
 *     OrderItem:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *         productId:
 *           type: string
 *         title:
 *           type: string
 *           description: Title at the time of purchase
 *         quantity:
 *           type: integer
 *         price:
 *           type: number
 *           description: Unit price in Toman at the time of purchase
 *
 *     Order:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *           example: 15
 *         userId:
 *           type: string
 *         totalAmount:
 *           type: number
 *           description: Sum of the items in Toman
 *           example: 2500000
 *         discountAmount:
 *           type: number
 *           example: 200000
 *         discountCode:
 *           type: string
 *           nullable: true
 *         finalAmount:
 *           type: number
 *           description: totalAmount minus discountAmount plus shippingCost
 *           example: 2335000
 *         status:
 *           type: string
 *           enum: [pending, processing, shipped, delivered, cancelled]
 *         paymentStatus:
 *           type: string
 *           enum: [pending, success, failed, refunded]
 *         shippingType:
 *           type: string
 *           enum: [normal, express]
 *         shippingCost:
 *           type: number
 *           example: 35000
 *         estimatedDelivery:
 *           type: string
 *         recipientName:
 *           type: string
 *           nullable: true
 *         recipientPhone:
 *           type: string
 *           nullable: true
 *         deliveryNote:
 *           type: string
 *           nullable: true
 *         deliveryAddress:
 *           type: string
 *         deliveryCity:
 *           type: string
 *         deliveryProvince:
 *           type: string
 *         deliveryPostalCode:
 *           type: string
 *         deliveryLongitude:
 *           type: number
 *         deliveryLatitude:
 *           type: number
 *         refId:
 *           type: string
 *           nullable: true
 *         paidAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/OrderItem'
 *         user:
 *           type: object
 *           nullable: true
 *           description: Only in the admin responses
 *           properties:
 *             firstName:
 *               type: string
 *             lastName:
 *               type: string
 *             phoneNumber:
 *               type: string
 *             email:
 *               type: string
 *
 *     UpdateOrderStatus:
 *       type: object
 *       required:
 *         - status
 *       properties:
 *         status:
 *           type: string
 *           enum: [shipped, delivered, cancelled]
 *           example: shipped
 */

/**
 * @swagger
 * /api/orders/checkout:
 *   post:
 *     summary: Create an order from my cart and get the payment link
 *     description: |
 *       Stock and the discount usage are reserved for 30 minutes.
 *       Open paymentUrl to pay. The gateway then calls GET /api/payment/verify.
 *       An order that is not paid within 30 minutes is cancelled automatically
 *       and the reserved stock and discount usage are released.
 *       A user without a first and last name must send them here.
 *     tags:
 *       - Order
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/Checkout'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Checkout'
 *     responses:
 *       200:
 *         description: Order created, the data has orderId, finalAmount and paymentUrl ✅
 *       400:
 *         description: Empty cart, no delivery address, no first and last name, not enough stock or invalid discount
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: A product of the cart no longer exists
 *       409:
 *         description: The usage limit of the discount code was just reached
 *       502:
 *         description: The payment gateway did not answer
 */

/**
 * @swagger
 * /api/orders/my-orders:
 *   get:
 *     summary: Get my orders with filters and pagination
 *     tags:
 *       - Order
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, processing, shipped, delivered, cancelled]
 *       - in: query
 *         name: paymentStatus
 *         schema:
 *           type: string
 *           enum: [pending, success, failed, refunded]
 *       - in: query
 *         name: minAmount
 *         description: Minimum final amount in Toman
 *         schema:
 *           type: number
 *       - in: query
 *         name: maxAmount
 *         description: Maximum final amount in Toman
 *         schema:
 *           type: number
 *       - in: query
 *         name: createdFrom
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: createdTo
 *         description: Includes the whole day
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [newest, oldest, amount_desc, amount_asc]
 *           default: newest
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid query parameter
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/orders/my-orders/{id}:
 *   get:
 *     summary: Get one of my orders with its items and payments
 *     tags:
 *       - Order
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/OrderId'
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid ID
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Order not found or belongs to another user
 */

/**
 * @swagger
 * /api/orders/my-orders/{id}/cancel:
 *   patch:
 *     summary: Cancel my unpaid order
 *     description: |
 *       Only an order that is still unpaid can be cancelled.
 *       The reserved stock and discount usage are released.
 *     tags:
 *       - Order
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/OrderId'
 *     responses:
 *       200:
 *         description: Order cancelled ✅
 *       400:
 *         description: Invalid ID
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Order not found or belongs to another user
 *       409:
 *         description: The order is already paid or cancelled
 */

/**
 * @swagger
 * /api/orders/admin/all:
 *   get:
 *     summary: Get all orders with filters and pagination (Admin only)
 *     description: |
 *       Every order has a user object with the name and phone number.
 *       The search text matches the order ID, refId, authority or discount code.
 *     tags:
 *       - Order
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, processing, shipped, delivered, cancelled]
 *       - in: query
 *         name: paymentStatus
 *         schema:
 *           type: string
 *           enum: [pending, success, failed, refunded]
 *       - in: query
 *         name: shippingType
 *         schema:
 *           type: string
 *           enum: [normal, express]
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: discountCode
 *         schema:
 *           type: string
 *       - in: query
 *         name: hasDiscount
 *         description: true for orders that used a discount code
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: minAmount
 *         schema:
 *           type: number
 *       - in: query
 *         name: maxAmount
 *         schema:
 *           type: number
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: createdFrom
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: createdTo
 *         description: Includes the whole day
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: paidFrom
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: paidTo
 *         description: Includes the whole day
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [newest, oldest, amount_desc, amount_asc]
 *           default: newest
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid query parameter
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */

/**
 * @swagger
 * /api/orders/admin/{id}:
 *   get:
 *     summary: Get an order with items, payments and user (Admin only)
 *     tags:
 *       - Order
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/OrderId'
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid ID
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Order not found
 */

/**
 * @swagger
 * /api/orders/admin/{id}/status:
 *   patch:
 *     summary: Change the status of an order (Admin only)
 *     description: |
 *       Allowed changes are processing to shipped, shipped to delivered,
 *       and pending to cancelled.
 *       An order becomes processing only through a successful payment.
 *       A paid order cannot be cancelled here because refunds are not supported yet.
 *     tags:
 *       - Order
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/OrderId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/UpdateOrderStatus'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateOrderStatus'
 *     responses:
 *       200:
 *         description: Status changed ✅
 *       400:
 *         description: Invalid ID or status
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Order not found
 *       409:
 *         description: This status change is not allowed
 */
