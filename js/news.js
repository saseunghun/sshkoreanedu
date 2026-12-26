// 📰 입시 뉴스 · 🏫 학교 소식 · 🗓️ 학교별 수업 시간표 (홍보 페이지 · 학생 화면 · 선생님 화면 공용)
(function () {
  const N = (window.SSHN = {});
  const esc = (s) => SSH.esc(s == null ? "" : String(s));
  N.CAT = { review: "📝 시험 총평", info: "📌 시험 정보", schedule: "📅 학사 일정", etc: "📎 기타 소식" };
  N.AUD = { all: "중·고등 공통", mid: "중등", high: "고등" };
  N.ST = { open: ["모집 중", "badge-green"], soon: ["마감 임박", "badge-gold"], wait: ["대기 접수", "badge-blue"], closed: ["마감", "badge-gray"] };
  const WD = ["일", "월", "화", "수", "목", "금", "토"];

  N.imgUrl = (p) => SSH.sb.storage.from("news").getPublicUrl(p).data.publicUrl;
  N.dateLabel = (d) => { if (!d) return ""; const t = new Date(d + "T00:00:00"); return `${t.getMonth() + 1}월 ${t.getDate()}일 (${WD[t.getDay()]})`; };
  N.examDday = (d) => {
    if (!d) return null;
    const n = Math.round((new Date(d + "T00:00:00") - new Date(SSH.today() + "T00:00:00")) / 86400000);
    return n < 0 ? null : n === 0 ? "D-DAY" : `D-${n}`;
  };
  N.host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "출처"; } };
  const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : "");
  const linkify = (t) => esc(t).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);

  // 카톡 글 → 기사 목록. 제목 줄(1~2줄) → ✎ 요약 줄 → ✎출처 URL 이 한 기사.
  N.parseKakao = function (text) {
    const out = []; let cur = null;
    const BUL = /^[\s]*([✎✏✐✍•·▶▷►\-–*●○◆◇■□※✔✓☞👉📌]+)\s*/u;
    const start = () => { if (cur && !cur.points.length && !cur.sources.length && out.length === 0 && !cur.subtitle) cur = null; if (cur) out.push(cur); cur = { title: "", subtitle: "", points: [], sources: [] }; };
    let gap = false; N.lastHeader = "";
    String(text || "").replace(/\r/g, "").split("\n").forEach((raw) => {
      const line = raw.trim(); if (!line) { gap = true; return; }
      const wasGap = gap; gap = false;
      const isBul = BUL.test(line);
      const body = line.replace(BUL, "").trim();
      const urls = body.match(/https?:\/\/[^\s]+/g) || [];
      const isSrc = /^(출처|원문|기사|링크|자료)\s*[:：]?/.test(body) || (urls.length && body.replace(/https?:\/\/[^\s]+/g, "").trim() === "");
      if (isSrc && urls.length) {
        if (!cur) start();
        urls.forEach((u) => cur.sources.push({ label: N.host(u), url: u }));
        return;
      }
      if (isBul) { if (!cur) start(); if (body) cur.points.push(body); return; }
      if (!cur || cur.points.length || cur.sources.length) start();
      // 제목 뒤에 빈 줄이 있고 또 제목 줄이 오면, 앞의 줄은 '12월 27일 입시 뉴스' 같은 머리말
      else if (wasGap && cur.title) { N.lastHeader = [cur.title, cur.subtitle].filter(Boolean).join(" "); cur.title = ""; cur.subtitle = ""; }
      if (!cur.title) cur.title = line; else cur.subtitle = cur.subtitle ? cur.subtitle + " " + line : line;
    });
    if (cur) out.push(cur);
    return out.filter((a) => a.title || a.points.length).map((a) => ({
      ...a, title: a.title || (a.points[0] || "").slice(0, 40),
    })).filter((a) => a.points.length || a.sources.length || out.length === 1);
  };

  function images(p) {
    return (p.images || []).length ? `<div class="nw-imgs">${p.images.map((im) => `<a href="${N.imgUrl(im)}" target="_blank" rel="noopener"><img src="${N.imgUrl(im)}" alt="" loading="lazy"></a>`).join("")}</div>` : "";
  }
  function sources(p) {
    const s = (p.sources || []).filter((x) => safeUrl(x.url));
    return s.length ? `<div class="nw-src">${s.map((x) => `<a class="btn btn-sub btn-sm" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">🔗 원문 보기 · ${esc(x.label || N.host(x.url))}</a>`).join("")}</div>` : "";
  }
  N.card = function (p, schoolName) {
    const dd = p.kind === "school" ? N.examDday(p.exam_date) : null;
    const tags = p.kind === "admission"
      ? `<span class="badge ${p.audience === "mid" ? "badge-blue" : p.audience === "high" ? "badge-green" : "badge-gray"}">${N.AUD[p.audience] || ""}</span>`
      : `<span class="badge badge-green">${esc(schoolName || "학교")}</span><span class="badge badge-gray">${N.CAT[p.category] || ""}</span>${dd ? `<span class="badge badge-red">${dd}</span>` : ""}`;
    return `<article class="nw-card">
      <div class="nw-tags">${p.pinned ? '<span class="badge badge-gold">📌 중요</span>' : ""}${tags}${p.kind === "school" ? `<span class="muted small">${N.dateLabel(p.post_date)}</span>` : ""}</div>
      <h3 class="nw-title">${esc(p.title)}</h3>${p.subtitle ? `<div class="nw-sub">${esc(p.subtitle)}</div>` : ""}
      ${(p.points || []).length ? `<ul class="nw-pts">${p.points.map((t) => `<li>${linkify(t)}</li>`).join("")}</ul>` : ""}
      ${images(p)}${sources(p)}</article>`;
  };

  async function fetchSchools() {
    const { data } = await SSH.sb.from("schools").select("*").order("sort_order").order("name");
    return data || [];
  }
  // 학생 학교 이름(예: 동북고, 동북고등학교, OO중) → 학교 목록의 이름
  N.matchSchool = function (name, schools) {
    const n = String(name || "").replace(/\s/g, "");
    if (!n) return null;
    const hit = schools.find((s) => n === s.name || n.startsWith(s.name.replace(/고$/, "")) && /고/.test(s.name) && /고/.test(n));
    if (hit) return hit;
    if (/중(학교)?$/.test(n)) return schools.find((s) => s.name === "중등") || null;
    return schools.find((s) => n.includes(s.name) || s.name.includes(n)) || null;
  };

  // 목록 화면 그리기: kind = 'admission' | 'school'
  N.mount = async function (el, kind, opt) {
    opt = opt || {};
    const schools = await fetchSchools();
    const sName = (id) => (schools.find((s) => s.id === id) || {}).name || "";
    const { data, error } = await SSH.sb.from("news_posts").select("*").eq("kind", kind)
      .order("post_date", { ascending: false }).order("created_at", { ascending: false }).limit(300);
    if (error) { el.innerHTML = '<div class="card empty">소식을 불러오지 못했어요.</div>'; return; }
    const all = data || [];
    const mine = kind === "school" ? N.matchSchool(opt.mySchool, schools) : null;
    let F = kind === "admission" ? (opt.aud || "all") : (mine ? mine.id : "all"), CATF = "all", Q = "", SHOW = 20;
    const usedSchools = schools.filter((s) => all.some((p) => p.school_id === s.id));
    if (mine && !usedSchools.includes(mine)) usedSchools.unshift(mine);
    el.innerHTML = `
      ${kind === "school" ? '<div class="nw-dday" data-r="dday"></div>' : ""}
      <div class="nw-filter">
        <div class="filter-row" data-r="f1">${kind === "admission"
          ? Object.entries({ all: "전체", mid: "중등", high: "고등" }).map(([k, l]) => `<button class="chip ${F === k ? "active" : ""}" data-v="${k}">${l}</button>`).join("")
          : `<button class="chip ${F === "all" ? "active" : ""}" data-v="all">전체 학교</button>` + usedSchools.map((s) => `<button class="chip ${F === s.id ? "active" : ""}" data-v="${s.id}">${esc(s.name)}${mine && mine.id === s.id ? " · 우리 학교" : ""}</button>`).join("")}</div>
        ${kind === "school" ? `<div class="filter-row" data-r="f2"><button class="chip active" data-v="all">전체</button>${Object.entries(N.CAT).map(([k, l]) => `<button class="chip" data-v="${k}">${l}</button>`).join("")}</div>` : ""}
        <input type="search" data-r="q" placeholder="${kind === "admission" ? "뉴스 검색 (예: 학생부, 수능, 고교학점제)" : "소식 검색 (예: 기말, 범위)"}">
      </div>
      <div data-r="list"></div>`;
    const R = (k) => el.querySelector(`[data-r="${k}"]`);
    if (kind === "school") {
      const up = all.filter((p) => N.examDday(p.exam_date)).sort((a, b) => (a.exam_date < b.exam_date ? -1 : 1)).slice(0, 6);
      R("dday").innerHTML = up.length ? up.map((p) => `<div class="nw-dd"><b>${N.examDday(p.exam_date)}</b><span>${esc(sName(p.school_id))} · ${esc(p.title)}</span></div>`).join("") : "";
      R("dday").hidden = !up.length;
    }
    const filtered = () => all.filter((p) => {
      if (kind === "admission" && F !== "all" && p.audience !== F && p.audience !== "all") return false;
      if (kind === "school" && F !== "all" && p.school_id !== F) return false;
      if (kind === "school" && CATF !== "all" && p.category !== CATF) return false;
      if (Q) { const hay = [p.title, p.subtitle, ...(p.points || [])].join(" ").toLowerCase(); if (!hay.includes(Q)) return false; }
      return true;
    }).sort((a, b) => (b.pinned - a.pinned) || (a.post_date < b.post_date ? 1 : a.post_date > b.post_date ? -1 : 0));
    function draw() {
      const list = filtered(), part = list.slice(0, SHOW);
      if (!list.length) { R("list").innerHTML = `<div class="card empty">${all.length ? "조건에 맞는 소식이 없어요." : kind === "admission" ? "곧 입시 뉴스가 올라옵니다." : "곧 학교 소식이 올라옵니다."}</div>`; return; }
      let html = "", last = null;
      part.forEach((p) => {
        const key = p.pinned ? "pin" : p.post_date;
        if (kind === "admission" && key !== last) { html += `<div class="nw-day">${p.pinned ? "📌 꼭 읽어 보세요" : `${N.dateLabel(p.post_date)} 입시 뉴스`}</div>`; last = key; }
        html += N.card(p, sName(p.school_id));
      });
      if (list.length > SHOW) html += `<button class="btn btn-ghost nw-more" data-r="more">더 보기 (${list.length - SHOW}개 남음)</button>`;
      R("list").innerHTML = html;
      const m = R("more"); if (m) m.onclick = () => { SHOW += 20; draw(); };
    }
    const chips = (r, set) => R(r) && R(r).addEventListener("click", (e) => {
      const c = e.target.closest(".chip"); if (!c) return;
      R(r).querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === c));
      set(c.dataset.v); SHOW = 20; draw();
    });
    chips("f1", (v) => (F = v)); chips("f2", (v) => (CATF = v));
    let tm; R("q").addEventListener("input", (e) => { clearTimeout(tm); tm = setTimeout(() => { Q = e.target.value.trim().toLowerCase(); SHOW = 20; draw(); }, 200); });
    draw();
  };

  // 홍보 페이지 첫 화면: 학교별 수업 시간표
  N.timetable = async function (el) {
    const [schools, tt] = await Promise.all([fetchSchools(), SSH.sb.from("timetable").select("*").order("sort_order").order("created_at")]);
    const rows = tt.data || [];
    const used = schools.filter((s) => rows.some((r) => r.school_id === s.id));
    if (!used.length) { el.hidden = true; return; }
    el.hidden = false;
    let cur = used[0].id;
    const draw = () => {
      el.querySelector(".tt-tabs").innerHTML = used.map((s) => `<button class="${s.id === cur ? "active" : ""}" data-s="${s.id}">${esc(s.name)}</button>`).join("");
      el.querySelector(".tt-list").innerHTML = rows.filter((r) => r.school_id === cur).map((r) => {
        const st = N.ST[r.status] || N.ST.open;
        return `<div class="tt-row ${r.status === "closed" ? "closed" : ""}"><div class="tt-name">${esc(r.class_name)}</div>
          <div class="tt-time">🕘 ${esc(r.day_time || "시간 협의")}</div>
          <div class="tt-meta">${r.start_date ? `<span>개강 ${N.dateLabel(r.start_date)}</span>` : ""}<span class="badge ${st[1]}">${st[0]}</span></div>
          ${r.memo ? `<div class="tt-memo">${esc(r.memo)}</div>` : ""}</div>`;
      }).join("");
    };
    el.innerHTML = `<div class="tt-head"><h2>🗓️ 학교별 수업 시간표</h2><a class="btn btn-main btn-sm" href="tel:01053900252">📞 상담 문의 010-5390-0252</a></div>
      <div class="tt-tabs"></div><div class="tt-list"></div>
      <div class="tt-foot muted small">시간표는 바뀔 수 있어요. 자세한 수업 안내는 전화나 문자로 문의해 주세요. <a href="sms:01053900252">✉️ 문자 보내기</a></div>`;
    el.querySelector(".tt-tabs").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { cur = b.dataset.s; draw(); } });
    draw();
  };
})();
