// 수업 내용 간단 정리 → 정사각형 카드뉴스(1080×1080 PNG) 자동 만들기
(function () {
  const C = {};
  window.SSHC = C;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // **굵게** → 형광펜 강조
  const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<mark>$1</mark>");
  const MAX = 5; // 카드 한 장에 넣는 줄 수

  /* 본문 나누기
     - 빈 줄로 덩어리를 나눔
     - 덩어리 첫 줄이 '#', '■', '▶', '[', '1.' 로 시작하거나 짧으면 소제목
     - '-', '·', '•', '*' 로 시작하는 줄은 항목 */
  C.split = function (title, body) {
    const blocks = String(body || "").replace(/\r/g, "").split(/\n\s*\n/).map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean)).filter((b) => b.length);
    const cards = [];
    blocks.forEach((lines) => {
      let head = "";
      const first = lines[0];
      if (/^(#+|■|▶|◆|●|\[|\d{1,2}[.)])/.test(first) || (lines.length > 1 && first.length <= 24)) {
        head = first.replace(/^#+\s*|^[■▶◆●]\s*/, "").replace(/^\[(.+)\]$/, "$1");
        lines = lines.slice(1);
      }
      const items = lines.map((l) => l.replace(/^[-·•*]\s*/, ""));
      if (!items.length) { cards.push({ head, items: [] }); return; }
      for (let i = 0; i < items.length; i += MAX) cards.push({ head: head + (i ? " (계속)" : ""), items: items.slice(i, i + MAX) });
    });
    return [{ cover: true, title }, ...cards, { end: true }];
  };

  // 디자인: 직전 보충 수업 FINAL 강조 노트 (남색 · 노란 형광펜 · 굵은 고딕)
  const STYLE = `
    .cn { width: 540px; height: 540px; box-sizing: border-box; position: relative; overflow: hidden; word-break: keep-all;
      font-family: "Noto Sans KR", "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif; letter-spacing: -.02em; color: #0E1A3A; }
    .cn * { box-sizing: border-box; }
    .cn mark { background: linear-gradient(transparent 58%, #FFD43B 58%); color: inherit; padding: 0 1px; }
    .cn-cover, .cn-end { background: #0E1A3A; color: #fff; padding: 40px 40px 34px; display: flex; flex-direction: column; }
    .cn-cover::before, .cn-end::before { content: ""; position: absolute; top: 0; right: 0; width: 150px; height: 9px; background: #FFD43B; }
    .cn-big { position: absolute; right: -14px; bottom: 26px; font-size: 200px; font-weight: 900; line-height: 1; letter-spacing: -10px; color: rgba(255,255,255,.05); }
    .cn-pills { display: flex; gap: 7px; align-items: center; }
    .cn-pill { background: #FFD43B; color: #0E1A3A; font-size: 13px; font-weight: 900; padding: 5px 11px; border-radius: 999px; }
    .cn-pill.line { background: none; color: #fff; border: 1px solid rgba(255,255,255,.5); font-weight: 700; padding: 4px 11px; }
    .cn-cls { margin-top: 26px; font-size: 16px; font-weight: 500; color: #C9D2EA; }
    .cn-cover h1 { margin: 10px 0 0; font-size: 48px; font-weight: 900; line-height: 1.18; letter-spacing: -2.5px; position: relative; }
    .cn-cover h1 mark { background: none; color: #FFD43B; padding: 0; }
    .cn-sub { margin-top: 18px; font-size: 18px; font-weight: 700; line-height: 1.5; position: relative; }
    .cn-sub b { color: #FFD43B; }
    .cn-bottom { margin-top: auto; padding-top: 14px; border-top: 1px solid rgba(255,255,255,.15); display: flex; justify-content: space-between; align-items: center; position: relative; }
    .cn-bottom span:first-child { font-size: 15px; font-weight: 900; }
    .cn-bottom span:last-child { font-size: 12px; font-weight: 700; color: #FFD43B; }
    .cn-page { background: #F3F5FA; display: flex; flex-direction: column; }
    .cn-bar { background: #0E1A3A; color: #fff; padding: 13px 32px; display: flex; justify-content: space-between; align-items: center; }
    .cn-bar span:first-child { font-size: 11px; font-weight: 700; letter-spacing: .5px; }
    .cn-bar span:last-child { font-size: 12px; font-weight: 900; color: #FFD43B; }
    .cn-main { flex: 1; padding: 24px 32px 0; display: flex; flex-direction: column; gap: 12px; min-height: 0; }
    .cn-tag { align-self: flex-start; background: #2F6BFF; color: #fff; font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 4px; }
    .cn-head { margin: 0; font-size: 29px; font-weight: 900; line-height: 1.22; letter-spacing: -1px; }
    .cn-head mark { background: linear-gradient(transparent 58%, #FFD43B 58%); }
    .cn-items { display: flex; flex-direction: column; gap: 8px; }
    .cn-item { display: flex; gap: 11px; align-items: flex-start; background: #fff; border-radius: 12px; padding: 11px 15px; box-shadow: 0 4px 12px rgba(14,26,58,.08);
      font-size: 15.5px; font-weight: 700; line-height: 1.45; }
    .cn-item i { flex: none; width: 24px; height: 24px; border-radius: 7px; background: #0E1A3A; color: #FFD43B; font-style: normal; font-size: 12px; font-weight: 900;
      display: flex; align-items: center; justify-content: center; margin-top: 1px; }
    .cn-items.dense .cn-item { padding: 8px 13px; font-size: 14px; }
    .cn-foot { padding: 12px 32px 15px; display: flex; justify-content: space-between; align-items: center; }
    .cn-foot span:first-child { font-size: 12px; font-weight: 900; }
    .cn-foot span:last-child { font-size: 11px; font-weight: 500; color: #5A6585; }
    .cn-end { justify-content: center; }
    .cn-end h2 { margin: 18px 0 0; font-size: 40px; font-weight: 900; line-height: 1.22; letter-spacing: -2px; position: relative; }
    .cn-end h2 b { color: #FFD43B; }
    .cn-end .cn-go { margin-top: 26px; align-self: flex-start; background: #FFD43B; color: #0E1A3A; font-size: 16px; font-weight: 900; padding: 12px 20px; border-radius: 12px; position: relative; }`;

  C.html = function (card, k, n, meta) {
    const total = n - 1;
    if (card.cover) return `<div class="cn cn-cover"><div class="cn-big">${esc(meta.short || "")}</div>
      <div class="cn-pills"><span class="cn-pill">수업 내용 정리</span><span class="cn-pill line">${esc(meta.short || "CLASS NOTE")}</span></div>
      <div class="cn-cls">${esc(meta.cls || "")} · ${esc(meta.dateText || "")}</div>
      <h1>${fmt(card.title || "수업 내용 정리")}</h1>
      <div class="cn-sub">오늘 수업의 핵심을<br><b>${total - 1}장</b>에 정리했어요</div>
      <div class="cn-bottom"><span>사승훈T 국어</span><span>넘겨서 복습하기 →</span></div></div>`;
    if (card.end) return `<div class="cn cn-end"><div class="cn-pills"><span class="cn-pill">복습 체크</span></div>
      <h2>오늘 배운 내용,<br><b>복습 QUIZ</b>로<br>확인해요!</h2>
      <div class="cn-go">쏙 SSOK에서 QUIZ 풀기 →</div>
      <div class="cn-bottom" style="margin-top:auto"><span>사승훈T 국어</span><span>${esc(meta.cls || "")} · ${esc(meta.short || "")}</span></div></div>`;
    const dense = card.items.length >= 5 || card.items.some((t) => t.length > 42);
    return `<div class="cn cn-page"><div class="cn-bar"><span>${esc(meta.cls || "")} · ${esc(meta.short || "")} 수업 정리</span><span>${String(k + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}</span></div>
      <div class="cn-main"><span class="cn-tag">핵심 ${String(k).padStart(2, "0")}</span>
      ${card.head ? `<h2 class="cn-head">${fmt(card.head)}</h2>` : ""}
      <div class="cn-items ${dense ? "dense" : ""}">${card.items.map((t, x) => `<div class="cn-item"><i>${x + 1}</i><span>${fmt(t)}</span></div>`).join("")}</div></div>
      <div class="cn-foot"><span>사승훈T 국어</span><span>${esc(card.head ? "" : "수업 내용 정리")}</span></div></div>`;
  };

  C.meta = function (cls, date) {
    if (!date) return { cls, dateText: "", short: "" };
    const [y, m, d] = date.split("-").map(Number);
    const day = ["일", "월", "화", "수", "목", "금", "토"][new Date(y, m - 1, d, 12).getDay()];
    return { cls, dateText: `${y}년 ${m}월 ${d}일 (${day})`, short: `${m}/${d}` };
  };

  // 카드마다 PNG(Blob) 만들기
  C.make = async function (title, body, meta) {
    if (typeof html2canvas === "undefined") throw new Error("이미지 만들기 기능을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.");
    const cards = C.split(title, body);
    const host = document.createElement("div");
    host.style.cssText = "position:absolute;left:-12000px;top:0;width:540px;";
    host.innerHTML = `<style>${STYLE}</style>`;
    document.body.appendChild(host);
    const out = [];
    try {
      for (let k = 0; k < cards.length; k++) {
        const box = document.createElement("div");
        box.innerHTML = C.html(cards[k], k, cards.length, meta);
        host.appendChild(box);
        const imgs = [...box.querySelectorAll("img")];
        await Promise.all(imgs.map((im) => (im.complete ? 1 : new Promise((r) => { im.onload = im.onerror = r; }))));
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const canvas = await html2canvas(box.firstElementChild, { scale: 2, useCORS: true, backgroundColor: null, logging: false });
        out.push(await new Promise((r) => canvas.toBlob(r, "image/png")));
        box.remove();
      }
    } finally {
      host.remove();
    }
    return out;
  };
  C.STYLE = STYLE;
})();
