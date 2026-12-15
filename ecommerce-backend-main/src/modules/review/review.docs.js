/**
 * @swagger
 * tags:
 *   - name: Review
 *     description: Product reviews and ratings. New reviews are pending until an admin approves them.
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Review:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         productId:
 *           type: string
 *         userId:
 *           type: object
 *           description: Populated with the reviewer name in lists
 *           properties:
 *             firstName:
 *               type: string
 *             lastName:
 *               type: string
 *         rating:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *         comment:
 *           type: string
 *         status:
 *           type: string
 *           enum: [pending, approved, rejected]
 *         isVerifiedPurchase:
 *           type: boolean
 *           description: True when the user bought this product with a successful payment
 *         createdAt:
 *           type: string
 *           format: date-time
 *
 *     CreateReview:
 *       type: object
 *       required:
 *         - productId
 *         - rating
 *         - comment
 *       properties:
 *         productId:
 *           type: string
 *           example: 64f1a2b3c4d5e6f7a8b9c0d1
 *         rating:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *           example: 5
 *         comment:
 *           type: string
 *           minLength: 2
 *           maxLength: 2000
 *           example: Great quality and fast delivery
 *
 *     UpdateReviewStatus:
 *       type: object
 *       required:
 *         - status
 *       properties:
 *         status:
 *           type: string
 *           enum: [pending, approved, rejected]
 *           example: approved
 *
 *     RatingSummary:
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
 *             average:
 *               type: number
 *               example: 4.3
 *             total:
 *               type: integer
 *               example: 27
 *             distribution:
 *               type: object
 *               description: Number of approved reviews per rating. Every rating from 1 to 5 is always present.
 *               properties:
 *                 "5":
 *                   type: integer
 *                   example: 15
 *                 "4":
 *                   type: integer
 *                   example: 7
 *                 "3":
 *                   type: integer
 *                   example: 3
 *                 "2":
 *                   type: integer
 *                   example: 1
 *                 "1":
 *                   type: integer
 *                   example: 1
 */

/**
 * @swagger
 * /api/reviews/product/{productId}:
 *   get:
 *     summary: Get the approved reviews of a product
 *     description: By default the reviews of real buyers come first, then the newest. The meta object has avgRating and totalReviews of all approved reviews, regardless of the filters.
 *     tags:
 *       - Review
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *       - in: query
 *         name: rating
 *         description: Only reviews with this rating
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *       - in: query
 *         name: verified
 *         description: true for reviews of real buyers only, false for the others
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [newest, oldest, rating_desc, rating_asc]
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid ID or query parameter
 */

/**
 * @swagger
 * /api/reviews/product/{productId}/summary:
 *   get:
 *     summary: Get the rating summary of a product
 *     tags:
 *       - Review
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: success ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RatingSummary'
 *       400:
 *         description: Invalid ID
 */

/**
 * @swagger
 * /api/reviews/my-reviews:
 *   get:
 *     summary: Get my reviews
 *     tags:
 *       - Review
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected]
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
 * /api/reviews/admin/all:
 *   get:
 *     summary: Get all reviews with filters and pagination (Admin only)
 *     description: Use status=pending to find the reviews that wait for approval.
 *     tags:
 *       - Review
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
 *           enum: [pending, approved, rejected]
 *       - in: query
 *         name: productId
 *         schema:
 *           type: string
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: minRating
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *       - in: query
 *         name: maxRating
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 5
 *       - in: query
 *         name: verified
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: search
 *         description: Search in the comment text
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
 *           enum: [newest, oldest, rating_desc, rating_asc]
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
 * /api/reviews:
 *   post:
 *     summary: Add a review (one review per user per product)
 *     tags:
 *       - Review
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/CreateReview'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateReview'
 *     responses:
 *       201:*         description: Review saved and waiting for approval ✅
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Product not found
 *       409:
 *         description: You already reviewed this product
 */

/**
 * @swagger
 * /api/reviews/bulk:
 *   delete:
 *     summary: Delete selected or all reviews (Admin only, two-step confirmation)
 *     description: |
 *       Deleting is confirmed in two steps.
 *       1. Call without confirmationToken. Nothing is deleted. The response is 428 with the question, the number of reviews, a preview of the comments and a confirmationToken valid for 2 minutes.
 *       2. Repeat the same request with the confirmationToken to delete for real.
 *
 *       Send either ids (selected reviews) or all=true (every review). With all=true you can add status and productId to delete only matching reviews, for example all rejected reviews.
 *       If the number of targets changes between the two steps, the request is rejected with 409 and must be confirmed again.
 *     tags:
 *       - Review
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/BulkDeleteIds'
 *       - $ref: '#/components/parameters/BulkDeleteAll'
 *       - in: query
 *         name: status
 *         description: Only with all=true
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected]
 *       - in: query
 *         name: productId
 *         description: Only with all=true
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
 *         description: Review not found, or nothing to delete
 *       409:
 *         description: The number of targets changed since the confirmation
 *       428:
 *         $ref: '#/components/responses/BulkDeleteConfirmationRequired'
 *       429:
 *         description: Too many bulk-delete requests
 */

/**
 * @swagger
 * /api/reviews/{id}/status:
 *   patch:
 *     summary: Approve, reject or reset a review (Admin only)
 *     tags:
 *       - Review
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
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/UpdateReviewStatus'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateReviewStatus'
 *     responses:
 *       200:
 *         description: Status changed ✅
 *       400:
 *         description: Invalid ID or status
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Review not found
 */

/**
 * @swagger
 * /api/reviews/{id}:
 *   delete:
 *     summary: Delete a review (its owner or an admin)
 *     tags:
 *       - Review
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
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: This review belongs to another user
 *       404:
 *         description: Review not found
 */
