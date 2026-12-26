// Makes one tiny paid call to Venice, to confirm the key, the address and the model work.
import { BASE_URL, MODEL, chat } from './venice.mjs';

try {
  // GLM 5.2 thinks at length unless told not to, which would use up a short reply.
  const r = await chat([{ role: 'user', content: 'Reply with exactly: Good Standing is connected.' }],
    { max_completion_tokens: 40, reasoning_effort: 'none' });
  const said = ((r.choices && r.choices[0] && r.choices[0].message.content) || '').trim();
  if (!said) throw new Error('Venice answered, but the reply was empty.');
  console.log('Venice works.');
  console.log('  address  ' + BASE_URL);
  console.log('  model    ' + (r.model || MODEL));
  console.log('  reply    ' + said);
  console.log('  tokens   ' + r.usage.prompt_tokens + ' in, ' + r.usage.completion_tokens + ' out');
} catch (e) {
  console.error('Venice check failed. ' + e.message);
  process.exitCode = 1;
}
