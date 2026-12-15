const UserModel = require("../../modules/user/user.model");

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

// نام و شماره کاربر از MongoDB کنار رکوردهای MySQL می‌آید
const attachUsers = async (records, key = "userId") => {
  const ids = [
    ...new Set(
      records.map((r) => r[key]).filter((id) => OBJECT_ID.test(String(id))),
    ),
  ];

  if (ids.length === 0) return records.map((r) => ({ ...r, user: null }));

  const users = await UserModel.find({ _id: { $in: ids } })
    .select("firstName lastName phoneNumber email")
    .lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));

  return records.map((r) => ({ ...r, user: byId.get(String(r[key])) || null }));
};

module.exports = { attachUsers };
