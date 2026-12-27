  /* ---------- paintings, portraits and sounds carried inside the page ---------- */
  const parsed = document.readyState === 'loading' ? new Promise((res) => document.addEventListener('DOMContentLoaded', res, { once: true })) : Promise.resolve();
  const assetBlobs = new Map(), assetUrls = new Map();
  /* the data blocks sit after this script, so wait until the page has been read to its end */
  function assetBlob(name) {
    if (!assetBlobs.has(name)) assetBlobs.set(name, parsed.then(() => {
      const n = $('asset-' + name);
      if (!n) return null;
      const bin = atob(n.textContent), bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: n.dataset.type });
    }));
    return assetBlobs.get(name);
  }
  async function assetUrl(name) {
    if (!assetUrls.has(name)) { const b = await assetBlob(name); if (!b) return ''; if (!assetUrls.has(name)) assetUrls.set(name, URL.createObjectURL(b)); }
    return assetUrls.get(name);
  }
  function artImg(name, cls, alt) {
    const i = el('img', cls); i.alt = alt || ''; i.decoding = 'async'; i.width = 600; i.height = 900;
    if (assetUrls.has(name)) i.src = assetUrls.get(name); else assetUrl(name).then((u) => { if (u) i.src = u; });
    return i;
  }
