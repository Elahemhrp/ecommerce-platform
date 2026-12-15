/**
 * @swagger
 * tags:
 *   - name: Cart
 *     description: Shopping cart of the logged-in user
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     CartItem:
 *       type: object
 *       properties:
 *         productId:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         title:
 *           type: string
 *           example: iPhone 15
 *         price:
 *           type: number
 *           description: Unit price in Toman when the item was added
 *           example: 55000000
 *         quantity:
 *           type: integer
 *           example: 2
 *
 *     Cart:
 *       type: object
 *       properties:
 *         items:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/CartItem'
 *         totalAmount:
 *           type: number
 *           description: Sum of price times quantity of all items
 *           example: 110000000
 *         finalAmount:
 *           type: number
 *           description: totalAmount minus the discount, without the shipping cost
 *           example: 88000000
 *         discount:
 *           type: object
 *           nullable: true
 *           properties:
 *             code:
 *               type: string
 *               example: WELCOME20
 *             discountAmount:
 *               type: number
 *               example: 22000000
 *             type:
 *               type: string
 *               enum: [percentage, fixed]
 *             value:
 *               type: number
 *               example: 20
 *
 *     CartResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *         data:
 *           $ref: '#/components/schemas/Cart'
 *
 *     AddToCart:
 *       type: object
 *       required:
 *         - productId
 *       properties:
 *         productId:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         quantity:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 1
 *           description: Added to the current quantity when the product is already in the cart
 *           example: 1
 *
 *     UpdateCartItem:
 *       type: object
 *       required:
 *         - quantity
 *       properties:
 *         quantity:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           description: The new quantity. It replaces the old one.
 *           example: 3
 *
 *     ApplyCartDiscount:
 *       type: object
 *       required:
 *         - code
 *       properties:
 *         code:
 *           type: string
 *           example: WELCOME20
 */

/**
 * @swagger
 * /api/cart:
 *   get:
 *     summary: Get my cart
 *     description: |
 *       The cart is kept for 7 days after its last change.
 *       Prices in the cart are the prices when the items were added.
 *       The checkout always uses the current prices of the products.
 *     tags:
 *       - Cart
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: success ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/cart:
 *   post:
 *     summary: Add a product to my cart
 *     description: |
 *       The price and title are read from the product, not from the request.
 *       A product that is out of stock cannot be added.
 *     tags:
 *       - Cart
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/AddToCart'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AddToCart'
 *     responses:
 *       200:
 *         description: Added successfully ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 *       400:
 *         description: Validation error, or the product is out of stock
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Product not found
 */

/**
 * @swagger
 * /api/cart/discount:
 *   post:
 *     summary: Apply a discount code to my cart
 *     description: |
 *       This is a preview on the cart.
 *       The code is checked again, and its usage is reserved, at checkout.
 *       The discountAmount is calculated when the code is applied.
 *     tags:
 *       - Cart
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/ApplyCartDiscount'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ApplyCartDiscount'
 *     responses:
 *       200:
 *         description: Discount applied ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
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
 * /api/cart/discount:
 *   delete:
 *     summary: Remove the discount code from my cart
 *     tags:
 *       - Cart
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Discount removed ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/cart/{productId}:
 *   put:
 *     summary: Set the quantity of a product in my cart
 *     tags:
 *       - Cart
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/UpdateCartItem'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateCartItem'
 *     responses:
 *       200:
 *         description: Updated successfully ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: The product is not in the cart
 */

/**
 * @swagger
 * /api/cart/{productId}:
 *   delete:
 *     summary: Remove a product from my cart
 *     tags:
 *       - Cart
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
 *         description: Removed successfully ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CartResponse'
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/cart:
 *   delete:
 *     summary: Empty my cart
 *     tags:
 *       - Cart
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       204:
 *         description: Cart emptied ✅
 *       401:
 *         description: Unauthorized
 */
