/*
 * AIX X adapter (local fix for X's 2026 web client).
 *
 * X moved its GraphQL API from x.com/i/api/graphql to api.x.com/graphql and moved tweet media
 * from legacy.extended_entities.media to the top-level media_entities2 array. Its DOM also no longer
 * uses the css-175oi2r/r-* atomic classes that AIX 9.0.58 looks for.
 *
 * This MAIN-world script hooks fetch early, collects tweet results from GraphQL responses, and exposes
 * them to the patched button injector in wMJG0TnYEZ.js. No data leaves the page.
 */
(() => {
  'use strict';
  if (window.top !== window) return;

  const state = (window.__aixXFix = {
    version: 4,
    tweets: new Map(),
  });

  const interesting = /(?:Timeline|TweetDetail|TweetResult|TweetByRestId|UserTweets)/i;

  function score(tw) {
    const legacy = tw.legacy || {};
    const media = (tw.media_entities2 && tw.media_entities2.length) ? tw.media_entities2 : (legacy.extended_entities && legacy.extended_entities.media);
    return (media ? media.length * 100 : 0) + Object.keys(legacy).length;
  }

  function scanTweet(tw) {
    if (!tw || typeof tw !== 'object') return;
    const id = tw.rest_id || tw.id_str;
    if (!id || typeof tw.legacy !== 'object' || !tw.legacy) return;
    const key = String(id);
    const prev = state.tweets.get(key);
    if (!prev || score(tw) > score(prev)) state.tweets.set(key, tw);
  }

  function walk(o, depth, seen) {
    if (!o || typeof o !== 'object' || depth > 30 || seen.has(o)) return;
    seen.add(o);
    if (Array.isArray(o)) {
      for (const v of o) walk(v, depth + 1, seen);
      return;
    }
    if (typeof o.rest_id === 'string' && o.legacy && typeof o.legacy === 'object') scanTweet(o);
    if (o.__typename === 'TweetWithVisibilityResults' && o.tweet) scanTweet(o.tweet);
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (v && typeof v === 'object') walk(v, depth + 1, seen);
    }
  }

  state.scan = function scan(data, op) {
    try {
      walk(data, 0, new Set());
      state.lastScan = { op, at: Date.now(), total: state.tweets.size };
    } catch (e) {
      state.scanError = String(e);
    }
  };

  function inspect(url, response) {
    try {
      if (!response || !response.ok) return;
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('json')) return;
      response.clone().json().then((data) => {
        state.scan(data, url.split('?')[0].split('/').pop());
      }).catch((e) => {
        state.parseError = String(e);
      });
    } catch (e) {
      state.inspectError = String(e);
    }
  }

  const originalFetch = window.fetch;
  window.fetch = function (...args) {
    const result = originalFetch.apply(this, args);
    try {
      const input = args[0];
      const url = typeof input === 'string' ? input : ((input && input.url) || '');
      if (url.includes('/graphql/') && interesting.test(url.split('?')[0])) {
        result.then((response) => inspect(url, response)).catch(() => {});
      }
    } catch (e) {}
    return result;
  };

  // A few X endpoints still use XHR; hook it as well for detail/search pages that choose XHR.
  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    try { this.__aixXUrl = typeof url === 'string' ? url : String(url); } catch (e) {}
    return originalOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    try {
      const url = this.__aixXUrl || '';
      if (url.includes('/graphql/') && interesting.test(url.split('?')[0])) {
        this.addEventListener('load', () => {
          try {
            if (this.status < 200 || this.status >= 300) return;
            const responseType = this.responseType;
            if (responseType === '' || responseType === 'text') {
              state.scan(JSON.parse(this.responseText), url.split('?')[0].split('/').pop());
            } else if (responseType === 'json') {
              state.scan(this.response, url.split('?')[0].split('/').pop());
            }
          } catch (e) { state.xhrParseError = String(e); }
        });
      }
    } catch (e) {}
    return originalSend.apply(this, args);
  };
})();
