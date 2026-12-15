const { Op } = require("sequelize");

const isSet = (v) => v !== undefined && v !== null && v !== "";

const compact = (obj) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const resolveSort = (key, allowed, fallback) =>
  isSet(key) && Object.hasOwn(allowed, key) ? allowed[key] : fallback;

const mongoRange = (min, max) => {
  if (!isSet(min) && !isSet(max)) return undefined;
  const range = {};
  if (isSet(min)) range.$gte = min;
  if (isSet(max)) range.$lte = max;
  return range;
};

const sequelizeRange = (min, max) => {
  if (!isSet(min) && !isSet(max)) return undefined;
  const range = {};
  if (isSet(min)) range[Op.gte] = min;
  if (isSet(max)) range[Op.lte] = max;
  return range;
};

// to=2026-10-10 (بدون ساعت) یعنی تا آخر همان روز (به‌وقت UTC)
const dateBounds = (from, to) => {
  let end;
  if (isSet(to)) {
    end = new Date(to);
    const isMidnight =
      end.getUTCHours() === 0 &&
      end.getUTCMinutes() === 0 &&
      end.getUTCSeconds() === 0 &&
      end.getUTCMilliseconds() === 0;
    if (isMidnight) end = new Date(end.getTime() + 24 * 60 * 60 * 1000 - 1);
  }
  return { from: isSet(from) ? new Date(from) : undefined, to: end };
};

const mongoDateRange = (from, to) => {
  const b = dateBounds(from, to);
  return mongoRange(b.from, b.to);
};

const sequelizeDateRange = (from, to) => {
  const b = dateBounds(from, to);
  return sequelizeRange(b.from, b.to);
};

module.exports = {
  isSet,
  compact,
  escapeRegex,
  resolveSort,
  mongoRange,
  sequelizeRange,
  mongoDateRange,
  sequelizeDateRange,
};
