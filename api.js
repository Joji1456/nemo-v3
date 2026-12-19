export const URL = 'http://192.168.0.108:3000'; // change to your server IP
export async function api(path, body, token) {
  const res = await fetch(URL + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body || {}),
  });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error);
  return out;
}
