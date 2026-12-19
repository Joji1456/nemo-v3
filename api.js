export const URL = 'http://192.168.0.108:3000'; // change to your server IP
export async function api(path, body, token) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(URL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body || {}),
      signal: controller.signal,
    });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error);
    return out;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Server not reachable. Check your IP and that the server is running.');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
