// A small client for Venice's OpenAI-style API, for scripts run with Node.
// The game doesn't use it: the page asks for a key. The one build that puts this key in a page is npm run build:mine.
export const BASE_URL = 'https://api.venice.ai/api/v1';
export const MODEL = 'zai-org-glm-5-2'; // GLM 5.2

// Reads .env if there is one. A variable that is already set wins.
try { process.loadEnvFile(new URL('../.env', import.meta.url)); }
catch (e) { if (e.code !== 'ENOENT') throw e; }

/* the key itself, for the one build that puts it in the owner's own copy. Never print it */
export const apiKey = () => process.env.VENICE_API_KEY || '';

/* one paid request. Returns Venice's answer as it came, for a caller that wants to read the stream itself */
export async function post(path, body) {
  const key = apiKey();
  if (!key) throw new Error('VENICE_API_KEY is not set. Copy .env.example to .env and put your Venice key in it.');
  try {
    return await fetch(BASE_URL + path, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(90000)
    });
  } catch (e) {
    throw new Error('Could not reach Venice: ' + ((e.cause && (e.cause.code || e.cause.message)) || e.message));
  }
}

/* POST /chat/completions. Returns Venice's whole answer; options are any of its body fields.
   Venice adds about 1,600 tokens of its own instructions to each call by default. This turns that off, as the game does. */
export async function chat(messages, options = {}) {
  const res = await post('/chat/completions', { model: MODEL, messages, venice_parameters: { include_venice_system_prompt: false }, ...options });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const why = body && body.error && (body.error.message || body.error);
    throw new Error('Venice answered HTTP ' + res.status + (typeof why === 'string' ? ': ' + why : ''));
  }
  return body;
}
