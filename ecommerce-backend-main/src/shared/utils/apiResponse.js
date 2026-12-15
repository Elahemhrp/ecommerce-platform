class ApiResponse {
  static success(
    res,
    statusCode = 200,
    message,
    data = null,
    pagination = null,
    meta = null,
  ) {
    const response = { success: true, message };
    if (data !== null) response.data = data;
    if (pagination !== null) response.pagination = pagination;
    if (meta !== null) response.meta = meta;
    return res.status(statusCode).json(response);
  }

  static error(res, statusCode = 500, message, errors = null) {
    const response = { success: false, message };
    if (errors !== null) response.errors = errors;
    return res.status(statusCode).json(response);
  }

  static created(res, message, data) {
    return this.success(res, 201, message, data);
  }

  static noContent(res) {
    return res.status(204).send();
  }
}

module.exports = ApiResponse;
