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
      const rm = line.match(/^(?:\[?\s*(?:모범\s*답안|예시\s*답안|떠올리기)\s*\]?)\s*[:：)]?\s*(.+)$/);
      if (rm && cur && field !== "exp") { cur.answer = rm[1].trim(); cur.recall = true; field = "ans"; continue; }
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
    if (c.recall) type = "recall";
    else if (c.choices.length >= 2) {
      type = "mc";
      const ci = CIRCLED.indexOf(answer[0]);
      answer = ci >= 0 ? String(ci + 1) : (answer.match(/\d+/) || [""])[0];
    } else if (/^(o|x|○|×|ㅇ|맞음|틀림)$/i.test(answer)) {
      type = "ox";
      answer = /^(o|○|ㅇ|맞음)$/i.test(answer) ? "O" : "X";
    }
    return { no: c.no, type, q: c.q.trim(), choices: c.choices, answer, exp: c.exp.trim() };
  }

  // 저장된 문제 → 붙여넣기 형식 글 (기본 문제를 고칠 때 사용)
  Q.toText = function (qs) {
    return (qs || []).map((q, i) => {
      const L = [`${i + 1}. ${q.q}`];
      if (q.type === "mc") L.push(q.choices.map((c, k) => `${CIRCLED[k]} ${c}`).join(" "), `정답: ${CIRCLED[Number(q.answer) - 1] || q.answer}`);
      else if (q.type === "recall") L.push(`모범답안: ${q.answer}`);
      else L.push(`정답: ${q.answer}`);
      if (q.exp) L.push(`해설: ${q.exp}`);
      return L.join("\n");
    }).join("\n\n");
  };
  // 다시 읽은 문제에 기존 암기 카드 앞/뒷면 정보 이어 붙이기
  Q.keepCards = function (fresh, old) {
    const m = {}; (old || []).forEach((q) => (m[q.q] = q));
    return fresh.map((q) => (m[q.q] && (m[q.q].front || m[q.q].back) ? { ...q, front: m[q.q].front, back: m[q.q].back } : q));
  };

  Q.problems = function (qs) {
    const p = [];
    qs.forEach((q, i) => {
      if (!q.q) p.push(`${i + 1}번: 문제 내용이 없습니다.`);
      if (!q.answer) p.push(`${i + 1}번: 정답이 없습니다.`);
      if (q.type === "mc" && (Number(q.answer) < 1 || Number(q.answer) > q.choices.length)) p.push(`${i + 1}번: 정답 번호가 보기 범위를 벗어납니다.`);
    });
    return p;
  };

  Q.typeLabel = { mc: "객관식", short: "단답형", ox: "OX", recall: "떠올리기" };

  const norm = (s) => String(s).toLowerCase().replace(/[\s.,·'"‘’“”()<>〈〉《》\[\]-]/g, "");
  const SKIP = "__skip__";
  Q.SKIP = SKIP;
  const norm2 = (s) => norm(s).replace(/[&:;~!?…→·,/|]/g, "");
  const bigrams = (s) => { const out = []; for (let k = 0; k < s.length - 1; k++) out.push(s.slice(k, k + 2)); return s.length === 1 ? [s] : out; };
  // 유사도(%): 모범 답안의 내용이 학생 답안에 얼마나 들어 있는지(80%) + 학생 답안이 모범 답안과 얼마나 겹치는지(20%)
  Q.similarity = function (model, given) {
    const m = bigrams(norm2(model)), g = bigrams(norm2(given));
    if (!m.length || !g.length) return 0;
    const pool = {}; g.forEach((x) => (pool[x] = (pool[x] || 0) + 1));
    let hit = 0; m.forEach((x) => { if (pool[x]) { pool[x]--; hit++; } });
    return Math.round((0.8 * (hit / m.length) + 0.2 * (hit / g.length)) * 100);
  };
  Q.PASS = 80;
  const isSpacing = (q) => /띄어\s*쓴|띄어쓰기/.test(q.q);
  // 채점 → { ok, sim(유사도, 없으면 null), skip }
  Q.grade = function (q, given) {
    if (given === SKIP) return { ok: false, sim: null, skip: true };
    if (q.type === "recall") {
      if (isSpacing(q)) {
        const sp = (x) => String(x).replace(/\([^)]*\)/g, "").replace(/[.,?!]/g, "").replace(/\s+/g, " ").trim();
        return { ok: sp(given) === sp(q.answer), sim: null };
      }
      // 예시를 나열하는 문제(모범 답안이 '~ 등'으로 끝남): 학생이 쓴 항목이 모범 답안에 있는지로 채점
      if (/등\s*$/.test(q.answer.trim())) {
        const need = Number((q.q.match(/(\d+)\s*가지/) || [])[1]) || 3;
        const items = String(given).split(/[,·\/\s]+/).map(norm2).filter((x) => x.length >= 1);
        const model = norm2(q.answer);
        const hit = items.filter((x) => model.includes(x)).length;
        const sim = Math.round((Math.min(hit, need) / need) * 100);
        return { ok: sim >= Q.PASS && items.length && hit / items.length >= 0.8, sim };
      }
      const sim = Q.similarity(q.answer, given);
      return { ok: sim >= Q.PASS, sim };
    }
    if (q.type === "short") {
      const alts = q.answer.split(/[\/|]/).map((x) => x.trim()).filter(Boolean);
      if (alts.map(norm).includes(norm(given))) return { ok: true, sim: null };
      // 긴 답(5글자 이상)만 유사도로 인정 (짧은 낱말은 정확히 맞혀야 함)
      const sims = alts.filter((x) => norm2(x).length >= 5).map((x) => Q.similarity(x, given));
      const sim = sims.length ? Math.max(...sims) : null;
      return { ok: sim != null && sim >= Q.PASS, sim };
    }
    return { ok: String(given) === String(q.answer), sim: null };
  };
  Q.check = (q, given) => Q.grade(q, given).ok;
  // 힌트: 초성 · 글자 수
  const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  Q.chosung = (t) => [...String(t)].map((c) => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : c; }).join("");
  Q.hints = function (q) {
    if (q.type === "short") {
      const a = q.answer.split(/[\/|]/)[0].trim();
      const n = a.replace(/\s/g, "").length;
      return [`글자 수: ${n}글자 &nbsp;${a.replace(/\S/g, "□")}`, `초성: <b>${esc(Q.chosung(a))}</b>`];
    }
    if (q.type === "recall") {
      const a = q.answer.trim();
      const first = a.split(/[\s,·&/]+/).filter(Boolean).slice(0, 3).join(" ");
      return [`첫 부분 초성: <b>${esc(Q.chosung(first))}</b> …`, `전체 초성: <b>${esc(Q.chosung(a))}</b>`];
    }
    return [];
  };
  Q.answerText = (q) => (q.type === "mc" ? `${CIRCLED[Number(q.answer) - 1] || q.answer} ${q.choices[Number(q.answer) - 1] || ""}` : q.type === "recall" ? q.answer : q.answer.split(/[\/|]/)[0]);
  const MODE = { wrong: "내가 틀린 문제", all: "전체 문제", random: "랜덤 문제", note: "오답 노트", variant: "변형 문제" };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- 문제 풀기 화면 ----------
     opts: { title, questions, onlyNos: [번호] | null, mode: 'wrong'|'all'|'random'|'note', count(랜덤 문항 수),
             onFinish(score, total, answers[{i, ok, a}]) → Promise<html|null> } */
  Q.run = function (opts) {
    const pool = opts.questions.map((q, i) => ({ ...q, idx: i + 1 }))
      .filter((q) => !opts.onlyNos || opts.onlyNos.includes(q.idx));
    // 전체 풀기는 순서를 섞어 답 순서 외우기 방지
    let list = ["all", "random", "note"].includes(opts.mode) ? shuffle(pool) : pool;
    if (opts.count) list = list.slice(0, opts.count);
    let i = 0, score = 0, answered = false;
    const wrongs = [], answers = [];

    const ov = document.createElement("div");
    ov.className = "quiz-ov";
    ov.innerHTML = `<div class="quiz-box"><div class="quiz-top"><b>${esc(opts.title)}</b>
      <span class="quiz-mode">${opts.modeLabel || MODE[opts.mode] || "전체 문제"}</span>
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
      else if (q.type === "recall") input = `<form class="quiz-write"><textarea placeholder="${isSpacing(q) ? "띄어쓰기에 맞게 문장을 써 보세요" : "생각나는 내용을 최대한 자세히 써 보세요"}" rows="4"></textarea>
        <div class="muted small">${isSpacing(q) ? "띄어쓰기까지 똑같아야 정답이에요." : `모범 답안과 내용이 ${Q.PASS}% 이상 비슷하면 정답으로 처리돼요.`}</div><button class="btn btn-main">제출</button></form>`;
      else input = `<form class="quiz-short"><input placeholder="정답을 입력하세요" autocomplete="off"><button class="btn btn-main">확인</button></form>`;
      body.innerHTML = `<div class="quiz-count">${i + 1} / ${list.length} <span>· 원래 ${q.idx}번 · ${Q.typeLabel[q.type]}</span></div>
        <div class="quiz-q">${esc(q.q)}</div>${input}<div class="quiz-hintbox"></div><div class="quiz-sub">${Q.hints(q).length ? '<button class="quiz-hint">💡 힌트</button>' : ""}<button class="quiz-skip">🤔 모르겠어요 (넘어가기)</button></div><div class="quiz-result"></div>`;
      let hl = 0;
      const hb = body.querySelector(".quiz-hint");
      if (hb) hb.onclick = () => {
        const H = Q.hints(q);
        body.querySelector(".quiz-hintbox").innerHTML = H.slice(0, hl + 1).map((h) => `<div class="quiz-hinttxt">💡 ${h}</div>`).join("");
        hl++;
        if (hl >= H.length) hb.remove(); else hb.textContent = "💡 힌트 더 보기";
      };
      body.querySelectorAll(".quiz-choice").forEach((b) => (b.onclick = () => answer(b.dataset.v, b)));
      body.querySelector(".quiz-skip").onclick = () => answer(SKIP, null);
      const f = body.querySelector(".quiz-short, .quiz-write");
      if (f) {
        const el = f.querySelector("input, textarea");
        f.onsubmit = (e) => { e.preventDefault(); answer(el.value.trim(), null); };
        if (el.tagName === "INPUT") setTimeout(() => el.focus(), 50);
      }
    }

    function answer(v, btn) {
      if (answered || v === "") return;
      answered = true;
      const q = list[i], g = Q.grade(q, v), ok = g.ok;
      if (ok) score++; else wrongs.push(q);
      answers.push({ i: q.idx, ok, a: (g.skip ? "모르겠어요" : String(v)).slice(0, 200) });
      body.querySelectorAll(".quiz-choice").forEach((b) => {
        b.disabled = true;
        if (b.dataset.v === String(q.answer)) b.classList.add("right");
      });
      if (btn && !ok) btn.classList.add("wrong");
      body.querySelectorAll(".quiz-short input, .quiz-write textarea, .quiz-short button, .quiz-write button").forEach((x) => (x.disabled = true));
      body.querySelector(".quiz-sub").remove();
      let verdict = ok ? "정답이에요!" : g.skip ? "괜찮아요! 오답 노트에 담아 두고 다시 풀어 봐요." : "아쉬워요!";
      if (ok && g.sim != null) verdict = `정답으로 처리했어요! (모범 답안과 유사도 ${g.sim}%)`;
      else if (!ok && g.sim != null) verdict = g.sim >= 50 ? `거의 맞았어요! 유사도 ${g.sim}% (${Q.PASS}% 이상이면 정답)` : `아쉬워요! 유사도 ${g.sim}%`;
      const showAns = !ok || g.sim != null || q.type === "recall";
      body.querySelector(".quiz-result").innerHTML = `<div class="quiz-verdict ${ok ? "ok" : "no"}">${verdict}</div>
        ${showAns ? (q.type === "recall" ? `<div class="quiz-model"><b>모범 답안</b><div>${esc(q.answer)}</div></div>` : `<div class="quiz-ans">정답: <b>${esc(Q.answerText(q))}</b></div>`) : ""}
        ${q.exp ? `<div class="quiz-exp">${esc(q.exp)}</div>` : ""}
        <button class="btn btn-main quiz-next">${i + 1 < list.length ? "다음 문제 →" : "결과 보기"}</button>`;
      body.querySelector(".quiz-next").onclick = () => { i++; i < list.length ? show() : end(); };
    }

    async function end() {
      bar.style.width = "100%";
      body.innerHTML = `<div class="quiz-end"><div class="quiz-score">${score} / ${list.length}</div><div class="muted">결과를 저장하는 중...</div></div>`;
      let extra = "";
      try { extra = (opts.onFinish && (await opts.onFinish(score, list.length, answers))) || ""; } catch (e) { extra = ""; }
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
        if (a === "retry") Q.run({ ...opts, onlyNos: wrongs.map((q) => q.idx), mode: "wrong", count: null, modeLabel: null, onFinish: opts.onRetryFinish || null, onAll: null, title: opts.title });
        if (a === "all") opts.onAll();
      }));
    }

    if (!list.length) { body.innerHTML = '<div class="quiz-end"><div class="quiz-msg">풀 문제가 없습니다.</div></div>'; return; }
    show();
  };

  /* ---------- 암기 카드 ----------
     opts: { title, questions } · 앞면 = 개념/어휘, 뒷면 = 뜻/정답 */
  Q.cardFront = (q) => q.front || q.q;
  Q.cardBack = (q) => q.back || (q.type === "mc" ? q.choices[Number(q.answer) - 1] : q.answer.replace(/\s*\/\s*/g, " / ")) + (q.exp && !q.back ? `\n\n${q.exp}` : "");
  Q.flash = function (opts) {
    let cards = opts.questions.map((q, i) => ({ q, idx: i + 1 }));
    let i = 0, flipped = false, known = new Set(), again = new Set();
    const ov = document.createElement("div");
    ov.className = "quiz-ov";
    ov.innerHTML = `<div class="quiz-box"><div class="quiz-top"><b>${esc(opts.title)}</b><span class="quiz-mode">암기 카드</span><button class="quiz-x" aria-label="닫기">✕</button></div>
      <div class="quiz-prog"><span></span></div><div class="quiz-body"></div></div>`;
    document.body.appendChild(ov);
    document.body.style.overflow = "hidden";
    const body = ov.querySelector(".quiz-body"), bar = ov.querySelector(".quiz-prog span");
    const close = () => { ov.remove(); document.body.style.overflow = ""; };
    ov.querySelector(".quiz-x").onclick = close;
    function show() {
      flipped = false;
      bar.style.width = `${(i / cards.length) * 100}%`;
      const c = cards[i];
      body.innerHTML = `<div class="quiz-count">${i + 1} / ${cards.length} <span>· 알아요 ${known.size} · 다시 ${again.size}</span></div>
        <div class="flash-card" tabindex="0"><div class="flash-in"><div class="flash-face front"><small>개념 · 어휘</small><div>${esc(Q.cardFront(c.q))}</div><em>눌러서 뒤집기</em></div>
        <div class="flash-face back"><small>뜻 · 정답</small><div>${esc(Q.cardBack(c.q))}</div></div></div></div>
        <div class="flash-actions"><button class="btn btn-ghost" data-f="prev" ${i === 0 ? "disabled" : ""}>← 이전</button>
        <button class="btn btn-sub" data-f="again">다시 볼래요</button><button class="btn btn-main" data-f="know">알아요 ✓</button></div>
        <div style="text-align:center;margin-top:10px"><button class="btn btn-ghost btn-sm" data-f="shuffle">카드 섞기</button></div>`;
      const card = body.querySelector(".flash-card");
      card.onclick = () => { flipped = !flipped; card.classList.toggle("flipped", flipped); };
      body.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => act(b.dataset.f)));
    }
    function act(a) {
      const c = cards[i];
      if (a === "prev") { i = Math.max(0, i - 1); return show(); }
      if (a === "shuffle") { cards = shuffle(cards); i = 0; return show(); }
      if (a === "know") { known.add(c.idx); again.delete(c.idx); }
      if (a === "again") { again.add(c.idx); known.delete(c.idx); }
      i++;
      if (i < cards.length) return show();
      bar.style.width = "100%";
      body.innerHTML = `<div class="quiz-end"><div class="quiz-score">${known.size} / ${cards.length}</div>
        <div class="quiz-msg">${again.size ? `다시 볼 카드가 ${again.size}장 있어요.` : "모든 카드를 알고 있어요! 이제 QUIZ로 확인해 볼까요?"}</div>
        <div class="quiz-end-actions">${again.size ? '<button class="btn btn-main" data-e="again">다시 볼 카드만 보기</button>' : ""}
        <button class="btn btn-sub" data-e="restart">처음부터</button><button class="btn btn-ghost" data-e="close">닫기</button></div></div>`;
      body.querySelectorAll("[data-e]").forEach((b) => (b.onclick = () => {
        if (b.dataset.e === "close") return close();
        if (b.dataset.e === "again") cards = cards.filter((c) => again.has(c.idx));
        i = 0; known = new Set(); again = new Set(); show();
      }));
    }
    if (!cards.length) { body.innerHTML = '<div class="quiz-end"><div class="quiz-msg">카드가 없습니다.</div></div>'; return; }
    show();
  };
})();
