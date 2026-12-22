export function getAppOrigins(value = '') {
  const origins = [];
  for (const entry of value.split(',')) {
    const url = entry.trim();
    if (!/^https?:\/\//i.test(url) || !URL.canParse(url)) continue;
    const parsed = new URL(url);
    if (parsed.username || parsed.password || parsed.hostname.includes('*')) continue;
    origins.push(parsed.origin);
  }
  return origins;
}

export function getResetOrigin(value, env) {
  const origins = getAppOrigins(value);
  if (env.NODE_ENV === 'production' || env.RENDER_EXTERNAL_URL) {
    const deployed = origins.find((origin) =>
      !['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname)
    );
    if (deployed) return deployed;
  }
  return origins[0];
}

export function getAllowedOrigins({ CLIENT_APP_URL, ADMIN_APP_URL, RENDER_EXTERNAL_URL }) {
  const origins = new Set();
  for (const url of [
    CLIENT_APP_URL,
    ADMIN_APP_URL,
    RENDER_EXTERNAL_URL || 'https://exel-pays-sallary-data-extraction-1.onrender.com',
  ]) {
    for (const origin of getAppOrigins(url)) origins.add(origin);
  }

  // Local API, company and admin dev servers, and their Vite previews.
  for (const port of [5000, 5173, 5174, 4173, 4174]) {
    origins.add(`http://localhost:${port}`);
    origins.add(`http://127.0.0.1:${port}`);
  }
  return origins;
}
