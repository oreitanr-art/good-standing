// Writes the stand-in Venice model lists used by the tests.
// Ids and prices are made up or approximate. Only the shape matters: it follows Venice's /models response.
import { writeFileSync } from 'node:fs';
const img = (id, name, usd, unc, extra) => ({ id, type: 'image', object: 'model', model_spec: { name, offline: false, uncensored: unc, pricing: extra ? { resolutions: { '1K': { usd } } } : { generation: { usd } }, constraints: extra || { promptCharacterLimit: 1500, widthHeightDivisor: 8 } } });
const ratio = { promptCharacterLimit: 2000, aspectRatios: ['1:1', '2:3', '3:2', '9:16', '16:9'], resolutions: ['1K', '2K'] };
const away = (m) => { m.model_spec.privacy = 'anonymized'; return m; };
const image = [
  img('z-image-turbo', 'Z-Image Turbo', 0.01, false), img('lustify-v8', 'Lustify v8', 0.01, true), img('chroma', 'Chroma', 0.01, true),
  img('qwen-image', 'Qwen Image', 0.01, false), img('qwen-image-3', 'Qwen Image 3', 0.03, true, ratio), away(img('seedream-v5-5', 'Seedream V5.5', 0.03, true, ratio)),
  img('flux-3-1-image-fast', 'Flux 3.1 Fast', 0.02, false),
  ...Array.from({ length: 3 }, (_, i) => img('test-adult-' + i, 'Test Adult ' + i, 0.02, true)),
  ...Array.from({ length: 14 }, (_, i) => img('test-plain-' + i, 'Test Plain ' + i, 0.02, false)),
];
// the one model that also works from pictures. It is listed apart, under its own name plus -edit, and charges for each picture sent
const inpaint = [away({ id: 'seedream-v5-5-edit', type: 'inpaint', object: 'model', model_spec: { name: 'Seedream V5.5 Edit', offline: false, uncensored: true,
  pricing: { inpaint: { usd: 0.03 }, resolutions: { '1K': { usd: 0.03 } }, inputImages: { included: 0, additional: { usd: 0.012 } } },
  constraints: { promptCharacterLimit: 10000, aspectRatios: ['auto', '1:1', '2:3', '3:2', '9:16', '16:9'], resolutions: ['1K', '2K'], combineImages: true, maxInputImages: 10 } } })];
const txt = (id, name, unc, thinks, more = {}) => ({ id, type: 'text', object: 'model', model_spec: { name, offline: false, uncensored: unc, privacy: 'private', description: '', pricing: { input: { usd: 0.2 }, output: { usd: 0.9 } }, capabilities: { supportsReasoning: thinks, reasoningEffortOptions: thinks ? ['none', 'low', 'high'] : null }, ...more } });
const text = [txt('venice-uncensored-1-2', 'Venice Uncensored 1.2', true, false), txt('deepseek-v4-1-flash-1017-uncensored', 'DeepSeek Flash Uncensored', true, true), txt('test-plain-text', 'Test Plain Text', false, false),
  txt('test-role-play', 'Test Role Play', true, false, { description: 'Made for role-play and stories.' }), txt('test-passed-on', 'Test Passed On', true, false, { privacy: 'anonymized' })];
const voices = (id, name, usd, list, privacy) => ({ id, type: 'tts', object: 'model', model_spec: { name, offline: false, privacy, pricing: { input: { usd } }, default_format: 'mp3', voices: list } });
const tts = [voices('tts-kokoro', 'Kokoro', 3.5, ['af_heart', 'af_bella', 'af_sarah', 'bf_alice', 'am_michael', 'bm_george', 'af_river'], 'private'), voices('test-voices', 'Test Voices', 60, ['Lily', 'Charlotte'], 'anonymized')];
for (const [name, data] of [['image', image], ['inpaint', inpaint], ['text', text], ['tts', tts]]) writeFileSync(new URL(`../test/fixtures/${name}.json`, import.meta.url), JSON.stringify({ object: 'list', data }, null, 1) + '\n');
