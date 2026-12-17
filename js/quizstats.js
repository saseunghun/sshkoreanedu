// QUIZ 풀이 기록 계산 (학생 화면 · 선생님 화면 공용)
(function () {
  const S = {};
  window.SSHS = S;
  const asc = (a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0);

  // 문항별 가장 최근 결과 → { 번호: true/false }
  S.latest = function (attempts) {
    const m = {};
    [...attempts].sort(asc).forEach((at) => (at.answers || []).forEach((x) => (m[x.i] = !!x.ok)));
    return m;
  };

  // 개념 세트 완성도: 최근에 맞힌 문항 수 / 전체 문항 수
  S.completion = function (test, attempts) {
    const total = (test.questions || []).length;
    const m = S.latest(attempts);
    const done = Object.entries(m).filter(([i, ok]) => ok && Number(i) <= total).length;
    const wrong = Object.entries(m).filter(([i, ok]) => !ok && Number(i) <= total).map(([i]) => Number(i)).sort((a, b) => a - b);
    const tried = Object.keys(m).filter((i) => Number(i) <= total).length;
    return { total, done, tried, wrong, pct: total ? Math.round((done / total) * 100) : 0 };
  };

  // QUIZ 한 개에 대한 학생 결과: 가장 높은 정답률 · 횟수 · 첫 풀이
  S.result = function (attempts) {
    if (!attempts.length) return null;
    const sorted = [...attempts].sort(asc);
    const pct = (a) => (a.total ? Math.round((a.score / a.total) * 100) : 0);
    const best = sorted.reduce((b, a) => (pct(a) > pct(b) ? a : b), sorted[0]);
    return { count: sorted.length, best: pct(best), first: sorted[0], last: sorted[sorted.length - 1], firstPct: pct(sorted[0]) };
  };

  // 문항별 오답 통계: 학생마다 첫 풀이(문항 결과가 있는 것) 기준
  S.itemStats = function (test, attempts) {
    const byStu = {};
    [...attempts].sort(asc).forEach((a) => { if ((a.answers || []).length && !byStu[a.student_id]) byStu[a.student_id] = a; });
    const qs = test.questions || [];
    const st = qs.map((q, k) => ({ idx: k + 1, q, n: 0, wrong: 0, wrongAns: {} }));
    Object.values(byStu).forEach((a) => (a.answers || []).forEach((x) => {
      const r = st[x.i - 1]; if (!r) return;
      r.n++; if (!x.ok) { r.wrong++; const k = String(x.a || "").trim() || "-"; r.wrongAns[k] = (r.wrongAns[k] || 0) + 1; }
    }));
    st.forEach((r) => (r.rate = r.n ? Math.round((r.wrong / r.n) * 100) : 0));
    return { students: Object.keys(byStu).length, items: st };
  };

  // 정답 표시용 (객관식은 보기 내용까지)
  S.answerText = function (q) {
    const C = "①②③④⑤⑥⑦⑧⑨⑩";
    if (q.type === "mc") return `${C[Number(q.answer) - 1] || q.answer} ${q.choices?.[Number(q.answer) - 1] || ""}`.trim();
    if (q.type === "ox") return q.answer;
    return String(q.answer || "").split(/[\/|]/)[0].trim();
  };
  S.wrongAnsText = function (q, a) {
    const C = "①②③④⑤⑥⑦⑧⑨⑩";
    if (q.type === "mc" && /^\d+$/.test(a)) return `${C[Number(a) - 1] || a} ${q.choices?.[Number(a) - 1] || ""}`.trim();
    if (q.type === "recall") return a === "X" ? "모름(스스로 체크)" : a;
    return a;
  };
  S.shortQ = (q, n = 60) => String(q.front || q.q || "").replace(/\s+/g, " ").replace(/^\[[^\]]+\]\s*/, "").slice(0, n);
})();
