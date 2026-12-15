/**
 * @swagger
 * tags:
 *   - name: Discount
 *     description: Discount codes (percentage or fixed, minimum cart amount, usage limit, expiry, per-user codes)
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Discount:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         code:
 *           type: string
 *           example: WELCOME20
 *         type:
 *           type: string
 *           enum: [percentage, fixed]
 *         value:
 *           type: number
 *           example: 20
 *         maxDiscount:
 *           type: integer
 *           example: 500000
 *         minOrderAmount:
 *           type: integer
 *           example: 1000000
 *         maxUses:
 *           type: integer
 *           nullable: true
 *           example: 100
 *         usedCount:
 *           type: integer
 *           example: 12
 *         expiresAt:
 *           type: string
 *           format: date-time
 *         isActive:
 *           type: boolean
 *         userId:
 *           type: string
 *           nullable: true
 *           description: Null means the code works for every user
 *
 *     CreateDiscount:
 *       type: object
 *       required:
 *         - code
 *         - type
 *         - value
 *         - expiresAt
 *       properties:
 *         code:
 *           type: string
 *           description: 3 to 30 characters, letters, digits, - and _. It is stored in uppercase.
 *           example: WELCOME20
 *         type:
 *           type: string
 *           enum: [percentage, fixed]
 *           example: percentage
 *         value:
 *           type: number
 *           description: For percentage a number above 0 up to 100. For fixed an integer amount in Toman.
 *           example: 20
 *         maxDiscount:
 *           type: integer
 *           description: Upper limit of the discount amount in Toman. Only for percentage, rejected for fixed.
 *           example: 500000
 *         minOrderAmount:
 *           type: integer
 *           default: 0
 *           example: 1000000
 *         maxUses:
 *           type: integer
 *           nullable: true
 *           description: Leave empty (or null in JSON) for unlimited
 *           example: 100
 *         expiresAt:
 *           type: string
 *           format: date-time
 *           description: Must be in the future. Send a full date and time, a date only means the start of that day (UTC).
 *           example: "2026-12-31T23:59:59.000Z"
 *         isActive:
 *           type: boolean
 *           default: true
 *         userId:
 *           type: string
 *           nullable: true
 *           description: Make the code usable by one user only. Leave empty for everyone.
 *
 *     ValidateDiscountRequest:
 *       type: object
 *       required:
 *         - code
 *       properties:
 *         code:
 *           type: string
 *           example: WELCOME20
 *
 *     DiscountPreview:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *         data:
 *           type: object
 *           properties:
 *             discountAmount:
 *               type: integer
 *               example: 200000
 *             finalAmount:
 *               type: integer
 *               example: 800000
 *             discount:
 *               type: object
 *               properties:
 *                 code:
 *                   type: string
 *                 type:
 *                   type: string
 *                 value:
 *                   type: number
 */

/**
 * @swagger
 * /api/discounts/validate:
 *   post:
 *     summary: Preview a discount code on my current cart
 *     description: |
 *       The amount is taken from the real cart of the logged-in user,
 *       not from the request. Nothing is applied.
 *       To apply the code use POST /api/cart/discount.
 *     tags:
 *       - Discount
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/ValidateDiscountRequest'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ValidateDiscountRequest'
 *     responses:
 *       200:
 *         description: The code is valid ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DiscountPreview'
 *       400:
 *         description: Empty cart, expired code, usage limit reached or total below the minimum
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: The code belongs to another user
 *       404:
 *         description: Invalid code
 */

/**
 * @swagger
 * /api/discounts:
 *   get:
 *     summary: Get discount codes with filters and pagination (Admin only)
 *     tags:
 *       - Discount
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *       - in: query
 *         name: search
 *         description: Search in the code
 *         schema:
 *           type: string
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [percentage, fixed]
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: expired
 *         description: true for expired codes, false for codes that have not expired
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: exhausted
 *         description: true for codes whose usage limit is reached
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: userId
 *         description: Codes made for this user
 *         schema:
 *           type: string
 *       - in: query
 *         name: forEveryone
 *         description: true for codes that are not tied to a user. It cannot be combined with userId.
 *         schema:
 *           type: boolean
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
 *         name: expiresFrom
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: expiresTo
 *         description: Includes the whole day
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [newest, oldest, expires_asc, expires_desc, most_used]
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
 * /api/discounts:
 *   post:
 *     summary: Create a discount code (Admin only)
 *     tags:
 *       - Discount
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/CreateDiscount'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateDiscount'
 *     responses:
 *       201:
 *         description: Created successfully ✅
 *       400:
 *         description: Validation error
 *       403:
 *         description: Forbidden
 *       404:
 *         description: The user in userId was not found
 *       409:
 *         description: The code already exists
 */

/**
 * @swagger
 * /api/discounts/bulk:
 *   delete:
 *     summary: Delete selected or all discount codes (Admin only, two-step confirmation)
 *     description: |
 *       Deleting is confirmed in two steps.
 *       1. Call without confirmationToken. Nothing is deleted. The response is 428 with the question, the number of codes, a preview of the codes and a confirmationToken valid for 2 minutes.
 *       2. Repeat the same request with the confirmationToken to delete for real.
 *
 *       Send either ids (selected codes) or all=true (every code). With all=true you can add expired=true to delete only the expired codes (expired=false deletes only the codes that have not expired).
 *       Old orders keep their own copy of the code, so they are not affected.
 *       If the number of targets changes between the two steps, the request is rejected with 409 and must be confirmed again.
 *     tags:
 *       - Discount
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/BulkDeleteIds'
 *       - $ref: '#/components/parameters/BulkDeleteAll'
 *       - in: query
 *         name: expired
 *         description: Only with all=true
 *         schema:
 *           type: boolean
 *       - $ref: '#/components/parameters/BulkDeleteConfirmationToken'
 *     responses:
 *       200:
 *         description: Deletion finished ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/BulkDeleteResponse'
 *       400:
 *         description: Invalid query, or invalid or expired confirmationToken
 *       403:
 *         description: Forbidden, or the token belongs to a different request
 *       404:
 *         description: Code not found, or nothing to delete
 *       409:
 *         description: The number of targets changed since the confirmation
 *       428:
 *         $ref: '#/components/responses/BulkDeleteConfirmationRequired'
 *       429:
 *         description: Too many bulk-delete requests
 */

/**
 * @swagger
 * /api/discounts/{id}/toggle:
 *   patch:
 *     summary: Activate or deactivate a discount code (Admin only)
 *     tags:
 *       - Discount
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Status changed ✅
 *       400:
 *         description: Invalid ID
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Code not found
 */

/**
 * @swagger
 * /api/discounts/{id}:
 *   delete:
 *     summary: Delete a discount code (Admin only)
 *     tags:
 *       - Discount
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       204:
 *         description: Deleted successfully ✅
 *       400:
 *         description: Invalid ID
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Code not found
 */
