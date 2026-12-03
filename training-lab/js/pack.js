/* Footy Lab packets: put a small piece of data in a link, so it can move between devices with no server.
   The data is compressed and written after the # in the link, which browsers never send to a server.
   Used by Club Lab (finding to coach) and Training Lab (week to player). */
(function (g) {
  'use strict';
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  const canZip = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  async function pipe(bytes, Stream) { const r = new Response(new Blob([bytes]).stream().pipeThrough(new Stream('deflate-raw'))); return new Uint8Array(await r.arrayBuffer()); }
  /* 'z' prefix = compressed, 'j' = plain (older browsers). */
  async function encode(obj) {
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    if (canZip) { try { return 'z' + b64(await pipe(raw, CompressionStream)); } catch (e) { /* fall through */ } }
    return 'j' + b64(raw);
  }
  async function decode(str) {
    str = String(str || '').trim(); const kind = str[0], body = str.slice(1);
    let bytes = unb64(body);
    if (kind === 'z') { if (!canZip) throw new Error('This browser is too old to open the link. Try Chrome or Safari.'); bytes = await pipe(bytes, DecompressionStream); }
    else if (kind !== 'j') throw new Error('That link is not a Footy Lab link.');
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  /* Full link to a page in this site with the packet after #<key>= */
  const link = (page, key, packed) => new URL(page, location.href).href.split('#')[0] + '#' + key + '=' + packed;
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } t.remove(); return ok;
    }
  }
  /* Phone share sheet where there is one, else copy. Returns 'shared' | 'copied' | 'failed'. */
  async function share(title, text, url) {
    if (navigator.share) { try { await navigator.share({ title, text, url }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; } }
    return (await copy((text ? text + '\n' : '') + url)) ? 'copied' : 'failed';
  }
  g.FLPack = { encode, decode, link, copy, share };
})(window);
