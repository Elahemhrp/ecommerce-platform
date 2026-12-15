/**
 * محاسبه پارامترهای دیتابیس (limit و offset/skip)
 */
const getPaginationParams = (page, limit) => {
  const size = limit ? parseInt(limit, 10) : 10;
  const currentPage = page ? parseInt(page, 10) : 1;
  const skip = (currentPage - 1) * size;

  return { size, skip, currentPage };
};

/**
 * ساخت متادیتای خروجی برای صفحه‌بندی
 */
const formatPaginationData = (totalItems, currentPage, limit) => {
  const totalPages = Math.ceil(totalItems / limit);

  return {
    totalItems,
    totalPages,
    currentPage,
    limit,
    hasNextPage: currentPage < totalPages,
    hasPrevPage: currentPage > 1,
  };
};

module.exports = {
  getPaginationParams,
  formatPaginationData,
};
