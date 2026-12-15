const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const createError = require("http-errors");
const env = require("../../config/env");

const TTL_SECONDS = 120;
const PURPOSE = "bulk-delete";

const getSecret = () => `${env.JWT_SECRET}:${PURPOSE}`;

const fingerprintIds = (ids) =>
  crypto
    .createHash("sha256")
    .update([...new Set(ids.map(String))].sort().join(","))
    .digest("hex")
    .slice(0, 32);

// کلید هدف: "all" یا اثر انگشت مجموعه شناسه‌ها
const targetKeyFor = ({ all, ids }) =>
  all ? "all" : `ids:${fingerprintIds(ids)}`;

const issueConfirmation = ({ adminId, scope, targetKey, count }) => ({
  token: jwt.sign(
    {
      purpose: PURPOSE,
      adm: String(adminId),
      scope,
      tgt: targetKey,
      cnt: count,
    },
    getSecret(),
    { expiresIn: TTL_SECONDS },
  ),
  expiresInSeconds: TTL_SECONDS,
});

const assertConfirmation = (token, { adminId, scope, targetKey, count }) => {
  let payload;
  try {
    payload = jwt.verify(token, getSecret());
  } catch {
    throw createError.BadRequest(
      "کد تایید نامعتبر یا منقضی شده است؛ دوباره درخواست بدهید",
    );
  }

  if (
    payload.purpose !== PURPOSE ||
    payload.adm !== String(adminId) ||
    payload.scope !== scope ||
    payload.tgt !== targetKey
  ) {
    throw createError.Forbidden("کد تایید مربوط به این درخواست نیست");
  }

  if (payload.cnt !== count) {
    throw createError.Conflict(
      "تعداد موارد هدف از زمان تایید تغییر کرده است؛ دوباره درخواست بدهید و تایید کنید",
    );
  }
};

module.exports = {
  TTL_SECONDS,
  fingerprintIds,
  targetKeyFor,
  issueConfirmation,
  assertConfirmation,
};
