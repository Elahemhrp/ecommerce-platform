/**
 * @swagger
 * tags:
 *   - name: Interaction
 *     description: User behavior on products. It feeds the recommendation engine.
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Interaction:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         userId:
 *           type: string
 *         productId:
 *           type: string
 *         action:
 *           type: string
 *           enum: [view, click, add_to_cart, wishlist, purchase]
 *         weight:
 *           type: integer
 *           description: view 1, click 2, add_to_cart 3, wishlist 4, purchase 5
 *           example: 1
 *         metadata:
 *           type: object
 *           properties:
 *             timeSpent:
 *               type: integer
 *               description: Seconds on the product page
 *             deviceType:
 *               type: string
 *               enum: [mobile, desktop, tablet]
 *             sessionId:
 *               type: string
 *         createdAt:
 *           type: string
 *           format: date-time
 *
 *     InteractionResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *         data:
 *           $ref: '#/components/schemas/Interaction'
 *
 *     InteractionListResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *         data:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/Interaction'
 *
 *     AddInteraction:
 *       type: object
 *       required:
 *         - productId
 *         - action
 *       properties:
 *         productId:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         action:
 *           type: string
 *           enum: [view, click, wishlist]
 *           example: view
 *         timeSpent:
 *           type: integer
 *           minimum: 0
 *           maximum: 86400
 *           description: Seconds on the product page
 *           example: 45
 *         sessionId:
 *           type: string
 *           maxLength: 100
 *
 *     TopProduct:
 *       type: object
 *       properties:
 *         productId:
 *           type: string
 *         score:
 *           type: integer
 *           description: Sum of the weights of all interactions with the product
 *           example: 1243
 *         interactionCount:
 *           type: integer
 *           example: 420
 *         details:
 *           type: object
 *           description: The full product document
 *
 *     TopProductsResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *         data:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/TopProduct'
 */

/**
 * @swagger
 * /api/interactions:
 *   post:
 *     summary: Record an action of the logged-in user on a product
 *     description: |
 *       Only view, click and wishlist are accepted from the client.
 *       add_to_cart and purchase are recorded by the server, so sending them gives 400.
 *       A repeated view or click on the same product within 10 minutes is not saved again.
 *       In that case the existing record is returned.
 *       A wishlist is a state, so adding a product that is already in the wishlist does not
 *       create a second record; the existing one is returned.
 *       After a new action the recommendations of the user are updated in the background,
 *       about 30 seconds later.
 *     tags:
 *       - Interaction
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/AddInteraction'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AddInteraction'
 *     responses:
 *       201:
 *         description: Action recorded ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InteractionResponse'
 *       400:
 *         description: Validation error, or an action that only the server can record
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/interactions/top-products:
 *   get:
 *     summary: Get the most popular products
 *     description: |
 *       Products are ranked by the sum of the weights of their interactions.
 *       This list is also the fallback of the recommendations for new users.
 *     tags:
 *       - Interaction
 *     security: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         description: Values above 100 are reduced to 100
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *     responses:
 *       200:
 *         description: success ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TopProductsResponse'
 */

/**
 * @swagger
 * /api/interactions/me:
 *   get:
 *     summary: Get my latest interactions
 *     tags:
 *       - Interaction
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         description: Values above 100 are reduced to 100
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 50
 *     responses:
 *       200:
 *         description: success ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InteractionListResponse'
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/interactions/wishlist:
 *   get:
 *     summary: Get my current wishlist
 *     description: |
 *       Every product appears once, newest first. The items have the same shape as /me
 *       (productId is populated with title, slug, price, images and stock).
 *       Products that no longer exist are left out.
 *     tags:
 *       - Interaction
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         description: Values above 100 are reduced to 100
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 100
 *     responses:
 *       200:
 *         description: success ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InteractionListResponse'
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/interactions/wishlist/{productId}:
 *   delete:
 *     summary: Remove a product from my wishlist
 *     description: |
 *       Deletes all wishlist records of the logged-in user for this product.
 *       It is safe to call it again: if the product was not in the wishlist, removed is 0.
 *       The recommendations of the user are updated in the background afterwards.
 *     tags:
 *       - Interaction
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Removed ✅
 *       400:
 *         description: Invalid product ID
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/interactions/admin/user/{userId}:
 *   get:
 *     summary: Get the latest interactions of a user (Admin only)
 *     tags:
 *       - Interaction
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: limit
 *         description: Values above 100 are reduced to 100
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 50
 *     responses:
 *       200:
 *         description: success ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/InteractionListResponse'
 *       400:
 *         description: Invalid user ID
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
