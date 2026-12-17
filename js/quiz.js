// 복습 QUIZ: 붙여넣은 문제 읽기 + 문제 풀기 화면
(function () {
  const Q = {};
  window.SSHQ = Q;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩";

  /* ---------- 붙여넣은 문제 읽기 ----------
     1. 문제 내용
     ① 보기 ② 보기 ③ 보기 ④ 보기 ⑤ 보기
     정답: ③
     해설: 설명
     (보기가 없으면 단답형, 정답이 O/X면 OX 문제) */
  Q.parse = function (text) {
    const lines = String(text || "").replace(/\r/g, "").split("\n");
    const out = [];
    let cur = null, field = "q";
    const push = () => { if (cur) out.push(finish(cur)); };
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      const qm = line.match(/^(\d{1,3})\s*[.)．]\s*(.*)$/);
      const am = line.match(/^(?:\[?\s*(?:정답|답)\s*\]?)\s*[:：)]?\s*(.+)$/);
      const em = line.match(/^(?:\[?\s*(?:해설|풀이)\s*\]?)\s*[:：)]?\s*(.*)$/);
      if (qm && (!cur || field !== "q" || cur.choices.length || !cur.q)) {
        push(); cur = { no: Number(qm[1]), q: qm[2], choices: [], answer: "", exp: "" }; field = "q"; continue;
      }
      if (!cur) continue;
      if (am && field !== "exp") { cur.answer = am[1].trim(); field = "ans"; continue; }
      if (em) { cur.exp = em[1].trim(); field = "exp"; continue; }
      if (new RegExp(`[${CIRCLED}]`).test(line[0]) && field !== "exp") {
        line.split(new RegExp(`(?=[${CIRCLED}])`)).map((s) => s.trim()).filter(Boolean)
          .forEach((c) => cur.choices.push(c.slice(1).trim()));
        field = "choice"; continue;
      }
      if (field === "exp") cur.exp += "\n" + line;
      else if (field === "choice" && cur.choices.length) cur.choices[cur.choices.length - 1] += " " + line;
      else cur.q += (cur.q ? "\n" : "") + line;
    }
    push();
    return out;
  };

  function finish(c) {
    let type = "short", answer = c.answer.trim();
    if (c.choices.length >= 2) {
      type = "mc";
      const ci = CIRCLED.indexOf(answer[0]);
      answer = ci >= 0 ? String(ci + 1) : (answer.match(/\d+/) || [""])[0];
    } else if (/^(o|x|○|×|ㅇ|맞음|틀림)$/i.test(answer)) {
      type = "ox";
      answer = /^(o|○|ㅇ|맞음)$/i.test(answer) ? "O" : "X";
    }
    return { no: c.no, type, q: c.q.trim(), choices: c.choices, answer, exp: c.exp.trim() };
  }

  Q.problems = function (qs) {
    const p = [];
    qs.forEach((q, i) => {
      if (!q.q) p.push(`${i + 1}번: 문제 내용이 없습니다.`);
      if (!q.answer) p.push(`${i + 1}번: 정답이 없습니다.`);
      if (q.type === "mc" && (Number(q.answer) < 1 || Number(q.answer) > q.choices.length)) p.push(`${i + 1}번: 정답 번호가 보기 범위를 벗어납니다.`);
    });
    return p;
  };

  Q.typeLabel = { mc: "객관식", short: "단답형", ox: "OX" };

  const norm = (s) => String(s).toLowerCase().replace(/[\s.,·'"‘’“”()<>〈〉《》\[\]-]/g, "");
  Q.check = function (q, given) {
    if (q.type === "short") return q.answer.split(/[\/|]/).map(norm).filter(Boolean).includes(norm(given));
    return String(given) === String(q.answer);
  };
  Q.answerText = (q) => (q.type === "mc" ? `${CIRCLED[Number(q.answer) - 1] || q.answer} ${q.choices[Number(q.answer) - 1] || ""}` : q.answer.split(/[\/|]/)[0]);

  /* ---------- 문제 풀기 화면 ----------
     opts: { title, questions, onlyNos: [번호] | null, mode: 'wrong'|'all', onFinish(score,total) → Promise<html|null> } */
  Q.run = function (opts) {
    const pool = opts.questions.map((q, i) => ({ ...q, idx: i + 1 }))
      .filter((q) => !opts.onlyNos || opts.onlyNos.includes(q.idx));
    // 전체 풀기는 순서를 섞어 답 순서 외우기 방지
    const list = opts.mode === "all" ? pool.sort(() => Math.random() - 0.5) : pool;
    let i = 0, score = 0, answered = false;
    const wrongs = [];

    const ov = document.createElement("div");
    ov.className = "quiz-ov";
    ov.innerHTML = `<div class="quiz-box"><div class="quiz-top"><b>${esc(opts.title)}</b>
      <span class="quiz-mode">${opts.mode === "wrong" ? "내가 틀린 문제" : "전체 문제"}</span>
      <button class="quiz-x" aria-label="닫기">✕</button></div>
      <div class="quiz-prog"><span></span></div><div class="quiz-body"></div></div>`;
    document.body.appendChild(ov);
    document.body.style.overflow = "hidden";
    const body = ov.querySelector(".quiz-body"), bar = ov.querySelector(".quiz-prog span");
    const close = () => { ov.remove(); document.body.style.overflow = ""; };
    ov.querySelector(".quiz-x").onclick = () => { if (i >= list.length || confirm("그만 풀까요? (포도알은 끝까지 풀어야 받을 수 있어요)")) close(); };

    function show() {
      answered = false;
      bar.style.width = `${(i / list.length) * 100}%`;
      const q = list[i];
      let input = "";
      if (q.type === "mc") input = `<div class="quiz-choices">${q.choices.map((c, k) => `<button class="quiz-choice" data-v="${k + 1}"><b>${CIRCLED[k]}</b> ${esc(c)}</button>`).join("")}</div>`;
      else if (q.type === "ox") input = `<div class="quiz-ox"><button class="quiz-choice" data-v="O">O</button><button class="quiz-choice" data-v="X">X</button></div>`;
      else input = `<form class="quiz-short"><input placeholder="정답을 입력하세요" autocomplete="off"><button class="btn btn-main">확인</button></form>`;
      body.innerHTML = `<div class="quiz-count">${i + 1} / ${list.length} <span>· 원래 ${q.idx}번 · ${Q.typeLabel[q.type]}</span></div>
        <div class="quiz-q">${esc(q.q)}</div>${input}<div class="quiz-result"></div>`;
      body.querySelectorAll(".quiz-choice").forEach((b) => (b.onclick = () => answer(b.dataset.v, b)));
      const f = body.querySelector(".quiz-short");
      if (f) { f.onsubmit = (e) => { e.preventDefault(); answer(f.querySelector("input").value.trim(), null); }; setTimeout(() => f.querySelector("input").focus(), 50); }
    }

    function answer(v, btn) {
      if (answered || v === "") return;
      answered = true;
      const q = list[i], ok = Q.check(q, v);
      if (ok) score++; else wrongs.push(q);
      body.querySelectorAll(".quiz-choice").forEach((b) => {
        b.disabled = true;
        if (b.dataset.v === String(q.answer)) b.classList.add("right");
      });
      if (btn && !ok) btn.classList.add("wrong");
      const inp = body.querySelector(".quiz-short input"); if (inp) inp.disabled = true;
      body.querySelector(".quiz-result").innerHTML = `<div class="quiz-verdict ${ok ? "ok" : "no"}">${ok ? "정답이에요!" : "아쉬워요!"}</div>
        ${ok ? "" : `<div class="quiz-ans">정답: <b>${esc(Q.answerText(q))}</b></div>`}
        ${q.exp ? `<div class="quiz-exp">${esc(q.exp)}</div>` : ""}
        <button class="btn btn-main quiz-next">${i + 1 < list.length ? "다음 문제 →" : "결과 보기"}</button>`;
      body.querySelector(".quiz-next").onclick = () => { i++; i < list.length ? show() : end(); };
    }

    async function end() {
      bar.style.width = "100%";
      body.innerHTML = `<div class="quiz-end"><div class="quiz-score">${score} / ${list.length}</div><div class="muted">결과를 저장하는 중...</div></div>`;
      let extra = "";
      try { extra = (opts.onFinish && (await opts.onFinish(score, list.length))) || ""; } catch (e) { extra = ""; }
      body.innerHTML = `<div class="quiz-end">
        <div class="quiz-score">${score} / ${list.length}</div>
        <div class="quiz-msg">${score === list.length ? "모두 맞혔어요! 완벽해요 👏" : score / list.length >= 0.7 ? "잘했어요! 틀린 문제만 한 번 더 볼까요?" : "괜찮아요, 틀린 문제를 다시 풀어 보면 확실해져요."}</div>
        ${extra}
        ${wrongs.length ? `<div class="quiz-wrong-list"><b>틀린 문제</b>${wrongs.map((q) => `<div>원래 ${q.idx}번 · 정답 ${esc(Q.answerText(q))}</div>`).join("")}</div>` : ""}
        <div class="quiz-end-actions">
          ${wrongs.length ? '<button class="btn btn-sub" data-a="retry">틀린 문제만 다시 풀기</button>' : ""}
          ${opts.mode === "wrong" && opts.onAll ? '<button class="btn btn-main" data-a="all">이제 전체 문제 풀기</button>' : ""}
          <button class="btn btn-ghost" data-a="close">닫기</button>
        </div></div>`;
      body.querySelectorAll("[data-a]").forEach((b) => (b.onclick = () => {
        const a = b.dataset.a; close();
        if (a === "retry") Q.run({ ...opts, onlyNos: wrongs.map((q) => q.idx), mode: "wrong", onFinish: null, onAll: null, title: opts.title });
        if (a === "all") opts.onAll();
      }));
    }

    if (!list.length) { body.innerHTML = '<div class="quiz-end"><div class="quiz-msg">풀 문제가 없습니다.</div></div>'; return; }
    show();
  };
})();
