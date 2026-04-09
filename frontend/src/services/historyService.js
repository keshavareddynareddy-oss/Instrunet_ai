import { apiDelete, apiGet } from "./api.js";

export async function fetchHistory({ limit = 200, offset = 0, q = "", sort = "time_desc" } = {}) {
  const params = new URLSearchParams();
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  if (q) params.set("q", q);
  if (sort) params.set("sort", sort);
  return apiGet(`/history?${params.toString()}`);
}

export async function clearHistoryBackend() {
  return apiDelete("/history");
}
