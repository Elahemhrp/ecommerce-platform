/**
 * @swagger
 * tags:
 *   - name: Product
 *     description: Product management, filtering and search
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     CreateProduct:
 *       type: object
 *       required:
 *         - title
 *         - description
 *         - price
 *         - categoryId
 *       properties:
 *         title:
 *           type: string
 *           example: iPhone 15
 *         description:
 *           type: string
 *           example: Smartphone with a 6.1 inch display
 *         price:
 *           type: integer
 *           description: Price in Toman
 *           example: 55000000
 *         stock:
 *           type: integer
 *           default: 0
 *           example: 100
 *         categoryId:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         options:
 *           type: object
 *           additionalProperties: true
 *           description: |
 *             Values of the options defined for the category and its parents (see GET /api/options/category/{categoryId}).
 *             Required options must be sent. Numbers and booleans sent as text are converted. A multiselect takes several values.
 *             In a form, send options[ram]=8 and repeat options[color]=red&options[color]=blue.
 *           example:
 *             ram: 8
 *             storage: "256"
 *             color: ["black", "blue"]
 *         images:
 *           type: array
 *           items:
 *             type: string
 *           example: ["https://example.com/img1.jpg", "https://example.com/img2.jpg"]
 *         tags:
 *           type: array
 *           items:
 *             type: string
 *           example: ["phone", "apple"]
 *         metaTitle:
 *           type: string
 *           maxLength: 60
 *           example: Buy iPhone 15 Online
 *         metaDescription:
 *           type: string
 *           maxLength: 160
 *           example: Best price for iPhone 15 in Iran
 *         canonicalUrl:
 *           type: string
 *           example: https://example.com/product/iphone-15
 *
 *     UpdateProduct:
 *       type: object
 *       description: |
 *         At least one field is required and fields that are not sent stay unchanged.
 *         When options is sent, the whole options object is replaced and validated.
 *         When categoryId changes without options, the current options must be valid for the new category, otherwise send new options.
 *       properties:
 *         title:
 *           type: string
 *           example: iPhone 15 Pro
 *         description:
 *           type: string
 *         price:
 *           type: integer
 *           example: 65000000
 *         stock:
 *           type: integer
 *           example: 50
 *         categoryId:
 *           type: string
 *         options:
 *           type: object
 *           additionalProperties: true
 *           example:
 *             ram: 12
 *         images:
 *           type: array
 *           items:
 *             type: string
 *         tags:
 *           type: array
 *           items:
 *             type: string
 *         metaTitle:
 *           type: string
 *         metaDescription:
 *           type: string
 *         canonicalUrl:
 *           type: string
 *
 *     ProductFilters:
 *       type: object
 *       properties:
 *         price:
 *           type: object
 *           properties:
 *             min:
 *               type: number
 *               nullable: true
 *               example: 1000000
 *             max:
 *               type: number
 *               nullable: true
 *               example: 90000000
 *         totalProducts:
 *           type: integer
 *           example: 120
 *         inStockCount:
 *           type: integer
 *           example: 87
 *         options:
 *           type: array
 *           description: Filterable options of the category. Number options have min and max, the others have values with counts.
 *           items:
 *             type: object
 *             properties:
 *               key:
 *                 type: string
 *                 example: color
 *               title:
 *                 type: string
 *                 example: Color
 *               type:
 *                 type: string
 *                 example: multiselect
 *               unit:
 *                 type: string
 *                 nullable: true
 *               inherited:
 *                 type: boolean
 *               values:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     value:
 *                       type: string
 *                       example: black
 *                     count:
 *                       type: integer
 *                       example: 14
 */

/**
 * @swagger
 * /api/products:
 *   get:
 *     summary: Get products with filters, search, sorting and pagination
 *     description: |
 *       A text search sorts by relevance unless sort is sent.
 *       The category filter includes the products of its sub-categories.
 *       Option filters work only with category and only for options with isFilterable=true:
 *       options[ram]=8,16 (any of the values) and options[ram][min]=8&options[ram][max]=32 (number range).
 *       Swagger UI sends the equal-filters of the options parameter, but may not send the nested min and max form, so type that URL by hand.
 *     tags:
 *       - Product
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *           example: iphone
 *       - in: query
 *         name: category
 *         description: Category ID (includes its sub-categories)
 *         schema:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *       - in: query
 *         name: minPrice
 *         schema:
 *           type: number
 *           example: 1000000
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: number
 *           example: 5000000
 *       - in: query
 *         name: inStock
 *         description: Only true filters, false does nothing
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: tags
 *         description: Comma-separated, matches any of the tags (max 10)
 *         schema:
 *           type: array
 *           items:
 *             type: string
 *         style: form
 *         explode: false
 *       - in: query
 *         name: createdFrom
 *         description: ISO date, for example 2026-10-01
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: createdTo
 *         description: ISO date, includes the whole day
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [price_asc, price_desc, newest, oldest, popular, bestselling]
 *           default: newest
 *       - in: query
 *         name: options
 *         description: Option filters, for example {"ram":"8,16","color":"black"}. Requires category.
 *         style: deepObject
 *         explode: true
 *         schema:
 *           type: object
 *           additionalProperties:
 *             type: string
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid query, or an option that cannot be filtered
 *       404:
 *         description: Category not found
 */

