const jwt = require("jsonwebtoken");
const env = require("../../config/env");

const TOKEN_COOKIE = "token";
const TOKEN_TTL_DAYS = 7;

const signToken = (userId) =>
  jwt.sign({ id: String(userId) }, env.JWT_SECRET, {
    expiresIn: `${TOKEN_TTL_DAYS}d`,
  });

const getCookieOptions = () => ({
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "strict",
  maxAge: TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
});

module.exports = { TOKEN_COOKIE, signToken, getCookieOptions };
