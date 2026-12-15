/**
 * @swagger
 * tags:
 *   - name: Option
 *     description: Category-specific product options (for example RAM for phones, size for clothes)
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Option:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         title:
 *           type: string
 *           example: RAM
 *         key:
 *           type: string
 *           example: ram
 *         type:
 *           type: string
 *           enum: [string, number, boolean, select, multiselect]
 *           example: number
 *         values:
 *           type: array
 *           items:
 *             type: string
 *         unit:
 *           type: string
 *           example: GB
 *         min:
 *           type: number
 *           example: 1
 *         max:
 *           type: number
 *           example: 64
 *         guide:
 *           type: string
 *         required:
 *           type: boolean
 *         isFilterable:
 *           type: boolean
 *         order:
 *           type: integer
 *         category:
 *           type: string
 *         inherited:
 *           type: boolean
 *           description: Only in the category options list. True when the option comes from a parent category.
 *
 *     CreateOption:
 *       type: object
 *       required:
 *         - title
 *         - key
 *         - type
 *         - category
 *       properties:
 *         title:
 *           type: string
 *           example: Size
 *         key:
 *           type: string
 *           description: Lowercase letters, digits and underscore, starting with a letter. It cannot be changed later and must be unique in the category, its parents and its sub-categories.
 *           example: size
 *         type:
 *           type: string
 *           enum: [string, number, boolean, select, multiselect]
 *           description: select is one value from values, multiselect is several values from values. It cannot be changed later.
 *           example: select
 *         values:
 *           type: array
 *           items:
 *             type: string
 *           description: Required for select and multiselect
 *           example: ["S", "M", "L", "XL"]
 *         unit:
 *           type: string
 *           description: Only for number
 *           example: cm
 *         min:
 *           type: number
 *           description: Only for number
 *         max:
 *           type: number
 *           description: Only for number
 *         guide:
 *           type: string
 *           example: Choose the size from the standard chart
 *         required:
 *           type: boolean
 *           default: false
 *         isFilterable:
 *           type: boolean
 *           default: false
 *         order:
 *           type: integer
 *           default: 0
 *         category:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *
 *     UpdateOption:
 *       type: object
 *       description: At least one field is required. key, type and category cannot be changed and are rejected with 400.
 *       properties:
 *         title:
 *           type: string
 *         values:
 *           type: array
 *           items:
 *             type: string
 *           description: Replaces the whole list. Values already used by products cannot be removed.
 *         unit:
 *           type: string
 *           nullable: true
 *         min:
 *           type: number
 *           nullable: true
 *         max:
 *           type: number
 *           nullable: true
 *         guide:
 *           type: string
 *           nullable: true
 *         required:
 *           type: boolean
 *         isFilterable:
 *           type: boolean
 *         order:
 *           type: integer
 */

/**
 * @swagger
 * /api/options/category/{categoryId}:
 *   get:
 *     summary: Get the options of a category, including the options inherited from its parents
 *     description: Used by the product form and the filter sidebar. If a child category defines the same key as a parent, the child definition wins.
 *     tags:
 *       - Option
 *     parameters:
 *       - in: path
 *         name: categoryId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: isFilterable
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: required
 *         schema:
 *           type: boolean
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid ID or query
 *       404:
 *         description: Category not found
 */

/**
 * @swagger
 * /api/options:
 *   get:
 *     summary: Get all options with filters and pagination (Admin only)
 *     tags:
 *       - Option
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *       - in: query
 *         name: category
 *         description: Only the options defined directly on this category
 *         schema:
 *           type: string
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [string, number, boolean, select, multiselect]
 *       - in: query
 *         name: required
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: isFilterable
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: search
 *         description: Search in title and key
 *         schema:
 *           type: string
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [order, newest, oldest, title]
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
 * /api/options:
 *   post:
 *     summary: Create a new option (Admin only)
 *     tags:
 *       - Option
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/CreateOption'
 *           encoding:
 *             values:
 *               style: form
 *               explode: true
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateOption'
 *     responses:
 *       201:
 *         description: Created successfully ✅
 *       400:
 *         description: Validation error
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Category not found
 *       409:
 *         description: The key already exists in this category, a parent or a sub-category
 */

