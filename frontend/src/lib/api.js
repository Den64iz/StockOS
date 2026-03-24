export async function api(path, options = {}) {
  const { body, ...rest } = options;
  const config = {
    headers: { 'Content-Type': 'application/json' },
    ...rest,
  };
  if (body) {
    config.body = JSON.stringify(body);
  }
  const res = await fetch(`/api${path}`, config);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  const contentType = res.headers.get('content-type');
  if (contentType && contentType.includes('text/csv')) {
    return res.blob();
  }
  return res.json();
}
