/**
 * @swagger
 * tags:
 *   - name: Category
 *     description: Category management
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     CreateCategory:
 *       type: object
 *       required:
 *         - title
 *       properties:
 *         title:
 *           type: string
 *           example: Electronics
 *         description:
 *           type: string
 *           example: Electronic devices and accessories
 *         parent:
 *           type: string
 *           nullable: true
 *           description: Parent category ID. Leave empty for a top-level category.
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         image:
 *           type: string
 *           example: https://example.com/image.jpg
 *         order:
 *           type: integer
 *           example: 1
 *         metaTitle:
 *           type: string
 *           example: Buy Electronics Online
 *         metaDescription:
 *           type: string
 *           example: Best price for electronics in Iran
 *
 *     UpdateCategory:
 *       type: object
 *       description: At least one field is required. The parent cannot be changed when the category (or its sub-categories) has products.
 *       properties:
 *         title:
 *           type: string
 *           example: Electronics & Gadgets
 *         description:
 *           type: string
 *           example: Updated description
 *         parent:
 *           type: string
 *           nullable: true
 *           description: New parent category ID. Send null in JSON to make it a top-level category.
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         image:
 *           type: string
 *           nullable: true
 *           example: https://example.com/image.jpg
 *         order:
 *           type: integer
 *           example: 2
 *         metaTitle:
 *           type: string
 *         metaDescription:
 *           type: string
 *         isActive:
 *           type: boolean
 *           example: true
 */

/**
 * @swagger
 * /api/categories:
 *   get:
 *     summary: Get active categories
 *     tags:
 *       - Category
 *     parameters:
 *       - in: query
 *         name: parent
 *         description: Parent category ID, or root for top-level categories
 *         schema:
 *           type: string
 *           example: root
 *       - in: query
 *         name: search
 *         description: Search in category titles
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid query parameter
 */

/**
 * @swagger
 * /api/categories/admin/all:
 *   get:
 *     summary: Get all categories with filters and pagination (Admin only)
 *     tags:
 *       - Category
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *       - in: query
 *         name: parent
 *         description: Parent category ID, or root for top-level categories
 *         schema:
 *           type: string
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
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
 *           enum: [order, newest, oldest, title]
 *           default: order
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
 * /api/categories:
 *   post:
 *     summary: Create a new category (Admin only)
 *     tags:
 *       - Category
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/CreateCategory'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateCategory'
 *     responses:
 *       201:
 *         description: Created successfully ✅
 *       400:
 *         description: Validation error
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Parent category not found
 *       409:
 *         description: A category with this title already exists at this level
 */

/**
 * @swagger
 * /api/categories/slug/{slug}:
 *   get:
 *     summary: Get category by slug
 *     tags:
 *       - Category
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: success ✅
 *       404:
 *         description: Category not found
 */

/**
 * @swagger
 * /api/categories/{id}/children:
 *   get:
 *     summary: Get children of a category
 *     tags:
 *       - Category
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Parent category ID
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid ID
 */

/**
 * @swagger
 * /api/categories/{id}:
 *   get:
 *     summary: Get category by ID
 *     tags:
 *       - Category
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Category ID
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid ID
 *       404:
 *         description: Category not found
 */

/**
 * @swagger
 * /api/categories/{id}:
 *   put:
 *     summary: Update category (Admin only)
 *     tags:
 *       - Category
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
 *             $ref: '#/components/schemas/UpdateCategory'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateCategory'
 *     responses:
 *       200:
 *         description: Updated successfully ✅
 *       400:
 *         description: Validation error or invalid parent (a category cannot be its own descendant)
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Category not found
 *       409:
 *         description: Duplicate title at this level, option key clash, or the category has products so its parent cannot change
 */

/**
 * @swagger
 * /api/categories/bulk:
 *   post:
 *     summary: Create multiple categories at once (Admin only)
 *     description: |
 *       Either all categories are created or none.
 *       The parent must be an existing category, so a parent and its
 *       child cannot be created in the same request.
 *     tags:
 *       - Category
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
 *               $ref: '#/components/schemas/CreateCategory'
 *     responses:
 *       201:
 *         description: Categories created successfully ✅
 *       400:
 *         description: Validation error (the message lists the failing rows)
 *       403:
 *         description: Forbidden
 *       409:
 *         description: Category already exists
 */

/**
 * @swagger
 * /api/categories/bulk:
 *   delete:
 *     summary: Delete selected or all categories (Admin only)
 *     description: |
 *       Deleting is confirmed in two steps.
 *       1. Call without confirmationToken. Nothing is deleted.
 *          The response is 428 with the question, the number of items,
 *          a preview and a confirmationToken valid for 2 minutes.
 *       2. Repeat the same request with the confirmationToken to delete.
 *
 *       Send either ids (selected categories) or all=true (every category).
 *       Categories that have products, or sub-categories that are not
 *       deleted, are skipped and reported in the result.
 *       The options of deleted categories are deleted too.
 *       If the number of targets changes between the two steps,
 *       the request is rejected with 409 and must be confirmed again.
 *     tags:
 *       - Category
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/BulkDeleteIds'
 *       - $ref: '#/components/parameters/BulkDeleteAll'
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
 *         description: Category not found, or nothing to delete
 *       409:
 *         description: The number of targets changed since the confirmation
 *       428:
 *         $ref: '#/components/responses/BulkDeleteConfirmationRequired'
 *       429:
 *         description: Too many bulk-delete requests
 */

/**
 * @swagger
 * /api/categories/{id}:
 *   delete:
 *     summary: Delete category (Admin only)
 *     tags:
 *       - Category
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
 *         description: Category has children
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Category not found
 *       409:
 *         description: Category has products
 */
