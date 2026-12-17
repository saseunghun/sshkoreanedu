// 수업 내용 간단 정리 → 정사각형 카드뉴스(1080×1080 PNG) 자동 만들기
(function () {
  const C = {};
  window.SSHC = C;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // **굵게** → 형광펜 강조
  const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<mark>$1</mark>");
  const MAX = 6; // 카드 한 장에 넣는 줄 수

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

  const STYLE = `
    .cn { width: 540px; height: 540px; box-sizing: border-box; position: relative; overflow: hidden; word-break: keep-all;
      font-family: "Pretendard", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif; letter-spacing: -.02em; }
    .cn * { box-sizing: border-box; }
    .cn .serif { font-family: "Noto Serif KR", "Nanum Myeongjo", "Batang", serif; }
    .cn-cover { background: #24452f; color: #fff; padding: 46px 44px; display: flex; flex-direction: column; }
    .cn-cover::before { content: ""; position: absolute; right: -90px; top: -90px; width: 300px; height: 300px; border-radius: 50%; border: 1px solid rgba(255,255,255,.1); }
    .cn-cover::after { content: ""; position: absolute; right: -40px; top: -40px; width: 200px; height: 200px; border-radius: 50%; border: 1px solid rgba(184,149,90,.35); }
    .cn-eye { font-size: 11px; font-weight: 800; letter-spacing: .3em; color: #d6b77d; }
    .cn-cover h1 { font-size: 40px; line-height: 1.25; margin: 22px 0 0; font-weight: 700; letter-spacing: -.04em; }
    .cn-rule { width: 54px; height: 2px; background: #b8955a; margin: 22px 0 16px; }
    .cn-meta { font-size: 16px; font-weight: 700; color: rgba(255,255,255,.82); line-height: 1.6; }
    .cn-brand { margin-top: auto; display: flex; align-items: center; gap: 12px; font-size: 14px; font-weight: 700; color: rgba(255,255,255,.85); }
    .cn-brand img { width: 46px; height: 46px; border-radius: 10px; background: #fffaf3; padding: 3px; object-fit: contain; }
    .cn-page { background: #fbf8f1; color: #1d2a22; padding: 34px 40px 30px; display: flex; flex-direction: column; }
    .cn-top { display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; font-weight: 800; color: #8b8f86; letter-spacing: .06em; }
    .cn-top b { color: #b8955a; font-family: Georgia, serif; font-size: 14px; letter-spacing: 0; }
    .cn-head { margin: 22px 0 6px; font-size: 27px; line-height: 1.3; font-weight: 700; color: #24452f; letter-spacing: -.04em; }
    .cn-hr { width: 38px; height: 3px; background: #b8955a; border-radius: 3px; margin: 10px 0 18px; }
    .cn-items { display: flex; flex-direction: column; gap: 12px; }
    .cn-item { display: flex; gap: 11px; font-size: 17.5px; line-height: 1.55; font-weight: 600; color: #2c3530; }
    .cn-item i { flex: 0 0 auto; width: 8px; height: 8px; border-radius: 50%; background: #b8955a; margin-top: 10px; }
    .cn-item mark, .cn-head mark { background: linear-gradient(transparent 55%, #f1dfb6 55%); color: inherit; padding: 0 2px; }
    .cn-foot { margin-top: auto; display: flex; justify-content: space-between; align-items: center; padding-top: 14px; border-top: 1px solid #e5dfd2; font-size: 11.5px; font-weight: 700; color: #8b8f86; }
    .cn-end { background: #f2ecdf; padding: 46px 44px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: #24452f; }
    .cn-end img { width: 96px; height: 96px; border-radius: 18px; background: #fff; padding: 6px; object-fit: contain; box-shadow: 0 10px 26px rgba(36,69,47,.15); }
    .cn-end h2 { font-size: 30px; line-height: 1.35; margin: 26px 0 10px; letter-spacing: -.04em; }
    .cn-end p { font-size: 15.5px; font-weight: 700; color: #5b6b5f; margin: 0; line-height: 1.6; }
    .cn-end .pill { margin-top: 22px; background: #24452f; color: #fff; font-weight: 800; font-size: 15px; padding: 12px 22px; border-radius: 99px; }`;

  C.html = function (card, k, n, meta) {
    const logo = esc(meta.logo || "assets/logo.png");
    if (card.cover) return `<div class="cn cn-cover"><div class="cn-eye">TODAY'S CLASS NOTE</div>
      <h1 class="serif">${fmt(card.title || "수업 내용 정리")}</h1><div class="cn-rule"></div>
      <div class="cn-meta">${esc(meta.cls || "")}<br>${esc(meta.dateText || "")}</div>
      <div class="cn-brand"><img src="${logo}" alt="">열매국어 사승훈T 국어</div></div>`;
    if (card.end) return `<div class="cn cn-end"><img src="${logo}" alt=""><h2 class="serif">오늘 배운 내용,<br>복습 QUIZ로 확인해요!</h2>
      <p>${esc(meta.cls || "")} · ${esc(meta.dateText || "")}</p><div class="pill">sshkoreanedu 에서 QUIZ 풀기 →</div></div>`;
    return `<div class="cn cn-page"><div class="cn-top"><span>수업 내용 간단 정리 · ${esc(meta.short || "")}</span><b>${String(k).padStart(2, "0")} / ${String(n - 1).padStart(2, "0")}</b></div>
      ${card.head ? `<div class="cn-head serif">${fmt(card.head)}</div><div class="cn-hr"></div>` : '<div style="height:26px"></div>'}
      <div class="cn-items">${card.items.map((t) => `<div class="cn-item"><i></i><span>${fmt(t)}</span></div>`).join("")}</div>
      <div class="cn-foot"><span>${esc(meta.cls || "")}</span><span>열매국어 사승훈T 국어</span></div></div>`;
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