/**
 * @swagger
 * /api/options/bulk:
 *   delete:
 *     summary: Delete selected or all options (Admin only, two-step confirmation)
 *     description: |
 *       Deleting is confirmed in two steps.
 *       1. Call without confirmationToken. Nothing is deleted. The response is 428 with the question, the number of items, a preview and a confirmationToken valid for 2 minutes.
 *       2. Repeat the same request with the confirmationToken to delete for real.
 *
 *       Send either ids (selected options) or all=true (every option). With all=true you can add category to delete only the options defined on that category.
 *       Options that are used by products are skipped and reported in the result.
 *       If the number of targets changes between the two steps, the request is rejected with 409 and must be confirmed again.
 *     tags:
 *       - Option
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/BulkDeleteIds'
 *       - $ref: '#/components/parameters/BulkDeleteAll'
 *       - in: query
 *         name: category
 *         description: Only with all=true. Deletes only the options defined on this category.
 *         schema:
 *           type: string
 *       - $ref: '#/components/parameters/BulkDeleteConfirmationToken'
 *     responses:
 *       200:
 *         description: Deletion finished. The data lists deleted and skipped items ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/BulkDeleteResponse'
 *       400:
 *         description: Invalid query, or invalid or expired confirmationToken
 *       403:
 *         description: Forbidden, or the token belongs to a different request
 *       404:
 *         description: Option not found, or nothing to delete
 *       409:
 *         description: The number of targets changed since the confirmation
 *       428:
 *         $ref: '#/components/responses/BulkDeleteConfirmationRequired'
 *       429:
 *         description: Too many bulk-delete requests
 */

/**
 * @swagger
 * /api/options/{id}:
 *   get:
 *     summary: Get option by ID (Admin only)
 *     tags:
 *       - Option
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
 *         description: success ✅
 *       400:
 *         description: Invalid ID
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Option not found
 */

/**
 * @swagger
 * /api/options/{id}:
 *   put:
 *     summary: Update option (Admin only)
 *     tags:
 *       - Option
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
 *             $ref: '#/components/schemas/UpdateOption'
 *           encoding:
 *             values:
 *               style: form
 *               explode: true
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateOption'
 *     responses:
 *       200:
 *         description: Updated successfully ✅
 *       400:
 *         description: Validation error, or an attempt to change key, type or category
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Option not found
 *       409:
 *         description: A removed value is used by products
 */

/**
 * @swagger
 * /api/options/{id}:
 *   delete:
 *     summary: Delete option (Admin only)
 *     tags:
 *       - Option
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
 *         description: Option not found
 *       409:
 *         description: The option is used by products
 */
/**
 * @swagger
 * /api/options/bulk:
 *   post:
 *     summary: Create multiple options at once (Admin only)
 *     description: |
 *       Either all options are created or none.
 *       Every item has its own category, so one request can add
 *       options to several categories.
 *       The same key rules as a single create apply, also between
 *       the items of the request.
 *       The error message lists the failing rows.
 *     tags:
 *       - Option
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
 *               $ref: '#/components/schemas/CreateOption'
 *           example:
 *             - title: RAM
 *               key: ram
 *               type: number
 *               unit: GB
 *               min: 1
 *               max: 64
 *               isFilterable: true
 *               category: 64f1a2b3c4d5e6f7a8b9c0d1
 *             - title: Color
 *               key: color
 *               type: multiselect
 *               values: [black, white, blue]
 *               isFilterable: true
 *               category: 64f1a2b3c4d5e6f7a8b9c0d1
 *     responses:
 *       201:
 *         description: Options created successfully ✅
 *       400:
 *         description: Validation error (the message lists the failing rows)
 *       403:
 *         description: Forbidden
 *       404:
 *         description: A category was not found (the message has the row)
 *       409:
 *         description: A key already exists in the category, a parent or a sub-category
 */
