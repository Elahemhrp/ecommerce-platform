const env = require("../../config/env");

const enabled = () => Boolean(env.MEILI_URL);

/** درخواست ساده به Meilisearch (بدون وابستگی اضافه؛ از fetch خود Node). */
async function request(method, path, body, { timeout = 4000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const headers = { "Content-Type": "application/json" };
    if (env.MEILI_MASTER_KEY) headers.Authorization = `Bearer ${env.MEILI_MASTER_KEY}`;
    const res = await fetch(`${String(env.MEILI_URL).replace(/\/+$/, "")}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const err = new Error(json?.message || `Meilisearch ${res.status}`);
      err.status = res.status;
      err.code = json?.code;
      throw err;
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

/** عملیات‌های نوشتن در Meilisearch ناهمزمان‌اند و taskUid برمی‌گردانند؛ تا پایان منتظر می‌مانیم. */
async function waitForTask(taskUid, timeoutMs = 60000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const task = await request("GET", `/tasks/${taskUid}`);
    if (task.status === "succeeded") return task;
    if (task.status === "failed" || task.status === "canceled") {
      throw new Error(task.error?.message || `Meilisearch task ${task.status}`);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Meilisearch task timeout");
}

module.exports = { enabled, request, waitForTask };
