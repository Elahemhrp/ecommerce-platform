/**
 * @swagger
 * tags:
 *   - name: Support
 *     description: Support tickets between users and admins
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     CreateTicket:
 *       type: object
 *       required:
 *         - subject
 *         - text
 *       properties:
 *         subject:
 *           type: string
 *           minLength: 3
 *           maxLength: 200
 *           example: Payment was charged but the order is pending
 *         text:
 *           type: string
 *           description: The first message of the ticket
 *           example: I paid yesterday and my order is still pending
 *         priority:
 *           type: string
 *           enum: [low, medium, high, critical]
 *           default: medium
 *         category:
 *           type: string
 *           enum: [payment, order, product, technical, other]
 *           default: other
 *         orderId:
 *           type: integer
 *           description: Optional. Must be one of your own orders.
 *           example: 15
 *
 *     ReplyTicket:
 *       type: object
 *       required:
 *         - text
 *       properties:
 *         text:
 *           type: string
 *           maxLength: 5000
 *           example: Thank you, the problem is solved
 *
 *     Ticket:
 *       type: object
 *       properties:
 *         id:
 *           type: integer
 *         userId:
 *           type: string
 *         subject:
 *           type: string
 *         category:
 *           type: string
 *           enum: [payment, order, product, technical, other]
 *         status:
 *           type: string
 *           enum: [open, pending, answered, closed]
 *         priority:
 *           type: string
 *           enum: [low, medium, high, critical]
 *         orderId:
 *           type: integer
 *           nullable: true
 *         closedAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         user:
 *           type: object
 *           nullable: true
 *           description: Only in the admin responses
 *           properties:
 *             firstName:
 *               type: string
 *             lastName:
 *               type: string
 *             phoneNumber:
 *               type: string
 *             email:
 *               type: string
 *
 *   parameters:
 *     TicketId:
 *       in: path
 *       name: id
 *       required: true
 *       schema:
 *         type: integer
 *         minimum: 1
 *       description: Ticket ID
 */

/**
 * @swagger
 * /api/support:
 *   post:
 *     summary: Create a ticket with its first message
 *     tags:
 *       - Support
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/CreateTicket'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateTicket'
 *     responses:
 *       201:
 *         description: Ticket created ✅
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: The order was not found or belongs to another user
 */

/**
 * @swagger
 * /api/support:
 *   get:
 *     summary: Get my tickets with filters and pagination
 *     tags:
 *       - Support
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
 *           enum: [open, pending, answered, closed]
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *           enum: [low, medium, high, critical]
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [payment, order, product, technical, other]
 *       - in: query
 *         name: orderId
 *         schema:
 *           type: integer
 *       - in: query
 *         name: search
 *         description: Search in the subject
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
 *           enum: [updated, newest, oldest, priority]
 *           default: updated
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
 * /api/support/admin/all:
 *   get:
 *     summary: Get all tickets with filters and pagination (Admin only)
 *     description: |
 *       Every ticket has a user object with the name and phone number.
 *       Use status=pending to find tickets that wait for an answer.
 *     tags:
 *       - Support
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
 *           enum: [open, pending, answered, closed]
 *       - in: query
 *         name: priority
 *         schema:
 *           type: string
 *           enum: [low, medium, high, critical]
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [payment, order, product, technical, other]
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: orderId
 *         schema:
 *           type: integer
 *       - in: query
 *         name: search
 *         description: Search in the subject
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
 *           enum: [updated, newest, oldest, priority]
 *           default: updated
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
 * /api/support/admin/{id}:
 *   get:
 *     summary: Get a ticket with all its messages (Admin only)
 *     description: |
 *       The messages of the user are marked as read.
 *       The response still shows their state before this request.
 *     tags:
 *       - Support
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/TicketId'
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid ID
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Ticket not found
 */

/**
 * @swagger
 * /api/support/admin/{id}/reply:
 *   post:
 *     summary: Reply to a ticket (Admin only)
 *     description: The ticket status becomes answered.
 *     tags:
 *       - Support
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/TicketId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/ReplyTicket'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ReplyTicket'
 *     responses:
 *       201:
 *         description: Replysaved ✅
 *       400:
 *         description: Validation error, or the ticket is closed
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Ticket not found
 */

/**
 * @swagger
 * /api/support/admin/{id}/close:
 *   patch:
 *     summary: Close a ticket (Admin only)
 *     tags:
 *       - Support
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/TicketId'
 *     responses:
 *       200:
 *         description: Ticket closed ✅
 *       400:
 *         description: Invalid ID
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Ticket not found
 */

/**
 * @swagger
 * /api/support/{id}:
 *   get:
 *     summary: Get my ticket with all its messages
 *     description: |
 *       The messages of the admin are marked as read.
 *       The response still shows their state before this request.
 *     tags:
 *       - Support
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/TicketId'
 *     responses:
 *       200:
 *         description: success ✅
 *       400:
 *         description: Invalid ID
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Ticket not found or belongs to another user
 */

/**
 * @swagger
 * /api/support/{id}/messages:
 *   post:
 *     summary: Send a new message on my ticket
 *     description: The ticket status becomes pending until an admin answers.
 *     tags:
 *       - Support
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/TicketId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/ReplyTicket'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ReplyTicket'
 *     responses:
 *       201:
 *         description: Message saved ✅
 *       400:
 *         description: Validation error, or the ticket is closed
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Ticket not found or belongs to another user
 */

/**
 * @swagger
 * /api/support/{id}/close:
 *   patch:
 *     summary: Close my ticket
 *     tags:
 *       - Support
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/TicketId'
 *     responses:
 *       200:
 *         description: Ticket closed ✅
 *       400:
 *         description: Invalid ID
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Ticket not found or belongs to another user
 */
