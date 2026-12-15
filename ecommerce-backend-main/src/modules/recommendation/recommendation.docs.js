/**
 * @swagger
 * tags:
 *   - name: Recommendation
 *     description: Personalized product recommendations
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     RecommendedProduct:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         title:
 *           type: string
 *         slug:
 *           type: string
 *         description:
 *           type: string
 *         price:
 *           type: number
 *         stock:
 *           type: integer
 *         images:
 *           type: array
 *           items:
 *             type: string
 *         tags:
 *           type: array
 *           items:
 *             type: string
 *         options:
 *           type: object
 *           additionalProperties: true
 *         categoryId:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             title:
 *               type: string
 *             slug:
 *               type: string
 *
 *     RecommendationResponse:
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
 *             $ref: '#/components/schemas/RecommendedProduct'
 *         meta:
 *           type: object
 *           properties:
 *             count:
 *               type: integer
 *               example: 10
 *             isColdStart:
 *               type: boolean
 *               description: True when there was not enough activity and the best-selling products are returned
 *               example: false
 */

/**
 * @swagger
 * /api/recommendations/my-recommendations:
 *   get:
 *     summary: Get my personalized recommendations
 *     description: |
 *       The list combines the behavior of similar users and the similarity of products.
 *       Only products that are in stock are returned, at most 10.
 *       The result is cached for 24 hours and refreshed in the background after new interactions.
 *       For a user without enough activity the best-selling products are returned
 *       and meta.isColdStart is true.
 *     tags:
 *       - Recommendation
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: success ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RecommendationResponse'
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/recommendations/refresh:
 *   post:
 *     summary: Recalculate my recommendations now
 *     description: |
 *       Each user can refresh once per 60 seconds.
 *       A faster request gets 429 with the remaining seconds.
 *     tags:
 *       - Recommendation
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Recommendations updated ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RecommendationResponse'
 *       401:
 *         description: Unauthorized
 *       429:
 *         description: Refreshed less than 60 seconds ago
 */
