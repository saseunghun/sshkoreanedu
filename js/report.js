// 학생 분석지 그리기 · 자동 피드백 · PNG 만들기
(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const R = {};
  window.SSHR = R;

  R.TITLES = { lesson: "학생 개인 수업 분석지", clinic: "학생 클리닉 수업 분석지" };
  R.HW = { done: "완료", partial: "일부 완료", missing: "미완료" };

  R.typeFeedback = (name) => (window.WRONG_TYPES || []).find((t) => t.type === name)?.feedback || "";

  // 오답 유형 → 자동 피드백 문장
  R.buildFeedback = function (kind, d) {
    const block = (types) => (types || []).map((t, i) => `(${i + 1}) ${R.typeFeedback(t)}`);
    if (kind === "clinic") return block(d.clinic?.types).join("\n");
    const out = [];
    if (d.pre?.types?.length) out.push("[수업 TEST]", ...block(d.pre.types));
    if (d.post?.types?.length) out.push("[마무리 TEST]", ...block(d.post.types));
    return out.join("\n");
  };

  R.pct = (t) => (t && !t.skip && t.total > 0 ? Math.round((Math.min(t.correct, t.total) / t.total) * 100) : 0);
  // 미실시(반 전체) · 미응시(학생 개인)
  R.SKIP = { notheld: "미실시", absent: "미응시" };
  R.isSkip = (t) => !!(t && t.skip);
  R.skipLabel = (t) => (t && t.skip ? R.SKIP[t.skip] || "미실시" : "");

  R.fmtDateLong = function (v) {
    if (!v) return "-";
    const [y, m, d] = v.split("-").map(Number);
    const day = ["일", "월", "화", "수", "목", "금", "토"][new Date(y, m - 1, d, 12).getDay()];
    return `${y}년 ${String(m).padStart(2, "0")}월 ${String(d).padStart(2, "0")}일 · ${day}요일`;
  };
  const short = (v) => (v ? `${Number(v.slice(5, 7))}/${Number(v.slice(8, 10))}` : "");

  const HW = R.HW;

  function ring(t) {
    const p = R.pct(t);
    return `<svg class="rpt-ring" viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="48"></circle>
      <circle class="prog" cx="60" cy="60" r="48" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - p}"></circle>
      <text x="60" y="62">${p}%</text></svg>`;
  }

  function skipCard(name, t, alt) {
    const lab = R.skipLabel(t);
    const msg = t.skip === "absent" ? "이번 TEST에 응시하지 못했어요." : "이번 수업에서는 진행하지 않았어요.";
    return `<div class="rpt-test skip ${alt ? "alt" : ""}">
      <div class="rpt-test-name">${name}</div>
      <div class="rpt-test-top"><div class="rpt-skip-ring">${lab}</div><div><div class="rpt-skip-msg">${msg}</div>${t.reason ? `<div class="rpt-tags"><span class="rpt-tag">사유 · ${esc(t.reason)}</span></div>` : ""}</div></div>
      <div class="rpt-wrong"><div class="rpt-wrong-h">주요 오답</div><div class="rpt-none">-</div></div>
    </div>`;
  }

  function testCard(name, t, avg, prev, alt) {
    if (R.isSkip(t)) return skipCard(name, t, alt);
    const p = R.pct(t);
    const tags = [];
    if (prev && !R.isSkip(prev)) {
      const d = p - R.pct(prev);
      tags.push(d === 0 ? `<span class="rpt-tag">지난번과 같음</span>` : `<span class="rpt-tag ${d > 0 ? "up" : "down"}">지난번 대비 ${d > 0 ? "▲" : "▼"} ${Math.abs(d)}%p</span>`);
    }
    const items = [...(t?.types || []), ...(t?.extraWrong || "").split("\n").map((s) => s.trim()).filter(Boolean)];
    const perfect = t && t.total > 0 && t.correct >= t.total;
    const wrong = items.length
      ? items.map((s, i) => `<div class="rpt-wrong-row"><b>${String(i + 1).padStart(2, "0")}</b><span>${esc(s)}</span></div>`).join("")
      : perfect ? '<div class="rpt-perfect">모두 맞혔습니다. 훌륭해요!</div>' : '<div class="rpt-none">-</div>';
    const nums = (t?.nums || []).length ? `<span class="rpt-nums">틀린 문항 · ${t.nums.join(", ")}번</span>` : "";
    return `<div class="rpt-test ${alt ? "alt" : ""}">
      <div class="rpt-test-name">${name}</div>
      <div class="rpt-test-top">${ring(t)}<div><div class="rpt-score">${t ? Math.min(t.correct, t.total) : "-"}<span> / ${t ? t.total : "-"} 문항</span></div><div class="rpt-tags">${tags.join("")}</div></div></div>
      <div class="rpt-wrong"><div class="rpt-wrong-h">주요 오답</div>${wrong}${nums}</div>
    </div>`;
  }

  function trend(kind, history, d) {
    const rows = [...(history || []).slice(-5), { ...d, now: true }];
    const bar = (t, b2) => (t && R.isSkip(t) ? `<div class="rpt-bar-skip">${R.skipLabel(t)}</div>` : t ? `<div class="rpt-bar ${b2 ? "b2" : ""}" style="height:${Math.max(3, R.pct(t))}%"><span>${R.pct(t)}</span></div>` : "");
    const groups = rows.map((h) => `<div class="rpt-bar-g ${h.now ? "now" : ""}">${kind === "lesson" ? bar(h.pre) + bar(h.post, true) : bar(h.clinic)}</div>`).join("");
    const labels = rows.map((h) => `<div class="${h.now ? "now" : ""}">${h.now ? "이번" : short(h.date)}</div>`).join("");
    const lg = kind === "lesson" ? '<span><i></i>수업 TEST</span><span><i class="b2"></i>마무리 TEST</span>' : '<span><i></i>클리닉 TEST</span>';
    return `<div class="rpt-panel"><div class="rpt-panel-h">최근 성취도 추이<div class="lg">${lg}</div></div>
      <div class="rpt-bars">${groups}</div><div class="rpt-bar-labels">${labels}</div></div>`;
  }

  function checks(kind, d, repeated) {
    const hw = kind === "lesson"
      ? `<div class="rpt-check-item">숙제<span class="rpt-chip ${d.homework || "none"}">${HW[d.homework] || "-"}</span></div>` : "";
    const rep = repeated && repeated.length
      ? repeated.slice(0, 3).map((r) => `<div class="rpt-repeat">${esc(r.type)}<em>최근 ${r.count}회 반복</em></div>`).join("")
      : '<div class="rpt-good">최근 반복되는 오답 유형이 없어요.</div>';
    return `<div class="rpt-panel"><div class="rpt-panel-h">학습 체크</div>${hw}<div class="rpt-repeat-h">반복되는 오답 유형</div>${rep}</div>`;
  }

  function feedback(d) {
    const lines = String(d.feedback || "").split("\n").map((s) => s.trim()).filter(Boolean);
    let body = lines.map((l) => /^\[.+\]$/.test(l)
      ? `<span class="f-sec ${/마무리/.test(l) ? "alt" : ""}">${esc(l.replace(/^\[|\]$/g, ""))}</span>`
      : `<span class="f-item">${esc(l)}</span>`).join("");
    if (!body) body = '<span class="rpt-placeholder">피드백을 입력해 주세요.</span>';
    const note = d.note && d.note.trim() ? `<div class="rpt-note"><p>${esc(d.note.trim())}</p><div class="sign">— 사승훈T</div></div>` : "";
    return `<div class="rpt-fb"><div class="rpt-fb-quote">“</div><div class="rpt-fb-body">${body}</div>${note}</div>`;
  }

  /* ---------- 복습 QUIZ 성적표 ----------
     d: { student, school, cls, from, to, quizzes:[{date, title, kind, pct|null, count}], cats:[{name, pct, n}],
          wrongs:[{src, q, ans, times}], attempts, note } */
  R.renderQuiz = function (d, ex = {}) {
    const qz = d.quizzes || [];
    const doneList = qz.filter((x) => x.pct != null);
    const rate = { correct: doneList.length, total: qz.length };
    const avgPct = doneList.length ? Math.round(doneList.reduce((a, b) => a + b.pct, 0) / doneList.length) : 0;
    const miss = qz.filter((x) => x.pct == null);
    const top = `<div class="rq-top">
      <div class="rq-ring-card">${ring(rate)}<div><div class="l">QUIZ 응시율</div><div class="v">${rate.correct}<span> / ${rate.total} 개</span></div></div></div>
      <div class="rq-ring-card alt">${ring({ correct: avgPct, total: 100 })}<div><div class="l">평균 정답률</div><div class="v">${avgPct}<span> %</span></div><div class="muted" style="font-size:12px;color:var(--sub);font-weight:700;margin-top:4px">다시 푼 횟수 포함 ${d.attempts || 0}회 풀이</div></div></div>
      <div class="rq-miss"><b>아직 풀지 않은 QUIZ</b>${miss.length ? miss.map((x) => `· ${short(x.date)} ${esc(x.title)}`).join("<br>") : '<span style="color:#26683a;font-weight:800">모든 QUIZ를 풀었어요. 훌륭해요!</span>'}</div></div>`;
    const rows = qz.length ? qz.map((x) => `<div class="rq-row"><div class="d">${short(x.date)}</div><div class="k">${esc(x.kind || "")}</div><div class="t">${esc(x.title)}</div>
        ${x.pct == null ? '<div></div><div class="rq-none">미응시</div>' : `<div class="rq-bar"><span style="width:${Math.max(2, x.pct)}%"></span></div><div class="rq-pct">${x.pct}%</div>`}</div>`).join("")
      : '<div class="rpt-none" style="padding:12px 0">이 기간에 올라온 QUIZ가 없습니다.</div>';
    const tr = doneList.slice(-8);
    const trend = `<div class="rpt-panel"><div class="rpt-panel-h">QUIZ 정답률 추이<div class="lg"><span><i></i>가장 높은 점수</span></div></div>
      ${tr.length ? `<div class="rpt-bars">${tr.map((x, k) => `<div class="rpt-bar-g ${k === tr.length - 1 ? "now" : ""}"><div class="rpt-bar" style="height:${Math.max(3, x.pct)}%"><span>${x.pct}</span></div></div>`).join("")}</div>
      <div class="rpt-bar-labels">${tr.map((x, k) => `<div class="${k === tr.length - 1 ? "now" : ""}">${short(x.date)}</div>`).join("")}</div>` : '<div class="rpt-none" style="padding:18px 0">아직 푼 QUIZ가 없습니다.</div>'}</div>`;
    const cats = (d.cats || []).filter((c) => c.n);
    const catBox = `<div class="rpt-panel"><div class="rpt-panel-h">국어 개념 CHECK 분야별 정답률</div>
      ${cats.length ? cats.map((c) => `<div class="rq-cat"><span>${esc(c.name)}</span><div class="rq-bar"><span style="width:${Math.max(2, c.pct)}%"></span></div><b>${c.pct}%</b></div>`).join("")
        : '<div class="rpt-none" style="padding:14px 0">이 기간의 개념 CHECK QUIZ 기록이 없습니다.</div>'}</div>`;
    const ws = (d.wrongs || []).slice(0, 6);
    const wrongBox = `<div class="rq-list">${ws.length ? ws.map((w, k) => `<div class="rq-w"><b>${String(k + 1).padStart(2, "0")}</b>
        <div><div class="src">${esc(w.src)}</div>${esc(w.q)}<div class="ans">→ 정답: ${esc(w.ans)}</div></div><em>${w.times}회 틀림</em></div>`).join("")
      : '<div class="rpt-good" style="margin:10px 0">자주 틀리는 문제가 없어요. 이대로 쭉!</div>'}</div>`;
    const note = d.note && d.note.trim() ? `<div class="rpt-note" style="margin-top:0"><p>${esc(d.note.trim())}</p><div class="sign">— 사승훈T</div></div>`
      : '<div class="rpt-fb"><span class="rpt-placeholder">코멘트를 입력해 주세요.</span></div>';
    const sec = (no, title, inner, hint) => `<div class="rpt-sec"><div class="rpt-sec-h"><span class="no serif">${no}</span><h3 class="serif">${title}</h3>${hint ? `<span class="hint">${hint}</span>` : ""}</div>${inner}</div>`;
    return `<div class="rpt quiz">
      <div class="rpt-hero"><div class="rpt-hero-in">
        <div><div class="rpt-eyebrow">STUDENT REPORT · REVIEW QUIZ</div>
          <h2 class="rpt-title serif">복습 QUIZ 성적표</h2><div class="rpt-rule"></div>
          <div class="rpt-brand">열매국어 사승훈T 국어</div></div>
        <div class="rpt-logo"><img src="${esc(ex.logo || "assets/logo.png")}" alt=""></div>
      </div></div>
      <div class="rpt-info">
        <div><small>학생</small><strong class="rpt-name">${esc(d.student || "-")}</strong></div>
        <div><small>학교</small><strong>${esc(d.school || "-")}</strong></div>
        <div><small>반</small><strong>${esc(d.cls || "-")}</strong></div>
        <div><small>기간</small><strong>${short(d.from)} ~ ${short(d.to)}</strong></div>
      </div>
      <div class="rpt-body">
        ${sec("01", "QUIZ 응시 현황", top)}
        ${sec("02", "QUIZ별 결과", `<div class="rq-list">${rows}</div>`, "여러 번 풀었다면 가장 높은 점수")}
        ${sec("03", "학습 리포트", `<div class="rpt-insight">${trend}${catBox}</div>`)}
        ${sec("04", "자주 틀린 문제", wrongBox, "다시 한 번 꼭 확인해요")}
        ${sec("05", "사승훈T 코멘트", note)}
      </div>
      <div class="rpt-foot"><div class="f1">서울 강동 &amp; 송파 중/고등 국어 전문 · 열매국어 사승훈T 국어</div><div class="f2 serif">빈틈없이! 꼼꼼하게! 확실하게!</div></div>
    </div>`;
  };

  R.render = function (kind, d, ex = {}) {
    if (kind === "quiz") return R.renderQuiz(d, ex);
    const isL = kind === "lesson";
    // 지난번 대비: 마지막으로 '실시한' TEST와 비교
    const prevOf = (k) => [...(ex.history || [])].reverse().map((h) => h[k]).find((t) => t && !R.isSkip(t));
    const tests = isL
      ? `<div class="rpt-tests">${testCard("수업 TEST", d.pre, ex.avg?.pre, prevOf("pre"))}${testCard("마무리 TEST", d.post, ex.avg?.post, prevOf("post"), true)}</div>`
      : `<div class="rpt-tests">${testCard("클리닉 TEST", d.clinic, ex.avg?.clinic, prevOf("clinic"))}
         <div class="rpt-prev"><div class="rpt-test-name">지난 클리닉 TEST 주요 오답</div><div class="rpt-prev-text">${d.prevWrong ? esc(d.prevWrong) : '<span class="rpt-placeholder">지난 클리닉 기록이 없습니다.</span>'}</div></div></div>`;
    const sec = (no, title, inner, hint) => `<div class="rpt-sec"><div class="rpt-sec-h"><span class="no serif">${no}</span><h3 class="serif">${title}</h3>${hint ? `<span class="hint">${hint}</span>` : ""}</div>${inner}</div>`;
    return `<div class="rpt ${kind}">
      <div class="rpt-hero"><div class="rpt-hero-in">
        <div><div class="rpt-eyebrow">STUDENT REPORT · ${isL ? "REGULAR CLASS" : "1:1 CLINIC"}</div>
          <h2 class="rpt-title serif">${R.TITLES[kind]}</h2><div class="rpt-rule"></div>
          <div class="rpt-brand">열매국어 사승훈T 국어</div></div>
        <div class="rpt-logo"><img src="${esc(ex.logo || "assets/logo.png")}" alt=""></div>
      </div></div>
      <div class="rpt-info">
        <div><small>학생</small><strong class="rpt-name">${esc(d.student || "-")}</strong></div>
        <div><small>학교</small><strong>${esc(d.school || "-")}</strong></div>
        <div><small>학년</small><strong>${esc(d.grade || "-")}</strong></div>
        <div><small>수업일</small><strong>${R.fmtDateLong(d.date)}</strong></div>
      </div>
      <div class="rpt-body">
        ${sec("01", isL ? "당일 수업 내용" : "클리닉 TEST 시험 범위", `<div class="rpt-lesson-text">${esc((d.lesson || "").trim()) || '<span class="rpt-placeholder">-</span>'}</div>`)}
        ${sec("02", "TEST 결과", tests)}
        ${sec("03", "학습 리포트", `<div class="rpt-insight">${trend(kind, ex.history, d)}${checks(kind, d, ex.repeated)}</div>`)}
        ${sec("04", "사승훈T 피드백", feedback(d))}
      </div>
      <div class="rpt-foot"><div class="f1">서울 강동 &amp; 송파 중/고등 국어 전문 · 열매국어 사승훈T 국어</div><div class="f2 serif">빈틈없이! 꼼꼼하게! 확실하게!</div></div>
    </div>`;
  };

  // 최근 기록에서 반복되는 오답 유형 (이번 포함 2회 이상)
  R.repeated = function (kind, history, d) {
    const recent = [...(history || []).slice(-3), d];
    const count = {};
    recent.forEach((h) => {
      const set = new Set([...(h.pre?.types || []), ...(h.post?.types || []), ...(h.clinic?.types || [])]);
      set.forEach((t) => (count[t] = (count[t] || 0) + 1));
    });
    const nowTypes = new Set([...(d.pre?.types || []), ...(d.post?.types || []), ...(d.clinic?.types || [])]);
    return Object.entries(count).filter(([t, c]) => c >= 2 && nowTypes.has(t))
      .sort((a, b) => b[1] - a[1]).map(([type, count]) => ({ type, count }));
  };

  // 화면 밖에서 원본 크기로 그린 뒤 PNG 파일(Blob)로 만듦
  R.capture = async function (kind, d, ex) {
    if (typeof html2canvas === "undefined") throw new Error("이미지 저장 기능을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.");
    const host = document.createElement("div");
    host.style.cssText = "position:absolute;left:-12000px;top:0;width:980px;";
    host.innerHTML = R.render(kind, d, ex);
    document.body.appendChild(host);
    try {
      const imgs = [...host.querySelectorAll("img")];
      await Promise.all(imgs.map((im) => (im.complete ? 1 : new Promise((r) => { im.onload = im.onerror = r; }))));
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const canvas = await html2canvas(host.firstElementChild, { scale: 2, useCORS: true, backgroundColor: "#fffefb", logging: false });
      return await new Promise((r) => canvas.toBlob(r, "image/png"));
    } finally {
      host.remove();
    }
  };
})();
