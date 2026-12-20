// Replaces AIX 9.0.58-era X button discovery with a DOM/GraphQL adapter for X's 2026 web client.
// Run from the aix-x-fix directory: node apply-x-button-patch.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.join(here, 'aix-downloader', 'wMJG0TnYEZ.js');
const original = fs.readFileSync(path.join(here, 'upstream', 'original-extension-9.0.58', 'wMJG0TnYEZ.js'), 'utf8');
const startMarker = 'return{initElementsData:function(){';
const endMarker = 'function Ar(e){';
const start = original.indexOf(startMarker);
const end = original.indexOf(endMarker, start);
if (start < 0 || end < 0) throw new Error('could not locate the initElementsData replacement region');

const replacement = String.raw`return {
  initElementsData: function () {
    var F = window.__aixXFix;
    if (!F || !F.tweets || typeof s !== "function" || typeof i !== "function") return;
    function placePanel(panel, button) {
      if (!panel.isConnected) return;
      var br = button.getBoundingClientRect();
      var pw = panel.offsetWidth;
      var ph = panel.offsetHeight;
      var gap = 8;
      var margin = 8;
      var left = br.right + gap;
      if (left + pw > window.innerWidth - margin) left = br.left - gap - pw;
      if (left < margin) left = Math.max(margin, Math.min(window.innerWidth - margin - pw, br.left));
      var top = br.top;
      if (top + ph > window.innerHeight - margin) top = window.innerHeight - margin - ph;
      if (top < margin) top = margin;
      panel.style.position = "fixed";
      panel.style.left = Math.round(left) + "px";
      panel.style.top = Math.round(top) + "px";
      panel.style.right = "auto";
      panel.style.bottom = "auto";
      panel.style.marginLeft = "0";
      panel.style.marginRight = "0";
      panel.style.zIndex = "2147483647";
    }
    var articles = document.querySelectorAll("article");
    for (var ai = 0; ai < articles.length; ai++) {
      var article = articles[ai];
      try {
        // X now nests an inner article inside every timeline cell (the outer one adds the repost header).
        if (article.querySelector("article")) continue;
        var videos = [];
        var nodes = article.querySelectorAll("video");
        for (var vi = 0; vi < nodes.length; vi++) {
          var vr = nodes[vi].getBoundingClientRect();
          if (vr.width > 0 && vr.height > 0) videos.push(vr);
        }
        if (!videos.length) continue;

        // The inner article's timestamp permalink carries the status id used by the captured GraphQL data.
        var anchors = article.querySelectorAll('a[href*="/status/"]');
        var tweet = null;
        var tweetId = "";
        for (var li = 0; li < anchors.length; li++) {
          var match = (anchors[li].getAttribute("href") || "").match(/\/status\/(\d+)/);
          if (!match) continue;
          var candidate = F.tweets.get(match[1]);
          if (!candidate) continue;
          var candidateMedia = (candidate.media_entities2 && candidate.media_entities2.length)
            ? candidate.media_entities2
            : ((candidate.legacy && candidate.legacy.extended_entities && candidate.legacy.extended_entities.media) || []);
          var hasVideo = candidateMedia.some(function (m) { return m.type === "video" || m.type === "animated_gif"; });
          if (hasVideo) { tweet = candidate; tweetId = match[1]; break; }
        }
        if (!tweet) continue;

        var media = (tweet.media_entities2 && tweet.media_entities2.length)
          ? tweet.media_entities2
          : ((tweet.legacy && tweet.legacy.extended_entities && tweet.legacy.extended_entities.media) || []);
        media = media.map(function (m) {
          var copy = Object.assign({}, m);
          if (!copy.media_key) copy.media_key = m.id_str || m.media_key;
          return copy;
        });
        var authorName = "X";
        try {
          var user = tweet.core.user_results.result;
          authorName = user.core.name || (user.legacy && user.legacy.name) || "X";
        } catch (ignore) {}
        var normalized = {
          id_str: String(tweet.rest_id || tweetId),
          // X's 2026 GraphQL response no longer includes legacy.full_text; keep a deterministic file label.
          full_text: "video_" + tweetId,
          user: { name: authorName },
          extended_entities: { media: media }
        };
        var mediaData = s(normalized);
        if (!mediaData || !mediaData.mediaList || !mediaData.mediaList.some(function (x) { return x.type === "video"; })) continue;

        var articleRect = article.getBoundingClientRect();
        var top = Math.max(0, Math.round(Math.min.apply(null, videos.map(function (r) { return r.top; })) - articleRect.top + 8));
        var right = Math.max(0, Math.round(articleRect.right - Math.max.apply(null, videos.map(function (r) { return r.right; })) + 8));
        var position = getComputedStyle(article).position;
        if (position === "static") article.style.position = "relative";

        var buttonId = "x-timeline-" + mediaData.id;
        var wrap = article.querySelector(":scope > .x-download-button-wrapper");
        if (wrap) {
          if (wrap.getAttribute("data-button-id") === buttonId) {
            wrap.style.top = top + "px";
            wrap.style.right = right + "px";
          } else {
            wrap.remove();
          }
          continue;
        }
        // Block-scoped: the click listener below must keep each article's own button, not the last loop value.
        let button = i({
          buttonId: buttonId,
          container: article,
          mediaData: mediaData,
          style: { width: "40px", height: "40px", position: "absolute", top: top + "px", right: right + "px", left: "auto", bottom: "auto", zIndex: "20" }
        });
        article.appendChild(button);
        // Some X surfaces set overflow:hidden on the article, which clips the dropdown to a thin white sliver.
        // The original click handler runs first on this element and appends the panel; move it to <body> afterwards.
        var clickTarget = button.querySelector(".x-download-button");
        if (clickTarget) {
          clickTarget.addEventListener("click", function () {
            var panel = button.querySelector(".x-download-panel");
            if (!panel) return;
            document.body.appendChild(panel);
            placePanel(panel, button);
            var onViewportChange = function (event) {
              if (!panel.isConnected) {
                window.removeEventListener("scroll", onViewportChange, true);
                window.removeEventListener("resize", onViewportChange);
                return;
              }
              if (event && event.type === "scroll" && (event.target === panel || panel.contains(event.target))) return;
              placePanel(panel, button);
            };
            window.addEventListener("scroll", onViewportChange, true);
            window.addEventListener("resize", onViewportChange);
          });
        }
      } catch (err) {
        F.lastError = String(err);
      }
    }
  },
  initDetailPostElement: function () {},
  clearAllButtons: function () {
    document.querySelectorAll(".x-download-button-wrapper").forEach(function (e) { e.remove(); });
    document.querySelectorAll(".x-download-panel").forEach(function (e) { e.remove(); });
  }
}}` + endMarker;

const head = original.slice(0, start);
// Keep everything after the original function so Ar and the Vue mount code stay untouched.
let patched = head + replacement + original.slice(end + endMarker.length);
fs.writeFileSync(target, patched, 'utf8');
console.log('patched', target, 'bytes', Buffer.byteLength(patched));
