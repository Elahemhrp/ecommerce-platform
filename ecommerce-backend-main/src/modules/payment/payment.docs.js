/**
 * @swagger
 * tags:
 *   - name: Payment
 *     description: Payment callback and payment history
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Payment:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *         orderId:
 *           type: integer
 *         userId:
 *           type: string
 *         amount:
 *           type: number
 *           description: Amount in Toman
 *           example: 2335000
 *         authority:
 *           type: string
 *         refId:
 *           type: string
 *           nullable: true
 *           description: Tracking code of the bank after a successful payment
 *         status:
 *           type: string
 *           enum: [pending, success, failed, refunded]
 *         gateway:
 *           type: string
 *           enum: [zarinpal, idpay, nextpay]
 *         paidAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         errorMessage:
 *           type: string
 *           nullable: true
 *         Order:
 *           type: object
 *           description: Short summary of the order
 *           properties:
 *             id:
 *               type: integer
 *             status:
 *               type: string
 *             paymentStatus:
 *               type: string
 *             finalAmount:
 *               type: number
 *         user:
 *           type: object
 *           nullable: true
 *           description: Only in the admin list
 *           properties:
 *             firstName:
 *               type: string
 *             lastName:
 *               type: string
 *             phoneNumber:
 *               type: string
 *             email:
 *               type: string
 */

/**
 * @swagger
 * /api/payment/verify:
 *   get:
 *     summary: Payment gateway callback
 *     description: |
 *       The gateway redirects the user here after the payment, so this is not
 *       called by the frontend. Authority and Status are sent by the gateway.
 *       When Status is not OK, the payment and the order are cancelled and the
 *       reserved stock is released. After a successful payment the order becomes
 *       processing and the cart is cleared.
 *     tags:
 *       - Payment
 *     parameters:
 *       - in: query
 *         name: Authority
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: Status
 *         description: OK for a payment that was made
 *         schema:
 *           type: string
 *           example: OK
 *     responses:
 *       200:
 *         description: Payment verified, the data has orderId and refId ✅
 *       400:
 *         description: Cancelled by the user, or rejected by the bank
 *       404:
 *         description: Transaction not found
 *       502:
 *         description: The gateway did not answer, try again
 */

/**
 * @swagger
 * /api/payment/my-payments:
 *   get:
 *     summary: Get my payments with filters and pagination
 *     tags:
 *       - Payment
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
 *           enum: [pending, success, failed, refunded]
 *       - in: query
 *         name: gateway
 *         schema:
 *           type: string
 *           enum: [zarinpal, idpay, nextpay]
 *       - in: query
 *         name: orderId
 *         schema:
 *           type: integer
 *       - in: query
 *         name: minAmount
 *         schema:
 *           type: number
 *       - in: query
 *         name: maxAmount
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
 * /api/payment/admin/all:
 *   get:
 *     summary: Get all payments with filters and pagination (Admin only)
 *     description: The search text matches the authority or the refId.
 *     tags:
 *       - Payment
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
 *           enum: [pending, success, failed, refunded]
 *       - in: query
 *         name: gateway
 *         schema:
 *           type: string
 *           enum: [zarinpal, idpay, nextpay]
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: orderId
 *         schema:
 *           type: integer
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
