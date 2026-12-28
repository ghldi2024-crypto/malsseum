// 말씀 읊조리기 v1.0 — verses.txt 를 읽어서 화면에 보여 줍니다.
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DAYS = ["주일", "월", "화", "수", "목", "금", "토"];
  const pad = n => String(n).padStart(2, "0");
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const md = s => `${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일`;
  let rows = [], latest = null, selYear = null, selMonth = null;

  // ---------- verses.txt 읽기 ----------
  // "갈라디아서 1장 4절", "시편 69편 30절", "로마서 8장 1, 2절", "요한복음 11:25~26"
  function parseRef(ref) {
    const m = ref.match(/^\s*(.+?)\s*(\d+)\s*(?:[장편]|:)\s*([\d\s,~\-–]+)\s*절?\s*$/);
    if (!m) return { book: ref.trim(), chapter: 0, verses: "" };
    return { book: m[1].trim(), chapter: +m[2], verses: m[3].replace(/\s/g, "").replace(/[,~–]/g, "-") };
  }
  const refOf = r => r.chapter ? `${r.book} ${r.chapter}${r.book === "시편" ? "편" : "장"} ${r.verses.replace(/-/g, "~")}절` : r.book;

  function parse(txt) {
    const out = [];
    txt.replace(/\r/g, "").split(/^\s*-{3,}\s*$/m).forEach(block => {
      let date = "", ref = "", body = [];
      block.split("\n").forEach(line => {
        const t = line.trim();
        if (!date && !ref && (t.startsWith("#") || !t)) return;
        let m;
        if (!date && (m = t.match(/^날짜\s*[:：]\s*(\d{4})[-.](\d{1,2})[-.](\d{1,2})/))) { date = `${m[1]}-${pad(m[2])}-${pad(m[3])}`; return; }
        if (!ref && (m = t.match(/^말씀\s*[:：]\s*(.+)$/))) { ref = m[1]; return; }
        body.push(line.replace(/\s+$/, ""));
      });
      if (date) out.push({ date, ...parseRef(ref), text: body.join("\n").trim() });
    });
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }
  const img = r => `cards/${r.date}.jpg`;

  // ---------- 알림 ----------
  let tt;
  function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2200); }

  // ---------- 파일 저장 / 공유 ----------
  const inKakao = /KAKAOTALK/i.test(navigator.userAgent);
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  // 이미지를 꾹 눌러 저장하는 화면 (카톡 안 브라우저처럼 바로 저장이 안 되는 곳)
  function showViewer(src) {
    $("vImg").src = src; $("vExt").hidden = !inKakao; $("viewer").showModal();
  }
  $("vClose").addEventListener("click", () => $("viewer").close());
  $("vExt").addEventListener("click", () => { location.href = "kakaotalk://web/openExternal?url=" + encodeURIComponent(location.href.split("#")[0]); });
  async function saveFile(blob, name, title, viewSrc) {
    const file = new File([blob], name, { type: blob.type || "image/jpeg" });
    if (!inKakao && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    if (inKakao || isMobile) { showViewer(viewSrc || URL.createObjectURL(blob)); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("이미지를 저장했어요");
  }
  async function saveCard(r) {
    try {
      const res = await fetch(img(r));
      if (!res.ok) throw 0;
      await saveFile(await res.blob(), `말씀카드-${r.date}.jpg`, refOf(r), img(r));
    } catch { toast("카드 이미지를 찾지 못했어요"); }
  }

  // ---------- 이번 주 말씀 ----------
  function renderWeek() {
    const r = latest; if (!r) return;
    $("wDate").textContent = `${r.date.slice(5, 7)}.${r.date.slice(8, 10)}`;
    const im = $("wCard"); im.src = img(r); im.alt = `${refOf(r)} 말씀 카드`;
    im.onerror = () => { $("wCardBtn").hidden = true; };
    $("cText").textContent = r.text; $("cRef").textContent = refOf(r);
  }
  $("wCardBtn").addEventListener("click", () => latest && openCard(latest));
  $("wCardBtn").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && latest) { e.preventDefault(); openCard(latest); } });

  // ---------- 오늘 카운터 (각자 휴대폰에 기억) ----------
  const today = () => ymd(new Date());
  const key = () => "malsseum-count-" + today();
  const getCount = () => { try { return +(localStorage.getItem(key()) || 0); } catch { return 0; } };
  const setCount = n => { try { localStorage.setItem(key(), String(n)); } catch {} };
  const todayLabel = (withYear) => { const d = new Date(); return `${withYear ? d.getFullYear() + "년 " : ""}${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]})`; };
  // 30일 지난 기록은 자동으로 정리
  try {
    const cut = new Date(); cut.setDate(cut.getDate() - 30); const cutKey = "malsseum-count-" + ymd(cut);
    Object.keys(localStorage).forEach(k => { if (k.startsWith("malsseum-count-") && k < cutKey) localStorage.removeItem(k); });
  } catch {}
  let drawTurn = 0;
  async function renderCounter() {
    const n = getCount(); $("cLive").textContent = `오늘 ${n}번`;
    const turn = ++drawTurn, url = await recordImage();
    if (turn === drawTurn) { const im = $("cCard"); im.src = url; im.alt = `${todayLabel(true)} 오늘 읊조리기 ${n}번`; }
  }
  const bump = d => { setCount(Math.max(0, getCount() + d)); renderCounter(); if (navigator.vibrate) navigator.vibrate(12); };
  $("cPlus").addEventListener("click", () => bump(1));
  $("cMinus").addEventListener("click", () => { if (getCount() > 0) bump(-1); });
  $("cReset").addEventListener("click", () => { if (getCount() && confirm("오늘 횟수를 0으로 되돌릴까요?")) { setCount(0); renderCounter(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) renderCounter(); });

  // 오늘 기록 이미지 (가로형 480×300 비율, 1.5배로 그려 선명하게, JPG로 가볍게)
  async function recordImage() {
    try { await Promise.all([document.fonts.load('56px "East Sea Dokdo"', "말씀읊조리기"), document.fonts.load('700 18px "Noto Sans KR"', "연제교회번0123456789사도행전장절"), document.fonts.load('500 19px "Noto Sans KR"', "년월일오늘읊조리기횟수")]); } catch {}
    const W = 480, H = 300, S = 1.5, c = document.createElement("canvas"); c.width = W * S; c.height = H * S;
    const g = c.getContext("2d"), sans = '"Noto Sans KR", sans-serif'; g.scale(S, S);
    g.fillStyle = "#f5efe3"; g.fillRect(0, 0, W, H); g.textBaseline = "alphabetic"; g.textAlign = "left";
    // 왼쪽: 제목, 날짜, 구절, 교회
    g.fillStyle = "#5c4a2e"; g.font = '56px "East Sea Dokdo", cursive'; g.fillText("말씀 읊조리기", 32, 71);
    g.fillStyle = "#6a5d4e"; g.font = `500 19px ${sans}`; g.fillText(todayLabel(true), 32, 118);
    g.fillStyle = "#5c4a2e"; g.font = `700 16px ${sans}`; g.fillText(latest ? refOf(latest) : "", 32, 145);
    try {
      const logo = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "logo.png"; });
      g.drawImage(logo, 32, 246, 24, 24);
    } catch {}
    g.fillStyle = "#2b2520"; g.font = `700 18px ${sans}`; g.fillText("연제교회", 64, 265);
    // 오른쪽: 횟수 칸
    const bx = W - 32 - 196, by = 30, bw = 196, bh = 240, cx = bx + bw / 2;
    g.fillStyle = "#fbf8f1"; g.strokeStyle = "#d8ccb6"; g.lineWidth = 2;
    g.beginPath(); if (g.roundRect) g.roundRect(bx, by, bw, bh, 24); else g.rect(bx, by, bw, bh); g.fill(); g.stroke();
    g.textAlign = "center"; g.fillStyle = "#6a5d4e"; g.font = `500 16px ${sans}`; g.fillText("오늘 읊조리기 횟수", cx, by + 65);
    const n = String(getCount());
    let fs = 80; g.font = `700 ${fs}px ${sans}`; let nw = g.measureText(n).width;
    g.font = `700 26px ${sans}`; const uw = g.measureText("번").width;
    if (nw + 3 + uw > bw - 24) { fs = Math.floor(fs * (bw - 27 - uw) / nw); g.font = `700 ${fs}px ${sans}`; nw = g.measureText(n).width; }
    const sx = cx - (nw + 3 + uw) / 2, base = by + bh / 2 + fs * 0.36 + 6;
    g.textAlign = "left"; g.fillStyle = "#5c4a2e"; g.font = `700 ${fs}px ${sans}`; g.fillText(n, sx, base);
    g.fillStyle = "#2b2520"; g.font = `700 26px ${sans}`; g.fillText("번", sx + nw + 3, base);
    return c.toDataURL("image/jpeg", 0.85);
  }

  // 카톡 공유
  const shareText = () => `${todayLabel(false)} 말씀 읊조리기 ${getCount()}번\n${latest ? refOf(latest) : ""}`;
  $("cShare").addEventListener("click", async () => {
    const text = shareText();
    try { await navigator.clipboard.writeText(text); toast("복사했어요. 카톡에 붙여 넣어 주세요"); return; } catch {}
    // 예전 브라우저용 복사
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch {}
    ta.remove(); toast(ok ? "복사했어요. 카톡에 붙여 넣어 주세요" : "복사할 수 없는 브라우저예요");
  });

  // ---------- 지난 말씀 ----------
  function renderPast() {
    const q = $("q").value.trim().replace(/\s+/g, "");
    $("years").classList.toggle("hide", !!q); $("months").classList.toggle("hide", !!q);
    let shown;
    if (q) {
      shown = rows.filter(r => (r.text + refOf(r)).replace(/\s+/g, "").includes(q));
      $("cap").textContent = shown.length ? `찾은 말씀 ${shown.length}개 · 옆으로 넘겨 보세요` : "";
    } else {
      const years = [...new Set(rows.map(r => r.date.slice(0, 4)))];
      $("years").innerHTML = years.map(y => `<button type="button" role="tab" aria-selected="${y === selYear}" data-y="${y}">${y}년</button>`).join("");
      const inYear = rows.filter(r => r.date.startsWith(selYear));
      const cnt = {}; inYear.forEach(r => { const m = +r.date.slice(5, 7); cnt[m] = (cnt[m] || 0) + 1; });
      $("months").innerHTML = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(m =>
        `<button type="button" data-m="${m}" aria-pressed="${m === selMonth}"${cnt[m] ? "" : " disabled"}>${m}월<small>${cnt[m] ? cnt[m] + "주" : "–"}</small></button>`).join("");
      shown = inYear.filter(r => +r.date.slice(5, 7) === selMonth);
      $("cap").textContent = `${selYear}년 ${selMonth}월 · ${shown.length}주 · 옆으로 넘겨 보세요`;
    }
    $("strip").innerHTML = shown.length ? shown.map(r =>
      `<button type="button" data-d="${esc(r.date)}"><img loading="lazy" src="${esc(img(r))}" alt="" data-d="${esc(r.date)}"><b>${esc(refOf(r))}</b><span>${esc(r.date.slice(0, 4))}년 ${esc(md(r.date))}</span></button>`).join("")
      : `<p class="empty">찾는 말씀이 없어요.</p>`;
    $("strip").scrollLeft = 0;
    $("strip").querySelectorAll("img").forEach(im => im.addEventListener("error", () => {
      const r = rows.find(x => x.date === im.dataset.d); const d = document.createElement("div");
      d.className = "ph"; d.textContent = r ? r.text : ""; im.replaceWith(d);
    }, { once: true }));
  }
  $("years").addEventListener("click", e => {
    const b = e.target.closest("button[data-y]"); if (!b) return;
    selYear = b.dataset.y;
    const ms = rows.filter(r => r.date.startsWith(selYear)).map(r => +r.date.slice(5, 7));
    selMonth = Math.max(...ms); renderPast();
  });
  $("months").addEventListener("click", e => { const b = e.target.closest("button[data-m]"); if (!b || b.disabled) return; selMonth = +b.dataset.m; renderPast(); });
  $("q").addEventListener("input", renderPast);
  $("strip").addEventListener("click", e => { const b = e.target.closest("button[data-d]"); if (b) openCard(rows.find(r => r.date === b.dataset.d)); });

  // ---------- 지난 말씀 넘겨 보기 (갤러리) ----------
  let gi = 0;
  function buildGallery() {
    $("gTrack").innerHTML = rows.map(r =>
      `<div class="slide"><div class="gimg"><img loading="lazy" src="${esc(img(r))}" alt="${esc(refOf(r))} 말씀 카드" data-d="${esc(r.date)}"></div>
        <div class="gtxt"><b>${esc(refOf(r))}</b><span>${esc(r.date.slice(0, 4))}년 ${esc(md(r.date))}</span><p>${esc(r.text)}</p></div></div>`).join("");
    $("gTrack").querySelectorAll("img").forEach(im => im.addEventListener("error", () => {
      const r = rows.find(x => x.date === im.dataset.d); const d = document.createElement("div");
      d.className = "ph"; d.textContent = r ? r.text : ""; im.replaceWith(d);
    }, { once: true }));
  }
  const setPos = () => { $("gPos").textContent = `${gi + 1} / ${rows.length}`; $("dCopy").textContent = "본문 복사"; };
  function openCard(r) {
    const k = rows.indexOf(r); if (k < 0) return;
    gi = k; $("dlg").showModal(); setPos();
    const t = $("gTrack"); t.scrollTo({ left: k * t.clientWidth, behavior: "instant" });
  }
  let st;
  $("gTrack").addEventListener("scroll", () => {
    cancelAnimationFrame(st); st = requestAnimationFrame(() => {
      const t = $("gTrack"), k = Math.round(t.scrollLeft / t.clientWidth);
      if (k !== gi && k >= 0 && k < rows.length) { gi = k; setPos(); }
    });
  });
  const go = d => { const t = $("gTrack"), k = Math.min(rows.length - 1, Math.max(0, gi + d)); t.scrollTo({ left: k * t.clientWidth, behavior: "smooth" }); };
  $("dlg").addEventListener("keydown", e => { if (e.key === "ArrowRight") { e.preventDefault(); go(1); } if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } });
  $("dClose").addEventListener("click", () => $("dlg").close());
  $("dSave").addEventListener("click", () => rows[gi] && saveCard(rows[gi]));
  $("dCopy").addEventListener("click", async () => {
    const r = rows[gi]; if (!r) return;
    try { await navigator.clipboard.writeText(`${r.text}\n\n${refOf(r)}`); $("dCopy").textContent = "복사했어요"; } catch { toast("복사할 수 없어요"); }
  });
  window.addEventListener("resize", () => { if ($("dlg").open) { const t = $("gTrack"); t.scrollTo({ left: gi * t.clientWidth, behavior: "instant" }); } });

  // ---------- 시작 ----------
  renderCounter();
  fetch("verses.txt", { cache: "no-cache" })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(t => {
      rows = parse(t);
      if (!rows.length) { $("cText").textContent = "아직 올린 말씀이 없어요."; return; }
      latest = rows[0]; selYear = latest.date.slice(0, 4); selMonth = +latest.date.slice(5, 7);
      renderWeek(); renderPast(); buildGallery(); renderCounter();
    })
    .catch(() => { $("cText").textContent = "말씀 목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요."; });
})();
