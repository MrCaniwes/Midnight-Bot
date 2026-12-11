export function botApiHeaders(extra = {}) {
  const headers = { ...extra };
  if (process.env.BOT_API_SECRET) {
    headers['x-api-key'] = process.env.BOT_API_SECRET;
  }
  return headers;
}
