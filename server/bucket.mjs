// The daily copy of the safe, in a storage bucket. It speaks the S3 protocol and signs its own requests, so that no package is needed.
import { createHash, createHmac } from 'node:crypto';
import { createReadStream, createWriteStream, statSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import http from 'node:http';
import https from 'node:https';

const hex = (data) => createHash('sha256').update(data).digest('hex'), NOTHING = hex('');
const mac = (key, text) => createHmac('sha256', key).update(text).digest();
const coded = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/* AWS Signature Version 4, over every header it is given. Returns the headers to send */
export function sign({ method, url, headers = {}, payload = NOTHING, region, id, secret, at = new Date() }) {
  const u = new URL(url), time = at.toISOString().replace(/[-:]|\.\d{3}/g, ''), scope = [time.slice(0, 8), region, 's3', 'aws4_request'];
  const all = { ...headers, host: u.host, 'x-amz-content-sha256': payload, 'x-amz-date': time }, names = Object.keys(all).sort();
  const path = u.pathname.split('/').map((s) => coded(decodeURIComponent(s))).join('/'), query = [...u.searchParams].map(([k, v]) => coded(k) + '=' + coded(v)).sort().join('&');
  const request = [method, path, query, ...names.map((n) => n + ':' + String(all[n]).trim()), '', names.join(';'), payload].join('\n');
  const key = scope.reduce((k, part) => mac(k, part), 'AWS4' + secret);
  const signature = mac(key, ['AWS4-HMAC-SHA256', time, scope.join('/'), hex(request)].join('\n')).toString('hex');
  return { ...all, authorization: `AWS4-HMAC-SHA256 Credential=${id}/${scope.join('/')}, SignedHeaders=${names.join(';')}, Signature=${signature}` };
}

async function hashOf(file) { const h = createHash('sha256'); for await (const part of createReadStream(file)) h.update(part); return h.digest('hex'); }

/* the bucket named in the settings, or null when there is none. Railway hands these over under the first names, or under the second ones for AWS tools */
export function openBucket(env) {
  const pick = (...names) => names.map((n) => env[n]).find(Boolean) || '';
  const bucket = pick('BUCKET', 'AWS_S3_BUCKET_NAME'), end = pick('ENDPOINT', 'AWS_ENDPOINT_URL'), region = pick('REGION', 'AWS_DEFAULT_REGION') || 'auto';
  const id = pick('ACCESS_KEY_ID', 'AWS_ACCESS_KEY_ID'), secret = pick('SECRET_ACCESS_KEY', 'AWS_SECRET_ACCESS_KEY');
  if (!bucket || !end || !id || !secret) return null;
  /* its name goes in front of the address. Older buckets want it behind, and then the style is "path" */
  const home = new URL(end); if (pick('BUCKET_STYLE', 'AWS_S3_URL_STYLE') === 'path') home.pathname = '/' + bucket + '/'; else home.hostname = bucket + '.' + home.hostname;

  /* o.file goes up, o.to is where the answer goes. Anything but a plain yes is an error, with its number and nothing else */
  async function ask(method, name, o = {}) {
    const url = new URL(coded(name), home); Object.entries(o.query || {}).forEach(([k, v]) => url.searchParams.set(k, v));
    const size = o.file ? statSync(o.file).size : 0, payload = o.file ? await hashOf(o.file) : NOTHING;
    const headers = { ...sign({ method, url, payload, region, id, secret }), 'content-length': size };
    const res = await new Promise((ok, no) => {
      const req = (url.protocol === 'http:' ? http : https).request(url, { method, headers }, ok);
      req.setTimeout(120e3, () => req.destroy(new Error('no answer'))); req.on('error', no);
      if (o.file) pipeline(createReadStream(o.file), req).catch(no); else req.end();
    });
    if (res.statusCode < 200 || res.statusCode > 299) { res.resume(); throw new Error('the bucket said ' + res.statusCode); }
    if (o.to) { await pipeline(res, createWriteStream(o.to)); return ''; }
    let text = ''; res.setEncoding('utf8'); for await (const part of res) text += part;
    return text;
  }
  return {
    put: (name, file) => ask('PUT', name, { file }),
    fetch: (name, to) => ask('GET', name, { to }),
    drop: (name) => ask('DELETE', name),
    names: async (prefix) => [...(await ask('GET', '', { query: { 'list-type': '2', prefix } })).matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1])
  };
}
