/**
 * @swagger
 * tags:
 *   - name: Auth
 *     description: Registration, login with password or one-time code, password recovery
 */

/**
 * @swagger
 * components:
 *   schemas:
 *     Register:
 *       type: object
 *       required:
 *         - phoneNumber
 *         - otp
 *         - password
 *       properties:
 *         phoneNumber:
 *           type: string
 *           description: Iranian mobile number. Persian digits, +98 and 98 prefixes are accepted.
 *           example: "09123456789"
 *         otp:
 *           type: string
 *           description: The 5 digit code sent by POST /api/auth/send-otp
 *           example: "12345"
 *         password:
 *           type: string
 *           minLength: 6
 *           maxLength: 30
 *           example: password123
 *         email:
 *           type: string
 *           description: Optional
 *           example: elahe@example.com
 *         firstName:
 *           type: string
 *           description: Optional here, required later at checkout
 *           example: Elahe
 *         lastName:
 *           type: string
 *           description: Optional here, required later at checkout
 *           example: Moharrampour
 *
 *     Login:
 *       type: object
 *       required:
 *         - identifier
 *         - password
 *       properties:
 *         identifier:
 *           type: string
 *           description: A phone number or an email
 *           example: "09123456789"
 *         password:
 *           type: string
 *           example: password123
 *
 *     PhoneOnly:
 *       type: object
 *       required:
 *         - phoneNumber
 *       properties:
 *         phoneNumber:
 *           type: string
 *           example: "09123456789"
 *
 *     VerifyOtp:
 *       type: object
 *       required:
 *         - phoneNumber
 *         - otp
 *       properties:
 *         phoneNumber:
 *           type: string
 *           example: "09123456789"
 *         otp:
 *           type: string
 *           description: 5 digits
 *           example: "12345"
 *
 *     ResetPassword:
 *       type: object
 *       required:
 *         - phoneNumber
 *         - otp
 *         - newPassword
 *       properties:
 *         phoneNumber:
 *           type: string
 *           example: "09123456789"
 *         otp:
 *           type: string
 *           description: The code sent by POST /api/auth/forgot-password
 *           example: "12345"
 *         newPassword:
 *           type: string
 *           minLength: 6
 *           maxLength: 30
 *           example: newpassword123
 *
 *     AuthUser:
 *       type: object
 *       description: The password is never returned
 *       properties:
 *         _id:
 *           type: string
 *         phoneNumber:
 *           type: string
 *         email:
 *           type: string
 *           description: Only when the user added one
 *         firstName:
 *           type: string
 *           description: Only when the user added it
 *         lastName:
 *           type: string
 *           description: Only when the user added it
 *         role:
 *           type: string
 *           enum: [user, admin]
 *         isActive:
 *           type: boolean
 *         address:
 *           type: string
 *         avatar:
 *           type: string
 *         location:
 *           type: object
 *           description: Delivery address saved with PATCH /api/users/location
 *           properties:
 *             type:
 *               type: string
 *               example: Point
 *             coordinates:
 *               type: array
 *               description: Longitude then latitude
 *               items:
 *                 type: number
 *             address:
 *               type: string
 *             city:
 *               type: string
 *             province:
 *               type: string
 *             postalCode:
 *               type: string
 *         lastLogin:
 *           type: string
 *           format: date-time
 *         createdAt:
 *           type: string
 *           format: date-time
 *
 *     AuthResponse:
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
 *             user:
 *               $ref: '#/components/schemas/AuthUser'
 *             token:
 *               type: string
 *               description: The same JWT that is set in the cookie. Mobile apps send it as a Bearer token.
 *             isNewUser:
 *               type: boolean
 *               description: Only in the one-time code login. True when the account was just created.
 *
 *     OtpSentResponse:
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
 *             expiresInSeconds:
 *               type: integer
 *               example: 120
 *             resendAfterSeconds:
 *               type: integer
 *               example: 60
 *             otp:
 *               type: string
 *               description: Only in development mode
 *
 *     UserResponse:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: true
 *         message:
 *           type: string
 *         data:
 *           $ref: '#/components/schemas/AuthUser'
 */

