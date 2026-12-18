// 선생님 화면 추가 기능: 수업 내용 간단 정리 · QUIZ 현황 · 문항별 통계 · QUIZ 성적표
(function () {
  const esc = SSH.esc;
  const REVIEW_KINDS = ["lesson", "final", "clinic", "quiz"];
  const KL = { lesson: "수업 TEST", final: "마무리 TEST", clinic: "클리닉 TEST", quiz: "자유 QUIZ" };
  const shortDate = (d) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : "");
  const pctClass = (p) => (p >= 80 ? "ok" : p >= 60 ? "mid" : "low");

  /* =================== 수업 내용 간단 정리 =================== */
  let SM_ITEMS = [], SM_REMOVED = [], SM_LIST = [], SM_TESTS = [];

  async function smLoad() {
    if (!$("smClass").options.length) {
      $("smClass").innerHTML = CLASSES.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
      $("smDate").value = SSH.today();
    }
    const [{ data: list }, { data: tests }] = await Promise.all([
      SSH.sb.from("lesson_summaries").select("*").order("lesson_date", { ascending: false }).limit(200),
      SSH.sb.from("tests").select("id, title, kind, class_id, test_date").order("test_date", { ascending: false }).limit(300),
    ]);
    SM_LIST = list || [];
    SM_TESTS = (tests || []).filter((t) => t.kind !== "concept");
    smTestOptions();
    const tname = (id) => SM_TESTS.find((t) => t.id === id)?.title || "";
    $("smTable").innerHTML = "<tr><th>수업일</th><th>반</th><th>제목</th><th>카드</th><th>복습 QUIZ</th><th></th></tr>" +
      (SM_LIST.length ? SM_LIST.map((r) => `<tr><td>${SSH.fmtDate(r.lesson_date)}</td><td>${esc(className(r.class_id))}</td><td><b>${esc(r.title)}</b>${r.is_public ? ' <span class="badge badge-blue">홍보 공개</span>' : ""}</td>
        <td>${(r.images || []).length}장</td><td class="small">${esc(tname(r.test_id)) || '<span class="muted">-</span>'}</td>
        <td><div class="row-actions"><button class="btn btn-sub btn-sm" data-smedit="${r.id}">수정</button><button class="btn btn-danger btn-sm" data-smdel="${r.id}">삭제</button></div></td></tr>`).join("")
        : '<tr><td colspan="6" class="muted">아직 올린 수업 정리가 없습니다.</td></tr>');
  }

  function smTestOptions(keep) {
    const cls = $("smClass").value, date = $("smDate").value;
    const list = SM_TESTS.filter((t) => t.class_id === cls);
    const prev = keep !== undefined ? keep : $("smTest").value;
    $("smTest").innerHTML = '<option value="">연결 안 함</option>' + list.map((t) => `<option value="${t.id}">${shortDate(t.test_date)} · ${esc(t.title)}</option>`).join("");
    const same = list.find((t) => t.test_date === date);
    $("smTest").value = prev && list.some((t) => t.id === prev) ? prev : same ? same.id : "";
  }

  function smThumbs() {
    $("smThumbs").innerHTML = SM_ITEMS.map((it, k) => `<div class="cn-t"><img src="${esc(it.url)}" alt=""><button type="button" data-smrm="${k}" title="빼기">✕</button></div>`).join("");
    $("smInfo").textContent = SM_ITEMS.length ? `카드 ${SM_ITEMS.length}장 · 저장을 눌러야 학생에게 올라가요` : "";
  }
  function smReset() {
    $("smId").value = ""; $("smTitle").value = ""; $("smBody").value = ""; $("smPublic").checked = false; SM_ITEMS = []; SM_REMOVED = [];
    $("smSave").textContent = "저장"; smThumbs(); smTestOptions("");
  }

  async function smEdit(r) {
    $("smId").value = r.id; $("smClass").value = r.class_id; $("smDate").value = r.lesson_date; $("smTitle").value = r.title; $("smBody").value = r.body || ""; $("smPublic").checked = !!r.is_public;
    smTestOptions(r.test_id || "");
    const urls = await SSH.signedUrls(r.images || [], "materials");
    SM_ITEMS = (r.images || []).map((p) => ({ path: p, url: urls[p] || "" })); SM_REMOVED = [];
    smThumbs(); $("smSave").textContent = "수정 내용 저장";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bind() {
    $("smClass").addEventListener("change", () => smTestOptions(""));
    $("smDate").addEventListener("change", () => smTestOptions(""));
    $("smReset").addEventListener("click", smReset);
    $("smMake").addEventListener("click", async () => {
      const title = $("smTitle").value.trim(), body = $("smBody").value.trim();
      if (!title || !body) { SSH.toast("제목과 정리 내용을 먼저 써 주세요.", true); return; }
      if (SM_ITEMS.length && !confirm("지금 있는 카드를 새로 만든 카드로 바꿀까요?")) return;
      $("smMake").disabled = true; $("smInfo").textContent = "카드뉴스를 만드는 중...";
      try {
        const blobs = await SSHC.make(title, body, SSHC.meta(className($("smClass").value), $("smDate").value));
        SM_ITEMS.forEach((it) => it.path && SM_REMOVED.push(it.path));
        SM_ITEMS = blobs.map((b) => ({ blob: b, url: URL.createObjectURL(b) }));
        smThumbs();
      } catch (e) { SSH.toast(e.message || "카드를 만들지 못했습니다.", true); $("smInfo").textContent = ""; }
      $("smMake").disabled = false;
    });
    $("smFiles").addEventListener("change", (e) => {
      [...e.target.files].forEach((f) => SM_ITEMS.push({ blob: f, url: URL.createObjectURL(f), ext: (f.name.split(".").pop() || "png").toLowerCase() }));
      e.target.value = ""; smThumbs();
    });
    $("smThumbs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-smrm]"); if (!b) return;
      const [it] = SM_ITEMS.splice(Number(b.dataset.smrm), 1);
      if (it.path) SM_REMOVED.push(it.path);
      smThumbs();
    });
    $("smForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const cls = $("smClass").value, date = $("smDate").value, title = $("smTitle").value.trim();
      if (!cls || !date || !title) { SSH.toast("반, 수업일, 제목을 입력해 주세요.", true); return; }
      $("smSave").disabled = true;
      try {
        const paths = [];
        for (let k = 0; k < SM_ITEMS.length; k++) {
          const it = SM_ITEMS[k];
          if (it.path) { paths.push(it.path); continue; }
          const ext = it.ext && /^(png|jpe?g|webp|gif)$/.test(it.ext) ? it.ext : "png";
          const path = `${cls}/summary/${date}_${Date.now()}_${k + 1}.${ext}`;
          const { error } = await SSH.sb.storage.from("materials").upload(path, it.blob, { contentType: it.blob.type || "image/png", upsert: true });
          if (error) throw new Error("이미지를 올리지 못했습니다: " + error.message);
          it.path = path; paths.push(path);
        }
        const row = { class_id: cls, lesson_date: date, title, body: $("smBody").value, images: paths, is_public: $("smPublic").checked, test_id: $("smTest").value || null, updated_at: new Date().toISOString() };
        const id = $("smId").value;
        const res = id ? await SSH.sb.from("lesson_summaries").update(row).eq("id", id).select().single()
          : await SSH.sb.from("lesson_summaries").insert(row).select().single();
        if (res.error) throw new Error("저장하지 못했습니다: " + res.error.message);
        if (SM_REMOVED.length) await SSH.sb.storage.from("materials").remove(SM_REMOVED);
        SM_REMOVED = [];
        $("smId").value = res.data.id; $("smSave").textContent = "수정 내용 저장";
        SSH.toast(`'${title}' 정리를 올렸습니다.${paths.length ? ` (카드 ${paths.length}장)` : ""}`);
        smLoad();
      } catch (err) { SSH.toast(err.message, true); }
      $("smSave").disabled = false;
    });
    $("smTable").addEventListener("click", async (e) => {
      const ed = e.target.closest("[data-smedit]"), del = e.target.closest("[data-smdel]");
      if (ed) smEdit(SM_LIST.find((r) => r.id === ed.dataset.smedit));
      if (del && confirm("이 수업 정리를 삭제할까요? 카드 이미지도 함께 지워집니다.")) {
        const r = SM_LIST.find((x) => x.id === del.dataset.smdel);
        if ((r.images || []).length) await SSH.sb.storage.from("materials").remove(r.images);
        await SSH.sb.from("lesson_summaries").delete().eq("id", r.id);
        if ($("smId").value === r.id) smReset();
        smLoad();
      }
    });

    /* QUIZ 현황 */
    $("qsLoad").addEventListener("click", qsLoad);
    $("qsTable").addEventListener("click", (e) => {
      const h = e.target.closest("[data-qsh]"); if (h) qsItems(h.dataset.qsh);
      const c = e.target.closest("[data-qscopy]"); if (c) qsCopyMissing(c.dataset.qscopy);
    });
    $("qsItemCard").addEventListener("click", (e) => { const c = e.target.closest("[data-qscopy]"); if (c) qsCopyMissing(c.dataset.qscopy); });
    $("qsStuTable").addEventListener("click", (e) => {
      const p = e.target.closest("[data-qsprev]"); if (p) qsPreview(p.dataset.qsprev);
    });
    $("qsNote").addEventListener("input", () => { if (QS.cur) { QS.notes[QS.cur] = $("qsNote").value; qsRenderPreview(); } });
    $("qsAutoNote").addEventListener("click", () => { if (!QS.cur) return; QS.notes[QS.cur] = autoNote(qsData(QS.cur)); $("qsNote").value = QS.notes[QS.cur]; qsRenderPreview(); });
    $("qsUpload").addEventListener("click", async () => { if (!QS.cur) return; $("qsUpload").disabled = true; await qsUpload(QS.cur); $("qsUpload").disabled = false; qsStuTable(); });
    $("qsAll").addEventListener("click", async () => {
      if (!QS.students.length) { SSH.toast("먼저 '불러오기'를 눌러 주세요.", true); return; }
      if (!confirm(`${QS.students.length}명의 QUIZ 성적표를 올릴까요? (코멘트를 쓰지 않은 학생은 자동 코멘트가 들어가요)`)) return;
      $("qsAll").disabled = true;
      let ok = 0;
      for (const s of QS.students) { $("qsAll").textContent = `올리는 중... (${ok}/${QS.students.length})`; if (await qsUpload(s.id, true)) ok++; }
      $("qsAll").disabled = false; $("qsAll").textContent = "전체 학생 성적표 한 번에 올리기";
      SSH.toast(`${ok}명의 성적표를 올렸습니다.`); qsStuTable();
    });
  }

  /* =================== QUIZ 현황 · 성적표 =================== */
  const QS = { tests: [], concept: [], att: [], students: [], notes: {}, uploaded: {}, cur: null };

  async function qsInit() {
    if (!$("qsClass").options.length) {
      $("qsClass").innerHTML = CLASSES.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
      $("qsTo").value = SSH.today(); $("qsFrom").value = SSH.addDays(SSH.today(), -27);
      qsLoad();
    }
  }

  async function qsLoad() {
    const cls = $("qsClass").value, from = $("qsFrom").value, to = $("qsTo").value;
    if (!cls || !from || !to) return;
    QS.students = STUDENTS.filter((s) => s.class_id === cls && s.active);
    const sids = QS.students.map((s) => s.id);
    const [{ data: tests }, { data: att }] = await Promise.all([
      SSH.sb.from("tests").select("*").order("test_date", { ascending: true }).limit(500),
      sids.length ? SSH.sb.from("quiz_attempts").select("*").in("student_id", sids).order("created_at", { ascending: true }).limit(10000) : { data: [] },
    ]);
    QS.tests = (tests || []).filter((t) => REVIEW_KINDS.includes(t.kind) && t.class_id === cls && t.test_date >= from && t.test_date <= to);
    QS.concept = (tests || []).filter((t) => t.kind === "concept").sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    QS.att = att || [];
    QS.cur = null; $("qsPreviewBox").hidden = true; $("qsItemCard").hidden = true;
    qsTable(); qsConcept(); qsStuTable();
  }

  const attOf = (sid, tid) => QS.att.filter((a) => a.student_id === sid && a.test_id === tid);
  const missingOf = (tid) => QS.students.filter((s) => !attOf(s.id, tid).length);

  function qsTable() {
    const T = QS.tests;
    if (!QS.students.length) { $("qsTable").innerHTML = '<tr><td class="muted">이 반에 학생이 없습니다.</td></tr>'; return; }
    if (!T.length) { $("qsTable").innerHTML = '<tr><td class="muted">이 기간에 이 반의 복습 QUIZ가 없습니다. 기간을 넓혀 보세요.</td></tr>'; return; }
    const head = `<tr><th>학생</th>${T.map((t) => `<th><div class="qs-head" data-qsh="${t.id}" title="문항별 통계 보기">${shortDate(t.test_date)}<br>${esc(t.title)}</div></th>`).join("")}<th>응시율</th></tr>`;
    const rows = QS.students.map((s) => {
      let done = 0;
      const cells = T.map((t) => {
        const r = SSHS.result(attOf(s.id, t.id));
        if (!r) return '<td><span class="qs-cell none">미응시</span></td>';
        done++;
        return `<td><span class="qs-cell ${pctClass(r.best)}">✓ ${r.best}%</span><span class="muted small"> (${r.count})</span></td>`;
      }).join("");
      const rate = Math.round((done / T.length) * 100);
      return `<tr><td><b>${esc(s.name)}</b></td>${cells}<td><b class="qs-cell ${pctClass(rate)}">${rate}%</b></td></tr>`;
    }).join("");
    const foot = `<tr><td class="muted small">미응시</td>${T.map((t) => { const m = missingOf(t.id).length;
      return `<td>${m ? `<button class="btn btn-ghost btn-sm" data-qscopy="${t.id}">${m}명 · 문구 복사</button>` : '<span class="todo-done small">모두 완료</span>'}</td>`; }).join("")}<td></td></tr>`;
    $("qsTable").innerHTML = head + rows + foot;
  }

  function missingText(t) {
    const miss = missingOf(t.id).map((s) => s.name);
    return `[사승훈T 국어] ${shortDate(t.test_date)} '${t.title}' 복습 QUIZ를 아직 풀지 않은 학생이 있어요.\n` +
      `${miss.join(", ")}\n` +
      `sshkoreanedu.vercel.app 에 로그인해서 '복습 QUIZ'를 꼭 풀어 주세요! (틀린 문제부터 → 전체 문제 순서로)`;
  }
  async function qsCopyMissing(tid) {
    const t = QS.tests.find((x) => x.id === tid); if (!t) return;
    const ok = await SSH.copyText(missingText(t));
    SSH.toast(ok ? "안내 문구를 복사했습니다. 카카오톡에 붙여넣으세요." : "복사하지 못했습니다. 아래 문구를 길게 눌러 복사해 주세요.", !ok);
    if (!ok) qsItems(tid);
  }

  function qsItems(tid) {
    const t = QS.tests.find((x) => x.id === tid); if (!t) return;
    const st = SSHS.itemStats(t, QS.att.filter((a) => a.test_id === tid && a.mode !== "variant"));
    const miss = missingOf(tid);
    const items = st.items.filter((r) => r.n).sort((a, b) => b.rate - a.rate || a.idx - b.idx);
    $("qsItemCard").hidden = false;
    $("qsItemCard").innerHTML = `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><b>${esc(t.title)} · 문항별 오답 통계</b>
      <span class="muted small">학생마다 처음 푼 결과 기준 · ${st.students}명</span></div>
      ${items.length ? items.map((r) => {
        const top = Object.entries(r.wrongAns).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([a, n]) => `${esc(SSHS.wrongAnsText(r.q, a))} (${n})`).join(", ");
        return `<div class="qs-stat"><b>${r.idx}번</b><div><div class="small" style="margin-bottom:5px">${esc(SSHS.shortQ(r.q, 80))} <span class="muted">· 정답 ${esc(SSHS.answerText(r.q).slice(0, 30))}</span></div>
          <div class="bar"><span style="width:${r.rate}%"></span></div>${top ? `<div class="muted small" style="margin-top:4px">많이 고른 오답: ${top}</div>` : ""}</div>
          <div style="text-align:right"><b style="color:${r.rate >= 50 ? "var(--red)" : "inherit"}">${r.rate}%</b><div class="muted small">${r.wrong}/${r.n}명</div></div></div>`;
      }).join("") : '<div class="muted" style="margin-top:10px">아직 문항별 기록이 없습니다. (이번 업데이트 이후에 푼 QUIZ부터 문항별로 기록돼요)</div>'}
      <div style="margin-top:16px"><b>미응시 학생 ${miss.length}명</b>${miss.length ? `<textarea class="qs-copy" readonly style="margin-top:8px">${esc(missingText(t))}</textarea>
        <button class="btn btn-main btn-sm" data-qscopy="${t.id}" style="margin-top:6px">안내 문구 복사</button>` : ' <span class="todo-done small">모두 풀었어요!</span>'}</div>`;
    $("qsItemCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const CATS = () => [...new Set(QS.concept.map((t) => t.category || "기타"))];
  function catCompletion(sid) {
    return CATS().map((cat) => {
      let done = 0, total = 0;
      QS.concept.filter((t) => (t.category || "기타") === cat).forEach((t) => {
        const c = SSHS.completion(t, attOf(sid, t.id)); done += c.done; total += c.total;
      });
      return { name: cat, pct: total ? Math.round((done / total) * 100) : 0, done, total };
    });
  }
  function qsConcept() {
    const cats = CATS();
    if (!cats.length) { $("qsConcept").innerHTML = '<tr><td class="muted">개념 CHECK QUIZ가 없습니다.</td></tr>'; return; }
    $("qsConcept").innerHTML = `<tr><th>학생</th>${cats.map((c) => `<th>${esc(c)}</th>`).join("")}<th>이 기간 풀이</th></tr>` +
      QS.students.map((s) => {
        const cc = catCompletion(s.id);
        const n = QS.att.filter((a) => a.student_id === s.id && QS.concept.some((t) => t.id === a.test_id) && inRange(a.created_at)).length;
        return `<tr><td><b>${esc(s.name)}</b></td>${cc.map((c) => `<td><span class="qs-cell ${c.done ? pctClass(c.pct) : "none"}">${c.pct}%</span></td>`).join("")}<td>${n}회</td></tr>`;
      }).join("");
  }

  // 'YYYY-MM-DD' 기간 안의 기록인지 (한국 시간 기준)
  function inRange(ts) {
    const d = new Date(new Date(ts).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    return d >= $("qsFrom").value && d <= $("qsTo").value;
  }

  function qsData(sid) {
    const s = QS.students.find((x) => x.id === sid);
    const quizzes = QS.tests.map((t) => {
      const r = SSHS.result(attOf(sid, t.id));
      return { date: t.test_date, title: t.title, kind: KL[t.kind] || "", pct: r ? r.best : null, count: r ? r.count : 0 };
    });
    const allTests = [...QS.tests, ...QS.concept];
    const mine = QS.att.filter((a) => a.student_id === sid && allTests.some((t) => t.id === a.test_id) && (QS.tests.some((t) => t.id === a.test_id) || inRange(a.created_at)));
    // 개념 분야별 정답률 (이 기간에 푼 문항 기준)
    const cats = CATS().map((cat) => {
      let ok = 0, n = 0;
      mine.filter((a) => QS.concept.some((t) => t.id === a.test_id && (t.category || "기타") === cat)).forEach((a) => (a.answers || []).forEach((x) => { n++; if (x.ok) ok++; }));
      return { name: cat, pct: n ? Math.round((ok / n) * 100) : 0, n };
    });
    // 자주 틀린 문제: 틀린 횟수가 많거나, 가장 최근에도 틀린 문제
    const W = {};
    [...mine].sort((a, b) => (a.created_at < b.created_at ? -1 : 1)).forEach((a) => (a.answers || []).forEach((x) => {
      if (a.mode === "variant") return;
      const k = a.test_id + ":" + x.i;
      W[k] = W[k] || { test_id: a.test_id, i: x.i, times: 0, last: true };
      if (!x.ok) W[k].times++;
      W[k].last = !!x.ok;
    }));
    const wrongs = Object.values(W).filter((w) => w.times >= 2 || (w.times >= 1 && !w.last))
      .sort((a, b) => b.times - a.times || (a.last ? 1 : 0) - (b.last ? 1 : 0)).slice(0, 6)
      .map((w) => { const t = allTests.find((x) => x.id === w.test_id), q = (t.questions || [])[w.i - 1];
        return q ? { src: t.title, q: SSHS.shortQ(q, 70), ans: SSHS.answerText(q).slice(0, 48), times: w.times } : null; }).filter(Boolean);
    return { student: s.name, school: s.school || "", cls: className(s.class_id), from: $("qsFrom").value, to: $("qsTo").value,
      quizzes, cats, wrongs, attempts: mine.length, note: QS.notes[sid] ?? "" };
  }

  function autoNote(d) {
    const qz = d.quizzes, done = qz.filter((x) => x.pct != null);
    const rate = qz.length ? Math.round((done.length / qz.length) * 100) : 0;
    const avg = done.length ? Math.round(done.reduce((a, b) => a + b.pct, 0) / done.length) : 0;
    const L = [];
    if (!qz.length) L.push("이 기간에는 반 복습 QUIZ가 없었어요.");
    else if (rate === 100) L.push(`이번 기간 복습 QUIZ를 하나도 빠짐없이 모두 풀었어요. 꾸준함이 정말 훌륭해요!`);
    else if (rate >= 70) L.push(`복습 QUIZ ${qz.length}개 중 ${done.length}개를 풀었어요. 남은 QUIZ도 꼭 풀어서 빈틈을 채워 봐요.`);
    else L.push(`복습 QUIZ 응시율이 ${rate}%예요. 수업 뒤 바로 복습 QUIZ를 푸는 습관을 함께 만들어 봐요.`);
    if (done.length) L.push(avg >= 85 ? `평균 정답률 ${avg}%로 수업 내용을 탄탄하게 기억하고 있어요.` : avg >= 65 ? `평균 정답률은 ${avg}%예요. 틀린 문제는 해설을 보고 한 번 더 풀어 보세요.` : `평균 정답률이 ${avg}%라 개념 복습이 더 필요해요. 틀린 문제부터 다시 풀어 봐요.`);
    if (d.wrongs.length) L.push(`특히 '${d.wrongs[0].q.slice(0, 24)}' 같은 문제는 다시 한 번 꼭 확인해요.`);
    const weak = d.cats.filter((c) => c.n && c.pct < 70).map((c) => c.name);
    if (weak.length) L.push(`개념 CHECK에서는 ${weak.join(", ")} 분야를 더 연습해 봐요.`);
    return L.join(" ");
  }

  function qsStuTable() {
    if (!QS.students.length) { $("qsStuTable").innerHTML = '<tr><td class="muted">학생이 없습니다.</td></tr>'; return; }
    $("qsStuTable").innerHTML = "<tr><th>학생</th><th>응시율</th><th>평균</th><th></th></tr>" + QS.students.map((s) => {
      const d = qsData(s.id), done = d.quizzes.filter((x) => x.pct != null);
      const rate = d.quizzes.length ? Math.round((done.length / d.quizzes.length) * 100) : 0;
      const avg = done.length ? Math.round(done.reduce((a, b) => a + b.pct, 0) / done.length) : null;
      return `<tr class="${QS.cur === s.id ? "sel" : ""}"><td><b>${esc(s.name)}</b>${QS.uploaded[s.id] ? ' <span class="badge badge-green">올림 ✓</span>' : ""}</td><td>${rate}%</td><td>${avg == null ? "-" : avg + "%"}</td>
        <td><button class="btn btn-sub btn-sm" data-qsprev="${s.id}">미리보기</button></td></tr>`;
    }).join("");
  }

  function qsRenderPreview() {
    const box = $("qsPreview"), d = qsData(QS.cur);
    box.innerHTML = `<div style="transform-origin:0 0;width:980px">${SSHR.render("quiz", d, { logo: "assets/logo.png" })}</div>`;
    const sc = box.clientWidth / 980, inner = box.firstElementChild;
    inner.style.transform = `scale(${sc})`;
    box.style.height = inner.firstElementChild.offsetHeight * sc + "px";
  }
  function qsPreview(sid) {
    QS.cur = sid;
    if (QS.notes[sid] == null || QS.notes[sid] === "") QS.notes[sid] = autoNote(qsData(sid));
    $("qsNote").value = QS.notes[sid];
    $("qsPreviewBox").hidden = false;
    qsRenderPreview(); qsStuTable();
  }

  async function qsUpload(sid, quiet) {
    try {
      if (QS.notes[sid] == null || QS.notes[sid] === "") QS.notes[sid] = autoNote(qsData(sid));
      const d = qsData(sid);
      const blob = await SSHR.capture("quiz", d, { logo: "assets/logo.png" });
      if (!blob) throw new Error("이미지를 만들지 못했습니다.");
      const path = `${sid}/quiz_${d.from}_${d.to}_${Date.now()}.png`;
      const up = await SSH.sb.storage.from("reports").upload(path, blob, { contentType: "image/png", upsert: true });
      if (up.error) throw new Error(up.error.message);
      const { data: old } = await SSH.sb.from("reports").select("id, image_path, data").eq("student_id", sid).eq("kind", "quiz").eq("lesson_date", d.to);
      const same = (old || []).filter((r) => (r.data || {}).from === d.from);
      if (same.length) {
        await SSH.sb.storage.from("reports").remove(same.map((r) => r.image_path).filter(Boolean));
        for (const r of same) await SSH.sb.from("reports").delete().eq("id", r.id);
      }
      const ins = await SSH.sb.from("reports").insert({ student_id: sid, kind: "quiz", lesson_date: d.to, data: d, image_path: path });
      if (ins.error) throw new Error(ins.error.message);
      QS.uploaded[sid] = true;
      if (!quiet) SSH.toast(`${d.student} 학생의 QUIZ 성적표를 올렸습니다.`);
      return true;
    } catch (e) {
      SSH.toast("성적표를 올리지 못했습니다: " + e.message, true);
      return false;
    }
  }


  /* =================== 숙제 관리 =================== */
  let HW = [], HW_FILTER = "all";
  const dayName = (d) => ["일", "월", "화", "수", "목", "금", "토"][new Date(d + "T12:00:00").getDay()];
  async function hwLoad() {
    if (!$("hwClass").options.length) {
      $("hwClass").innerHTML = CLASSES.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
      hwReset();
    }
    $("hwFilter").innerHTML = [["all", "전체"], ...CLASSES.map((c) => [c.id, c.name])].map(([id, n]) => `<button class="chip ${HW_FILTER === id ? "active" : ""}" data-hf="${id}">${esc(n)}</button>`).join("");
    const [{ data: hws }, { data: self }, { data: chk }] = await Promise.all([
      SSH.sb.from("homeworks").select("*").order("lesson_date", { ascending: false }).limit(300),
      SSH.sb.from("homework_self").select("*"),
      SSH.sb.from("homework_checks").select("*"),
    ]);
    HW = hws || [];
    const today = SSH.today();
    const list = HW.filter((h) => HW_FILTER === "all" || h.class_id === HW_FILTER);
    $("hwTable").innerHTML = "<tr><th>검사일</th><th>반</th><th>숙제</th><th>학생 '다 했어요'</th><th>선생님 검사</th><th></th></tr>" +
      (list.length ? list.map((h) => {
        const n = STUDENTS.filter((x) => x.class_id === h.class_id && x.active).length;
        const sdl = (self || []).filter((x) => x.homework_id === h.id), sd = sdl.length;
        const sdNames = sdl.map((x) => STUDENTS.find((st) => st.id === x.student_id)?.name).filter(Boolean).join(", ");
        const c = (chk || []).filter((x) => x.homework_id === h.id);
        const cnt = (k) => c.filter((x) => x.status === k).length;
        const upcoming = h.lesson_date >= today;
        return `<tr><td><b>${shortDate(h.lesson_date)}(${dayName(h.lesson_date)})</b>${upcoming ? ' <span class="badge badge-gold">진행 중</span>' : ""}</td><td>${esc(className(h.class_id))}</td>
          <td><b>${esc(h.title)}</b>${h.content ? `<div class="muted small" style="white-space:pre-wrap;max-width:360px">${esc(h.content)}</div>` : ""}</td>
          <td>${sd} / ${n}명${sdNames ? `<div class="muted small">${esc(sdNames)}</div>` : ""}</td>
          <td class="small">${c.length ? `완료 ${cnt("done")} · 일부 ${cnt("partial")} · 미완료 ${cnt("missing")}` : '<span class="muted">검사 전</span>'}</td>
          <td><div class="row-actions"><button class="btn btn-sub btn-sm" data-hwedit="${h.id}">수정</button><button class="btn btn-danger btn-sm" data-hwdel="${h.id}">삭제</button></div></td></tr>`;
      }).join("") : '<tr><td colspan="6" class="muted">아직 입력한 숙제가 없습니다.</td></tr>');
  }
  function hwReset() {
    $("hwId").value = ""; $("hwTitle").value = ""; $("hwContent").value = "";
    $("hwAssigned").value = SSH.today(); $("hwDue").value = SSH.addDays(SSH.today(), 7);
    $("hwSave").textContent = "숙제 올리기";
  }
  function bindHw() {
    $("hwReset").addEventListener("click", hwReset);
    $("hwAssigned").addEventListener("change", () => { if (!$("hwId").value && $("hwAssigned").value) $("hwDue").value = SSH.addDays($("hwAssigned").value, 7); });
    $("hwFilter").addEventListener("click", (e) => { const c = e.target.closest("[data-hf]"); if (c) { HW_FILTER = c.dataset.hf; hwLoad(); } });
    $("hwForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const row = { class_id: $("hwClass").value, assigned_date: $("hwAssigned").value || null, lesson_date: $("hwDue").value, title: $("hwTitle").value.trim(), content: $("hwContent").value.trim() };
      if (!row.class_id || !row.lesson_date || !row.title) { SSH.toast("반, 검사일, 제목을 입력해 주세요.", true); return; }
      const id = $("hwId").value;
      const same = HW.find((h) => h.class_id === row.class_id && h.lesson_date === row.lesson_date && h.id !== id);
      if (same && !confirm(`${className(row.class_id)} ${shortDate(row.lesson_date)} 검사 숙제('${same.title}')가 이미 있어요. 새 내용으로 바꿀까요?`)) return;
      $("hwSave").disabled = true;
      let res;
      if (id && !same) res = await SSH.sb.from("homeworks").update(row).eq("id", id);
      else {
        res = await SSH.sb.from("homeworks").upsert(row, { onConflict: "class_id,lesson_date" });
        if (!res.error && id && same) await SSH.sb.from("homeworks").delete().eq("id", id);
      }
      $("hwSave").disabled = false;
      if (res.error) { SSH.toast("저장하지 못했습니다: " + res.error.message, true); return; }
      SSH.toast(`${className(row.class_id)} 숙제를 올렸습니다. (검사일 ${shortDate(row.lesson_date)})`);
      hwReset(); hwLoad();
    });
    $("hwTable").addEventListener("click", async (e) => {
      const ed = e.target.closest("[data-hwedit]"), del = e.target.closest("[data-hwdel]");
      if (ed) {
        const h = HW.find((x) => x.id === ed.dataset.hwedit);
        $("hwId").value = h.id; $("hwClass").value = h.class_id; $("hwAssigned").value = h.assigned_date || ""; $("hwDue").value = h.lesson_date;
        $("hwTitle").value = h.title; $("hwContent").value = h.content || ""; $("hwSave").textContent = "수정 내용 저장";
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      if (del && confirm("이 숙제를 삭제할까요? 학생들의 숙제 검사 기록(완료·미완료)도 함께 지워집니다.")) {
        await SSH.sb.from("homeworks").delete().eq("id", del.dataset.hwdel); hwLoad();
      }
    });
  }

  window.EXTRA_LOADERS = { summary: smLoad, qstat: qsInit, homework: hwLoad };
  bind(); bindHw();
})();
