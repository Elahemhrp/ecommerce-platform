const ApiResponse = require("./apiResponse");
const logger = require("./logger");
const {
  targetKeyFor,
  issueConfirmation,
  assertConfirmation,
} = require("./confirmation.util");

const PREVIEW_LIMIT = 10;

const buildQuestion = ({ noun, count, all }) =>
  all
    ? `آیا مطمئن هستید که می‌خواهید همه ${count} ${noun} حذف شوند؟ این عملیات غیرقابل بازگشت است.`
    : `آیا مطمئن هستید که می‌خواهید ${count} ${noun} انتخاب‌شده حذف شوند؟ این عملیات غیرقابل بازگشت است.`;

// resolve({ ids, all }) => { ids: string[], labels: string[] }
// execute({ ids, labels }) => { requested, deleted, skipped: [{ id, title, reason }] }
const handleBulkDelete = async ({
  req,
  res,
  scope,
  noun,
  resolve,
  execute,
}) => {
  const { ids = [], all, confirmationToken } = req.query;
  const isAll = all === true;
  const adminId = req.user._id.toString();

  const targets = await resolve({ ids, all: isAll });
  const count = targets.ids.length;
  const targetKey = targetKeyFor({ all: isAll, ids });

  // مرحله اول: چیزی حذف نمی‌شود و فقط سوال پرسیده می‌شود
  if (!confirmationToken) {
    const { token, expiresInSeconds } = issueConfirmation({
      adminId,
      scope,
      targetKey,
      count,
    });

    return res.status(428).json({
      success: false,
      message: buildQuestion({ noun, count, all: isAll }),
      data: { count, preview: targets.labels.slice(0, PREVIEW_LIMIT) },
      meta: {
        requiresConfirmation: true,
        confirmationToken: token,
        expiresInSeconds,
      },
    });
  }

  // مرحله دوم: بررسی توکن و حذف واقعی
  assertConfirmation(confirmationToken, { adminId, scope, targetKey, count });

  const report = await execute(targets);

  logger.warn(
    `BULK DELETE scope=${scope} admin=${adminId} mode=${isAll ? "all" : "ids"} requested=${count} deleted=${report.deleted} skipped=${report.skipped?.length ?? 0}`,
  );

  const skippedCount = report.skipped?.length ?? 0;
  const message =
    report.deleted > 0
      ? `${report.deleted} ${noun} حذف شد${skippedCount > 0 ? ` و ${skippedCount} مورد حذف نشد` : ""}`
      : "هیچ موردی حذف نشد";

  return ApiResponse.success(res, 200, message, report);
};

module.exports = { handleBulkDelete };