/**
 * @swagger
 * /api/auth/send-otp:
 *   post:
 *     summary: Send a one-time code to a phone number
 *     description: |
 *       Used for registration and for login with a code.
 *       It works for any phone number, registered or not.
 *       The code is valid for 2 minutes and a new one can be requested after 60 seconds.
 *       At most 5 codes per hour can be sent to one number.
 *       In development mode the code is also returned in data.otp
 *       and printed in the server console.
 *     tags:
 *       - Auth
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/PhoneOnly'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PhoneOnly'
 *     responses:
 *       200:
 *         description: Code sent ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/OtpSentResponse'
 *       400:
 *         description: Invalid phone number
 *       429:
 *         description: Too many requests, or a new code was requested too soon
 *       502:
 *         description: The SMS could not be sent
 */

/**
 * @swagger
 * /api/auth/verify-otp:
 *   post:
 *     summary: Login with a phone number and a one-time code
 *     description: |
 *       If the phone number is not registered yet, the account is created
 *       on the spot and the status is 201 with isNewUser true.
 *       The code can be used only once.
 *       After 5 wrong tries the code is cancelled and a new one is needed.
 *     tags:
 *       - Auth
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/VerifyOtp'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/VerifyOtp'
 *     responses:
 *       200:
 *         description: Logged in ✅
 *         headers:
 *           Set-Cookie:
 *             description: HttpOnly cookie named token, valid for 7 days
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       201:
 *         description: A new account was created and logged in ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Wrong, expired or already used code, or validation error
 *       403:
 *         description: The account is blocked
 *       429:
 *         description: Too many wrong tries or too many requests
 */

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register with a phone number, a code and a password
 *     description: |
 *       Step 1. Call POST /api/auth/send-otp with the phone number.
 *       Step 2. Call this endpoint with the code. The code proves that
 *       the phone number belongs to the user.
 *       Only phoneNumber, otp and password are required.
 *       Email, firstName and lastName are optional.
 *       Missing names are asked again at checkout.
 *       The user is logged in right after registration.
 *     tags:
 *       - Auth
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/Register'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Register'
 *     responses:
 *       201:
 *         description: Registered successfully ✅
 *         headers:
 *           Set-Cookie:
 *             description: HttpOnly cookie named token, valid for 7 days
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Validation error, or a wrong, expired or used code
 *       409:
 *         description: The email or the phone number is already registered
 *       429:
 *         description: Too many requests
 */

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login with a phone number or an email and a password
 *     description: |
 *       A user who was created with a one-time code has no password yet.
 *       For such a user the answer is the same generic 401.
 *       They can login with a code, or set a password with forgot-password.
 *     tags:
 *       - Auth
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/Login'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Login'
 *     responses:
 *       200:
 *         description: Logged in successfully ✅
 *         headers:
 *           Set-Cookie:
 *             description: HttpOnly cookie named token, valid for 7 days
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Wrong login information
 *       403:
 *         description: The account is blocked
 *       429:
 *         description: Too many requests
 */

/**
 * @swagger
 * /api/auth/forgot-password:
 *   post:
 *     summary: Send a password recovery code
 *     description: |
 *       The answer is always the same, whether the phone number is
 *       registered or not, so nobody can find out which numbers have an account.
 *       The same rules as send-otp apply, 60 seconds between codes
 *       and at most 5 codes per hour for one number.
 *     tags:
 *       - Auth
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/PhoneOnly'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PhoneOnly'
 *     responses:
 *       200:
 *         description: Request accepted ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/OtpSentResponse'
 *       400:
 *         description: Invalid phone number
 *       429:
 *         description: Too many requests, or a new code was requested too soon
 *       502:
 *         description: The SMS could not be sent
 */

/**
 * @swagger
 * /api/auth/reset-password:
 *   post:
 *     summary: Set a new password with the recovery code
 *     description: |
 *       The user is not logged in by this call, so login with the new password afterwards.
 *       Every token that was issued before the change stops working.
 *     tags:
 *       - Auth
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             $ref: '#/components/schemas/ResetPassword'
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ResetPassword'
 *     responses:
 *       200:
 *         description: Password changed ✅
 *       400:
 *         description: Validation error, wrong or expired code
 *       429:
 *         description: Too many wrong tries or too many requests
 */

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Logout
 *     description: |
 *       Clears the token cookie.
 *       A JWT that was already issued stays valid until it expires,
 *       so mobile apps must also delete the token they stored.
 *     tags:
 *       - Auth
 *     security: []
 *     responses:
 *       200:
 *         description: Logged out successfully ✅
 */

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get the logged-in user
 *     tags:
 *       - Auth
 *     security:
 *       - bearerAuth: []
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: success ✅
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserResponse'
 *       401:
 *         description: Missing, invalid or expired token, or the password was changed after it was issued
 *       403:
 *         description: The account is blocked
 */
