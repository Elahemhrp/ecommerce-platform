/**
 * @swagger
 * tags:
 *   - name: User
 *     description: User profile, delivery address and user management
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     UpdateProfile:
 *       type: object
 *       description: |
 *         At least one field is required.
 *         The phone number, role and password cannot be changed here.
 *       properties:
 *         firstName:
 *           type: string
 *           example: Elahe
 *         lastName:
 *           type: string
 *           example: Moharrampour
 *         email:
 *           type: string
 *           nullable: true
 *           description: Send null in JSON or an empty text in a form to remove it
 *           example: elahe@example.com
 *         address:
 *           type: string
 *           nullable: true
 *           description: Send null in JSON or an empty text in a form to clear it
 *           example: Tehran, Iran
 *         avatar:
 *           type: string
 *           nullable: true
 *           example: https://example.com/avatar.jpg
 *
 *     UpdateLocation:
 *       type: object
 *       required:
 *         - longitude
 *         - latitude
 *       properties:
 *         longitude:
 *           type: number
 *           minimum: -180
 *           maximum: 180
 *           example: 51.389
 *         latitude:
 *           type: number
 *           minimum: -90
 *           maximum: 90
 *           example: 35.6892
 *         address:
 *           type: string
 *           example: Valiasr St, No 10
 *         city:
 *           type: string
 *           example: Tehran
 *         province:
 *           type: string
 *           example: Tehran
 *         postalCode:
 *           type: string
 *           description: 10 digits
 *           example: "1234567890"
 *
 *     ChangePassword:
 *       type: object
 *       required:
 *         - newPassword
 *       properties:
 *         currentPassword:
 *           type: string
 *           description: Required, except for a user who has no password yet (created with a one-time code)
 *           example: password123
 *         newPassword:
 *           type: string
 *           description: 6 to 30 characters and different from the current password
 *           example: newpassword123
 */

/**
 * @swagger
 * /api/users/profile:
 *   get:
 *     summary: Get my profile
 *     tags:
 *       - User
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: success ✅
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/users/profile:
 *   patch:
 *     summary: Update my profile
 *     tags:
 *       - User
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProfile'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProfile'
 *     responses:
 *       200:
 *         description: Updated successfully ✅
 *       400:
 *         description: Validation error or a field that cannot be changed
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: This email is already registered
 */

/**
 * @swagger
 * /api/users/location:
 *   patch:
 *     summary: Save my delivery address with map coordinates
 *     description: |
 *       The whole address is replaced.
 *       Fields that are not sent are removed.
 *       The saved address is used when a checkout has no address.
 *     tags:
 *       - User
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/UpdateLocation'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateLocation'
 *     responses:
 *       200:
 *         description: Address saved ✅
 *       400:
 *         description: Invalid coordinates or postal code
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     SavedAddress:
 *       type: object
 *       required: [id, address]
 *       properties:
 *         id:
 *           type: string
 *           description: Client generated, unique inside the list
 *           example: a-k3j2h1g0
 *         title:
 *           type: string
 *           example: Home
 *         recipient:
 *           type: string
 *           example: Maryam Rezaei
 *         phone:
 *           type: string
 *           example: "09123456789"
 *         province:
 *           type: string
 *         city:
 *           type: string
 *         address:
 *           type: string
 *         postalCode:
 *           type: string
 *           description: 10 digits or empty
 *         latitude:
 *           type: number
 *         longitude:
 *           type: number
 *         isDefault:
 *           type: boolean
 *     ReplaceAddresses:
 *       type: object
 *       required: [addresses]
 *       properties:
 *         addresses:
 *           type: array
 *           maxItems: 10
 *           items:
 *             $ref: '#/components/schemas/SavedAddress'
 */

/**
 * @swagger
 * /api/users/addresses:
 *   get:
 *     summary: List my saved addresses
 *     tags:
 *       - User
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: Saved addresses
 *       401:
 *         description: Unauthorized
 *   put:
 *     summary: Replace my whole address book
 *     description: |
 *       The list is replaced as a whole (max 10).
 *       Exactly one address stays the default; when none is flagged the first one is used.
 *       The default address is also copied to the account location, which checkout uses
 *       when it receives no address.
 *     tags:
 *       - User
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ReplaceAddresses'
 *     responses:
 *       200:
 *         description: Saved, returns the updated user
 *       400:
 *         description: Invalid address, duplicate ids or more than 10 addresses
 *       401:
 *         description: Unauthorized
 */

/**
 * @swagger
 * /api/users/change-password:
 *   patch:
 *     summary: Change my password, or set one for the first time
 *     description: |
 *       Every older token stops working after the change.
 *       The response has a new token and the cookie is renewed,
 *       so the current session continues.
 *     tags:
 *       - User
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/ChangePassword'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ChangePassword'
 *     responses:
 *       200:
 *         description: Password changed successfully, the data has a new token ✅
 *       400:
 *         description: Validation error, or the current password is missing
 *       401:
 *         description: Wrong current password
 */

/**
 * @swagger
 * /api/users/admin/all:
 *   get:
 *     summary: Get users with filters and pagination (Admin only)
 *     description: |
 *       The search text is split into words.
 *       Every word must match the first name, last name, email or phone.
 *     tags:
 *       - User
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [user, admin]
 *       - in: query
 *         name: isActive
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
 *         name: lastLoginFrom
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: lastLoginTo
 *         description: Includes the whole day
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [newest, oldest, name, last_login]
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
 * /api/users/admin/{id}/toggle-status:
 *   patch:
 *     summary: Block or unblock a user (Admin only)
 *     description: An admin cannot block their own account.
 *     tags:
 *       - User
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: Status changed ✅
 *       400:
 *         description: Invalid ID or blocking your own account
 *       403:
 *         description: Forbidden
 *       404:
 *         description: User not found
 */
