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
    im.onerror = () => { $("wCardBtn").hidden = true; $("wSave").hidden = true; };
    $("wText").textContent = r.text; $("wRef").textContent = refOf(r);
  }
  $("wCardBtn").addEventListener("click", () => latest && openCard(latest));
  $("wSave").addEventListener("click", () => latest && saveCard(latest));

  // ---------- 오늘 카운터 (각자 휴대폰에 기억) ----------
  const today = () => ymd(new Date());
  const key = () => "malsseum-count-" + today();
  const getCount = () => { try { return +(localStorage.getItem(key()) || 0); } catch { return 0; } };
  const setCount = n => { try { localStorage.setItem(key(), String(n)); } catch {} };
  const todayLabel = (withYear) => { const d = new Date(); return `${withYear ? d.getFullYear() + "년 " : ""}${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]})`; };
  function renderCounter() { $("cToday").textContent = todayLabel(false); $("cNum").textContent = getCount(); }
  $("cPlus").addEventListener("click", () => { setCount(getCount() + 1); renderCounter(); if (navigator.vibrate) navigator.vibrate(12); });
  $("cReset").addEventListener("click", () => { if (getCount() && confirm("오늘 횟수를 0으로 되돌릴까요?")) { setCount(0); renderCounter(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) renderCounter(); });

  // 오늘 기록 이미지 (1080×1350)
  async function recordImage() {
    try { await Promise.all([document.fonts.load('132px "East Sea Dokdo"', "말씀읊조리기"), document.fonts.load('700 50px "Noto Sans KR"', "연제교회"), document.fonts.load('500 46px "Noto Sans KR"', "가")]); } catch {}
    const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), sans = '"Noto Sans KR", sans-serif';
    g.fillStyle = "#f5efe3"; g.fillRect(0, 0, W, H); g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.fillStyle = "#5c4a2e"; g.font = '132px "East Sea Dokdo", cursive'; g.fillText("말씀 읊조리기", W / 2, 220);
    g.fillStyle = "#6a5d4e"; g.font = `500 40px ${sans}`; g.fillText(todayLabel(true), W / 2, 300);
    // 횟수 상자
    const bx = 96, by = 360, bw = W - 192, bh = 330;
    g.fillStyle = "#fbf8f1"; g.strokeStyle = "#d8ccb6"; g.lineWidth = 2;
    g.beginPath(); g.roundRect ? g.roundRect(bx, by, bw, bh, 36) : g.rect(bx, by, bw, bh); g.fill(); g.stroke();
    g.fillStyle = "#6a5d4e"; g.font = `400 36px ${sans}`; g.fillText("오늘 읊조리기 횟수", W / 2, by + 80);
    const n = String(getCount());
    g.font = `700 200px ${sans}`; const nw = g.measureText(n).width; g.font = `700 64px ${sans}`; const uw = g.measureText("번").width;
    const sx = W / 2 - (nw + 12 + uw) / 2;
    g.textAlign = "left"; g.fillStyle = "#5c4a2e"; g.font = `700 200px ${sans}`; g.fillText(n, sx, by + 285);
    g.fillStyle = "#2b2520"; g.font = `700 64px ${sans}`; g.fillText("번", sx + nw + 12, by + 285); g.textAlign = "center";
    // 말씀
    const lines = (latest ? latest.text : "").split("\n").filter(Boolean).slice(0, 7);
    let fs = 46; g.font = `500 ${fs}px ${sans}`;
    const widest = Math.max(1, ...lines.map(l => g.measureText(l).width));
    if (widest > W - 160) fs = Math.max(28, Math.floor(fs * (W - 160) / widest));
    g.fillStyle = "#2b2520"; g.font = `500 ${fs}px ${sans}`;
    let y = 800; lines.forEach(l => { g.fillText(l, W / 2, y); y += fs * 1.65; });
    g.fillStyle = "#5c4a2e"; g.font = `700 38px ${sans}`; g.fillText(latest ? refOf(latest) : "", W / 2, y + 20);
    // 로고 + 연제교회
    try {
      const logo = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "logo.png"; });
      g.font = `700 50px ${sans}`; const tw = g.measureText("연제교회").width, x0 = W / 2 - (64 + 16 + tw) / 2;
      g.drawImage(logo, x0, H - 144, 64, 64); g.textAlign = "left"; g.fillStyle = "#2b2520"; g.fillText("연제교회", x0 + 80, H - 94);
    } catch {}
    const blob = await new Promise(ok => c.toBlob(ok, "image/png"));
    return { blob, url: c.toDataURL("image/png") };
  }
  $("cImg").addEventListener("click", async () => { const r = await recordImage(); saveFile(r.blob, `말씀읊조리기-${today()}.png`, "말씀 읊조리기", r.url); });

  // 카톡 공유
  const shareText = () => `${todayLabel(false)} 말씀 읊조리기 ${getCount()}번\n${latest ? refOf(latest) : ""}`;
  const site = window.SITE_URL || location.href.split(/[?#]/)[0];
  let kakaoReady = false;
  try { if (window.Kakao && window.KAKAO_JS_KEY) { if (!Kakao.isInitialized()) Kakao.init(window.KAKAO_JS_KEY); kakaoReady = Kakao.isInitialized(); } } catch {}
  $("cShare").addEventListener("click", async () => {
    const text = shareText();
    if (kakaoReady) {
      try { Kakao.Share.sendDefault({ objectType: "text", text, link: { mobileWebUrl: site, webUrl: site }, buttonTitle: "말씀 보러 가기" }); return; } catch {}
    }
    if (!inKakao && navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(text); toast("복사했어요. 카톡 채팅방에 붙여 넣어 주세요"); }
    catch { toast("복사할 수 없는 브라우저예요"); }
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

  // ---------- 카드 크게 보기 ----------
  let cur = null;
  function openCard(r) {
    if (!r) return; cur = r;
    const im = $("dImg"); im.hidden = false; im.src = img(r); im.alt = `${refOf(r)} 말씀 카드`; im.onerror = () => { im.hidden = true; };
    $("dRef").textContent = refOf(r); $("dDate").textContent = `${r.date.slice(0, 4)}년 ${md(r.date)}`; $("dText").textContent = r.text;
    $("dCopy").textContent = "본문 복사"; $("dlg").showModal();
  }
  $("dClose").addEventListener("click", () => $("dlg").close());
  $("dlg").addEventListener("click", e => { if (e.target === $("dlg")) $("dlg").close(); });
  $("dSave").addEventListener("click", () => cur && saveCard(cur));
  $("dCopy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(`${cur.text}\n\n${refOf(cur)}`); $("dCopy").textContent = "복사했어요"; } catch { toast("복사할 수 없어요"); }
  });

  // ---------- 시작 ----------
  renderCounter();
  fetch("verses.txt", { cache: "no-cache" })
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(t => {
      rows = parse(t);
      if (!rows.length) { $("wText").textContent = "아직 올린 말씀이 없어요."; return; }
      latest = rows[0]; selYear = latest.date.slice(0, 4); selMonth = +latest.date.slice(5, 7);
      renderWeek(); renderPast();
    })
    .catch(() => { $("wText").textContent = "말씀 목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요."; });
})();