/**
 * @swagger
 * /api/products/filters:
 *   get:
 *     summary: Get the available filters of a category
 *     description: Returns the price range, the product counts and the filterable options of the category (including inherited ones) with their values and counts. Without category it returns only the price range and counts of all products.
 *     tags:
 *       - Product
 *     parameters:
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *     responses:
 *       200:
 *         description: success ✅
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                 data:
 *                   $ref: '#/components/schemas/ProductFilters'
 *       400:
 *         description: Invalid category ID
 *       404:
 *         description: Category not found
 */

/**
 * @swagger
 * /api/products:
 *   post:
 *     summary: Create a new product (Admin only)
 *     tags:
 *       - Product
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/CreateProduct'
 *           encoding:
 *             options:
 *               style: deepObject
 *               explode: true
 *             images:
 *               style: form
 *               explode: true
 *             tags:
 *               style: form
 *               explode: true
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateProduct'
 *     responses:
 *       201:
 *         description: Created successfully ✅
 *       400:
 *         description: Validation error, or invalid or missing options for the category
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Category not found
 */

/**
 * @swagger
 * /api/products/bulk:
 *   post:
 *     summary: Create multiple products at once (Admin only)
 *     description: |
 *       Either all products are created or none.
 *       Each product is validated like a single create (options included).
 *       The error message lists the failing rows.
 *     tags:
 *       - Product
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             minItems: 1
 *             maxItems: 100
 *             items:
 *               $ref: '#/components/schemas/CreateProduct'
 *     responses:
 *       201:
 *         description: Products created successfully ✅
 *       400:
 *         description: Validation error (the message lists the failing rows)
 *       403:
 *         description: Forbidden
 */

/**
 * @swagger
 * /api/products/bulk:
 *   delete:
 *     summary: Delete selected or all products (Admin only)
 *     description: |
 *       Deleting is confirmed in two steps.
 *       1. Call without confirmationToken. Nothing is deleted.
 *          The response is 428 with the question, the number of products,
 *          a preview of titles and a confirmationToken valid for 2 minutes.
 *       2. Repeat the same request with the confirmationToken to delete.
 *
 *       Send either ids (selected products) or all=true (every product).
 *       With all=true you can add category to delete only the products
 *       of that category and its sub-categories.
 *       The reviews and interactions of deleted products are deleted too.
 *       Old orders keep their own copy of the title and price.
 *       If the number of targets changes between the two steps,
 *       the request is rejected with 409 and must be confirmed again.
 *     tags:
 *       - Product
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/BulkDeleteIds'
 *       - $ref: '#/components/parameters/BulkDeleteAll'
 *       - in: query
 *         name: category
 *         description: Only with all=true. Deletes the products of this category and its sub-categories.
 *         schema:
 *           type: string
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
 *         description: Product or category not found, or nothing to delete
 *       409:
 *         description: The number of targets changed since the confirmation
 *       428:
 *         $ref: '#/components/responses/BulkDeleteConfirmationRequired'
 *       429:
 *         description: Too many bulk-delete requests
 */

/**
 * @swagger
 * /api/products/slug/{slug}:
 *   get:
 *     summary: Get product by slug
 *     tags:
 *       - Product
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         description: Product slug
 *     responses:
 *       200:
 *         description: success ✅
 *       404:
 *         description: Product not found
 */

/**
 * @swagger
 * /api/products/{id}:
 *   get:
 *     summary: Get product by ID
 *     tags:
 *       - Product
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Product ID
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid ID
 *       404:
 *         description: Product not found
 */

/**
 * @swagger
 * /api/products/{id}:
 *   put:
 *     summary: Update product (Admin only)
 *     tags:
 *       - Product
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProduct'
 *           encoding:
 *             options:
 *               style: deepObject
 *               explode: true
 *             images:
 *               style: form
 *               explode: true
 *             tags:
 *               style: form
 *               explode: true
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProduct'
 *     responses:
 *       200:
 *         description: Updated successfully ✅
 *       400:
 *         description: Validation error, or invalid options for the category
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Product not found
 */

/**
 * @swagger
 * /api/products/{id}:
 *   delete:
 *     summary: Delete product (Admin only)
 *     description: The reviews and interactions of the product are deleted too.
 *     tags:
 *       - Product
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
 *         description: Product not found
 */
