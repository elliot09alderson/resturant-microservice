export async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    cache: 'no-store',
    ...options,
    headers: { 'content-type': 'application/json', ...options.headers },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error || 'Service unavailable');
  return body;
}
