/**
 * @swagger
 * components:
 *   parameters:
 *     Page:
 *       in: query
 *       name: page
 *       schema:
 *         type: integer
 *         minimum: 1
 *         default: 1
 *     Limit:
 *       in: query
 *       name: limit
 *       schema:
 *         type: integer
 *         minimum: 1
 *         maximum: 100
 *         default: 20
 *     BulkDeleteIds:
 *       in: query
 *       name: ids
 *       description: Comma-separated IDs of the items to delete (max 100). Send either ids or all=true.
 *       schema:
 *         type: array
 *         items:
 *           type: string
 *       style: form
 *       explode: false
 *     BulkDeleteAll:
 *       in: query
 *       name: all
 *       description: Set to true to delete every item. Send either all=true or ids.
 *       schema:
 *         type: boolean
 *     BulkDeleteConfirmationToken:
 *       in: query
 *       name: confirmationToken
 *       description: Leave empty on the first call to get the confirmation question. Send the returned token on the second call to actually delete.
 *       schema:
 *         type: string
 *   responses:
 *     BulkDeleteConfirmationRequired:
 *       description: Confirmation required, nothing was deleted. Repeat the same request with the returned confirmationToken (valid for 2 minutes).
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BulkDeleteConfirmationRequired'
 *   schemas:
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         message:
 *           type: string
 *           example: Something went wrong
 *     Pagination:
 *       type: object
 *       properties:
 *         totalItems:
 *           type: integer
 *           example: 42
 *         totalPages:
 *           type: integer
 *           example: 3
 *         currentPage:
 *           type: integer
 *           example: 1
 *         limit:
 *           type: integer
 *           example: 20
 *         hasNextPage:
 *           type: boolean
 *           example: true
 *         hasPrevPage:
 *           type: boolean
 *           example: false
 *     BulkDeleteConfirmationRequired:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         message:
 *           type: string
 *           description: The question shown to the admin (the real text is in Persian)
 *           example: Are you sure you want to delete 12 items? This cannot be undone.
 *         data:
 *           type: object
 *           properties:
 *             count:
 *               type: integer
 *               example: 12
 *             preview:
 *               type: array
 *               description: Up to 10 titles of the items that will be deleted
 *               items:
 *                 type: string
 *         meta:
 *           type: object
 *           properties:
 *             requiresConfirmation:
 *               type: boolean
 *               example: true
 *             confirmationToken:
 *               type: string
 *               example: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
 *             expiresInSeconds:
 *               type: integer
 *               example: 120
 *     BulkDeleteReport:
 *       type: object
 *       properties:
 *         requested:
 *           type: integer
 *           example: 12
 *         deleted:
 *           type: integer
 *           example: 10
 *         skipped:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               id:
 *                 type: string
 *               title:
 *                 type: string
 *               reason:
 *                 type: string
 *     BulkDeleteResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *           example: 10 items deleted
 *         data:
 *           $ref: '#/components/schemas/BulkDeleteReport'
 */
