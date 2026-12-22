/* Stories tab. The text is copied exactly from Stories of the Prophets by Sayyed Abul Hasan Ali Nadwi
   (UK Islamic Academy). Not part of the daily topic: it is the same every day.
   Remembers the story and screen on this device. No audio in this tab. */
(function () {
  "use strict";
  const KEY = "stories-state";
  const SOURCE = "From Stories of the Prophets by Sayyed Abul Hasan Ali Nadwi (UK Islamic Academy)";
  const PICTURES = { nuh: ["stories/scenes/parts.js", "stories/scenes/player.js", "stories/scenes/nuh.js"] };
  /* band, ic (icons) and star come from index.html */
  const ic = window.appIcon, star = window.appStar;
  const e = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let DATA = null, err = "", host = null, player = null, panel = "", loaded = {};
  let st = { story: 0, screen: 0, done: [], pics: false, reports: [] };
  try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && typeof s === "object") st = Object.assign(st, s); } catch (x) {}
  if (!Array.isArray(st.done)) st.done = [];
  if (!Array.isArray(st.reports)) st.reports = [];
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (x) {} }

  /* References in the authenticity check become links: Quran S:A (a range links its first ayah),
     Bukhari N, Muslim N, and web addresses as given. */
  function linkRefs(text) {
    let h = e(text);
    h = h.replace(/https?:\/\/[^\s)]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
    h = h.replace(/\b(Bukhari|Muslim) (\d{1,5})\b/g, (m, b, n) => `<a href="https://sunnah.com/${b.toLowerCase()}:${n}" target="_blank" rel="noopener">${m}</a>`);
    h = h.replace(/(^|[\s(,])(\d{1,3}):(\d{1,3})((?: to \d{1,3})?)/g, (m, pre, s, a, rest) => `${pre}<a href="https://quran.com/${s}/${a}" target="_blank" rel="noopener">${s}:${a}${rest}</a>`);
    return h;
  }
  function story() { return DATA.stories[Math.min(Math.max(st.story, 0), DATA.stories.length - 1)]; }
  function hasPics(s) { return !!PICTURES[s.id]; }
  function loadScripts(list) {
    return list.reduce((p, src) => p.then(() => loaded[src] || (loaded[src] = new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = src; sc.onload = ok; sc.onerror = () => { loaded[src] = null; no(new Error(src)); }; document.head.appendChild(sc); }))), Promise.resolve());
  }
  function stopPicture() { if (player) { try { player.stop(); } catch (x) {} player = null; } }
  function css() {
    if (document.getElementById("stories-css")) return;
    const s = document.createElement("style"); s.id = "stories-css";
    s.textContent = `
.st-card{padding:0;overflow:hidden;gap:0;scroll-margin-top:calc(8px + var(--safe-t))}
.st-body{padding:18px;display:flex;flex-direction:column;gap:14px}
.st-screen{touch-action:pan-y;user-select:text;-webkit-user-select:text}
.st-text p{font-family:var(--f-read);font-size:calc(1.19rem * var(--ts));line-height:1.7;margin:0 0 .9em;overflow-wrap:break-word}
.st-text p:last-child{margin-bottom:0}
.st-text h2{font-size:1.55rem;margin:0 0 .6em;color:var(--teal)}
.st-note{font-size:.95rem;color:var(--muted);border-top:1px solid var(--line);padding-top:10px}
.st-pic{overflow:hidden;background:#cfe3f0;aspect-ratio:380/300}
.st-pic.big{aspect-ratio:auto;height:min(64vh,560px)}
.st-under{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 18px;border-bottom:1px solid var(--line)}
.st-cap{font-size:.88rem;line-height:1.4;color:var(--muted)}
.st-under .btn{flex:none}
.st-plain{position:relative;height:46px;overflow:hidden;background:linear-gradient(180deg,var(--b1),var(--b2))}
.st-bar{display:flex;flex-direction:column;gap:8px}
.st-bar .t{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:.92rem;font-weight:600;color:var(--muted)}
.st-line{height:8px;border-radius:99px;background:var(--sunk);overflow:hidden}
.st-line i{display:block;height:100%;border-radius:99px;background:var(--gold)}
.st-chk{display:flex;align-items:center;gap:8px;min-height:44px;color:var(--ink)}
.st-chk input{width:22px;height:22px;margin:0;accent-color:var(--teal)}
.st-meta{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:.92rem;color:var(--muted);border-top:1px solid var(--line);padding-top:8px}
.st-src{font-size:.88rem;line-height:1.45;color:var(--muted)}
.st-nav{display:grid;grid-template-columns:1fr 1.5fr;gap:10px;position:sticky;bottom:calc(var(--nav) + var(--safe-b));z-index:5;background:var(--bg);padding:10px 0}
.playing .st-nav{position:static}
.st-list{gap:0}
.st-list h2{margin-bottom:8px}
.st-list button.s{width:100%;text-align:left;display:grid;grid-template-columns:40px minmax(0,1fr) auto;align-items:center;gap:12px;border:0;border-top:1px solid var(--line);background:none;padding:10px 0;min-height:60px}
.st-list button.s b.nm{font-family:var(--f-read);font-weight:600;font-size:1.06rem;line-height:1.3}
.st-list button.s[aria-current="true"] b.nm{color:var(--teal)}
.st-list .sub{display:block;font-size:.88rem;color:var(--muted);font-weight:400}
.st-list .tick{color:var(--teal);font-weight:600;font-size:.88rem;display:flex;align-items:center;gap:4px}
.st-list .tick svg.i{width:18px;height:18px}
.st-auth h3{font-size:1.02rem;margin:14px 0 6px}
.st-auth ul,.st-auth ol{margin:0;padding-left:1.3em}
.st-auth li{margin-bottom:8px;line-height:1.55;font-family:var(--f-read);overflow-wrap:anywhere}
.st-report textarea{width:100%;min-height:100px;font:inherit;font-size:1rem;border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:6px 0 8px;background:var(--bg);color:var(--ink)}
`;
    document.head.appendChild(s);
  }

  function render(container) {
    host = container; css(); stopPicture();
    if (err || !DATA) window.band({ title: "Stories", sub: "Stories of the Prophets" });
    if (err) { host.innerHTML = `<section class="card"><p>${e(err)}</p><div class="row"><button class="btn primary" id="stRetry">Try again</button></div></section>`; host.querySelector("#stRetry").onclick = () => { err = ""; render(host); }; return; }
    if (!DATA) {
      host.innerHTML = `<section class="card"><p class="note">Loading the stories.</p></section>`;
      fetch("stories/stories.json").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => { DATA = j; if (host === container && document.body.contains(container)) render(container); }).catch(() => { err = "The stories could not be loaded. Check your connection, then tap Try again."; render(container); });
      return;
    }
    const s = story(), n = s.screens.length;
    st.screen = Math.min(Math.max(st.screen, 0), n - 1);
    const sc = s.screens[st.screen], last = st.screen === n - 1, si = DATA.stories.indexOf(s);
    if (last && !st.done.includes(s.id)) st.done.push(s.id);
    save();
    const pics = hasPics(s), picsOnly = st.pics && pics;
    window.band({ title: s.title, sub: `Story ${si + 1} of ${DATA.stories.length}`, left: `<button class="round" id="stList" aria-expanded="${panel === "list"}">${ic("list")} Story list</button>` });
    let h = panel === "list" ? listHTML() : "";
    h += `<section class="st-bar"><div class="t"><span>Screen ${st.screen + 1} of ${n}</span>${pics ? `<label class="st-chk"><input type="checkbox" id="stPics" ${st.pics ? "checked" : ""}> Pictures only</label>` : ""}</div>
      <div class="st-line" aria-hidden="true"><i style="width:${Math.round((st.screen + 1) / n * 100)}%"></i></div></section>`;
    h += `<section class="card st-card st-screen" id="stScreen">`;
    if (pics) h += `<div class="st-pic${picsOnly ? " big" : ""}" id="stPic"></div><div class="st-under"><div class="st-cap" id="stCap"></div><button class="btn" id="stReplay">Play again</button></div>`;
    else h += `<div class="st-plain" aria-hidden="true"><div class="tiles"></div></div>`;
    h += `<div class="st-body">`;
    if (!picsOnly) {
      h += `<div class="st-text">${sc.heading ? `<h2>${e(sc.heading)}</h2>` : ""}${sc.paragraphs.map(p => `<p>${e(p)}</p>`).join("")}</div>`;
      if (sc.note) h += `<div class="st-note">${e(sc.note)}</div>`;
    }
    h += `<div class="st-meta"${picsOnly ? ` style="border:0;padding:0"` : ""}><span>${sc.page ? "Book page " + sc.page : ""}</span><button class="btn quiet" id="stReport">Report a mistake</button></div>`;
    if (panel === "report") h += `<div class="st-report"><label class="note" for="stNote">Your note about this screen (kept on this device only)</label><textarea id="stNote"></textarea><div class="row"><button class="btn primary" id="stSave">Save note</button><button class="btn" id="stCancel">Cancel</button></div></div>`;
    h += `<div class="st-src">${e(SOURCE)}, pages ${e(s.source.pages)}.</div></div></section>`;
    h += `<div class="st-nav"><button class="btn big" id="stPrev" ${si === 0 && st.screen === 0 ? "disabled" : ""}>${ic("back")} Previous</button><button class="btn primary big" id="stNext" ${last && si === DATA.stories.length - 1 ? "disabled" : ""}>${last && si < DATA.stories.length - 1 ? "Next story" : "Next"}</button></div>`;
    if (last) {
      h += `<details class="card about st-auth" style="padding-top:6px;padding-bottom:10px"><summary>Authenticity check</summary>
        <p class="note">Status: ${e(s.status)}. Checked against the Quran (Saheeh International) and sahih hadith. Tap a reference to open it.</p>
        <h3>Authenticated</h3><ul>${s.authenticated.map(a => `<li>${linkRefs(a)}</li>`).join("")}</ul>
        <h3>Differences</h3><ol>${s.differences.map(a => `<li>${linkRefs(a)}</li>`).join("")}</ol>
        ${s.pending ? `<p class="note">${e(s.pending)}</p>` : ""}
      </details>
      ${si > 0 || si === DATA.stories.length - 1 ? `<section class="card">
        ${si === DATA.stories.length - 1 ? `<h2>You have finished all stories</h2>` : ""}
        ${si > 0 ? `<button class="btn wide" id="stPrevStory">Previous story</button>` : ""}
      </section>` : ""}`;
    }
    host.innerHTML = h;
    bind(s, sc, si, n);
    if (hasPics(s)) showPicture(s);
  }
  function listHTML() {
    return `<section class="card st-list"><h2>Story list</h2>${DATA.stories.map((x, i) => `<button class="s" data-story="${i}" aria-current="${i === st.story}"><span class="num">${star()}<b>${i + 1}</b></span><span><b class="nm">${e(x.title)}</b><span class="sub">${x.screens.length} screens${hasPics(x) ? ", with pictures" : ""}</span></span><span class="tick">${st.done.includes(x.id) ? ic("check") + "Finished" : ""}</span></button>`).join("")}
      <div class="row" style="border-top:1px solid var(--line);padding-top:14px"><button class="btn" id="stExport">Copy my notes (${st.reports.length})</button><button class="btn" id="stClose">Close list</button></div></section>`;
  }
  function go(storyIdx, screenIdx) {
    st.story = storyIdx; st.screen = screenIdx; panel = ""; save(); render(host);
    const top = host.querySelector("#stScreen"); if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
  }
  function next() { const s = story(), si = DATA.stories.indexOf(s); if (st.screen < s.screens.length - 1) go(si, st.screen + 1); else if (si < DATA.stories.length - 1) go(si + 1, 0); }
  function prev() { const s = story(), si = DATA.stories.indexOf(s); if (st.screen > 0) go(si, st.screen - 1); else if (si > 0) go(si - 1, DATA.stories[si - 1].screens.length - 1); }
  function bind(s, sc, si, n) {
    const $ = q => host.querySelector(q);
    $("#stNext").onclick = next; $("#stPrev").onclick = prev;
    document.getElementById("stList").onclick = () => { panel = panel === "list" ? "" : "list"; render(host); window.scrollTo(0, 0); };
    if ($("#stPics")) $("#stPics").onchange = ev => { st.pics = ev.target.checked; save(); render(host); };
    $("#stReport").onclick = () => { panel = panel === "report" ? "" : "report"; render(host); if (panel === "report") $("#stNote") && host.querySelector("#stNote").focus(); };
    if ($("#stSave")) $("#stSave").onclick = () => { const v = host.querySelector("#stNote").value.trim(); if (v) { st.reports.push({ story: s.id, title: s.title, screen: st.screen + 1, page: sc.page, note: v, date: window.dayKey() }); save(); tell("Note saved."); } panel = ""; render(host); };
    if ($("#stCancel")) $("#stCancel").onclick = () => { panel = ""; render(host); };
    if ($("#stClose")) $("#stClose").onclick = () => { panel = ""; render(host); };
    if ($("#stExport")) $("#stExport").onclick = () => {
      if (!st.reports.length) { tell("No notes saved yet."); return; }
      const txt = "Stories reports\n\n" + st.reports.map(r => `${r.title}, screen ${r.screen}${r.page ? ", book page " + r.page : ""} (${r.date}):\n${r.note}`).join("\n\n");
      if (typeof window.copyText === "function") window.copyText(txt); else { try { navigator.clipboard.writeText(txt).then(() => tell("Copied.")); } catch (x) { tell("Could not copy."); } }
    };
    host.querySelectorAll("[data-story]").forEach(b => b.onclick = () => go(+b.dataset.story, 0));
    if ($("#stNextStory")) $("#stNextStory").onclick = () => go(si + 1, 0);
    if ($("#stPrevStory")) $("#stPrevStory").onclick = () => go(si - 1, 0);
    if ($("#stReplay")) $("#stReplay").onclick = () => { if (player) player.play(); };
    /* swipe left for next, right for previous */
    const area = $("#stScreen"); let x0 = null, y0 = null;
    area.addEventListener("touchstart", ev => { const t = ev.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    area.addEventListener("touchend", ev => { if (x0 === null) return; const t = ev.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (dx < 0) next(); else prev(); } }, { passive: true });
  }
  function showPicture(s) {
    const box = host.querySelector("#stPic"), cap = host.querySelector("#stCap"), want = st.story * 1000 + st.screen;
    loadScripts(PICTURES[s.id]).then(() => {
      if (!document.body.contains(box) || st.story * 1000 + st.screen !== want) return;
      const def = (window.STORY_SCENES[s.id] || [])[st.screen];
      if (!def) { cap.textContent = ""; return; }
      cap.textContent = def.cap.includes("Picture is illustrative") ? def.cap : def.cap.replace(/\.?$/, ".") + " Picture is illustrative.";
      stopPicture(); player = window.ScenePlayer.mount(box, def);
    }).catch(() => { cap.textContent = "The picture could not be loaded."; });
  }
  function tell(m) { if (typeof window.toast === "function") window.toast(m); }
  function leave() { stopPicture(); }
  window.Stories = { render, leave };
})();
