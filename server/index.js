// GEMINI_API_KEY="AQ.Ab8RN6J2e4EXbo4DGE6uT3jZ_ngOdfgHH600O7D_XwHwi5ksnA" node index.js  (Node 18+). db.json is a simple file database.
const http = require('http'), fs = require('fs'), crypto = require('crypto');
const KEY = process.env.GEMINI_API_KEY, MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';
const db = fs.existsSync('db.json') ? JSON.parse(fs.readFileSync('db.json')) : { users: {}, tokens: {} };
const save = () => fs.writeFileSync('db.json', JSON.stringify(db));
const hash = (p, salt) => crypto.scryptSync(p, salt, 32).toString('hex');

async function gemini(system, contents, json) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: json ? { responseMimeType: 'application/json' } : {} }),
  });
  const out = await r.json();
  const text = out.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
  if (!text) throw new Error(out.error?.message || 'Empty reply');
  return text;
}

const routes = {
  '/signup': ({ email, password }) => {
    if (!email || !(password?.length >= 6)) throw new Error('Use an email and a 6+ character password');
    if (Object.hasOwn(db.users, email)) throw new Error('Account already exists');
    const salt = crypto.randomBytes(16).toString('hex');
    db.users[email] = { salt, hash: hash(password, salt), data: null };
    return routes['/login']({ email, password });
  },
  '/login': ({ email, password }) => {
    const u = Object.hasOwn(db.users, email) && db.users[email];
    if (!u || hash(String(password), u.salt) !== u.hash) throw new Error('Wrong email or password');
    const token = crypto.randomBytes(24).toString('hex');
    db.tokens[token] = email; save();
    return { token };
  },
  '/load': (b, u) => ({ data: u.data }),
  '/save': (b, u) => { u.data = b.data; save(); return {}; },
  '/chat': async ({ chat, profile }) => ({
    reply: await gemini('You are Nemo, a friendly money companion. Answer briefly in plain text using only figures from this profile. Never invent numbers; ask if something is missing. Profile: ' + JSON.stringify(profile),
      chat.map(m => ({ role: m.role, parts: [{ text: m.text }] }))),
  }),
  '/statement': async ({ pdf }) => ({
    rows: JSON.parse(await gemini('Extract every transaction from this bank statement as a JSON array of {date:"YYYY-MM-DD", note, amount: positive number, type:"income"|"expense", cat: one of Housing, Groceries, Transport, Bills, Subscriptions, Shopping, Fun, Health, Other}. Return [] if it is not a statement.',
      [{ role: 'user', parts: [{ inlineData: { mimeType: 'application/pdf', data: pdf } }] }], true)),
  }),
  '/profile': async ({ text }) => JSON.parse(await gemini('From this spoken introduction return JSON {name, income, budget}. income and budget are monthly numbers. Use null for anything not said.',
    [{ role: 'user', parts: [{ text }] }], true)),
};

http.createServer((req, res) => {
  const send = (code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
  let raw = '';
  req.on('data', c => { raw += c; if (raw.length > 15e6) req.destroy(); });
  req.on('end', async () => {
    try {
      const route = Object.hasOwn(routes, req.url) && routes[req.url];
      if (!route) return send(404, { error: 'Not found' });
      const email = db.tokens[(req.headers.authorization || '').slice(7)];
      if (!['/signup', '/login'].includes(req.url) && !email) return send(401, { error: 'Please log in' });
      send(200, await route(JSON.parse(raw || '{}'), db.users[email]));
    } catch (e) { console.error(e.message); send(400, { error: e.message }); }
  });
}).listen(3000, '0.0.0.0', () => console.log('Nemo server on port 3000'));
