// 선생님 화면: 💬 건의함 (익명 글은 작성자 정보가 없음)
(function () {
  const esc = SSH.esc;
  const CAT = { inconvenient: "😣 불편한 점", suggest: "💡 건의", question: "❓ 질문", cheer: "💛 응원 · 칭찬" };
  const WRITER = { student: "학생", parent: "학부모" };
  const ST = { new: "새 글", seen: "확인", done: "반영 완료" };
  let FB = [], FILTER = "all";

  async function fbCount() {
    const { data } = await SSH.sb.from("feedbacks").select("id, status").eq("status", "new");
    const n = (data || []).length;
    $("fbDot").hidden = !n; $("fbDot").textContent = n;
  }

  async function fbLoad() {
    const { data, error } = await SSH.sb.from("feedbacks").select("*, students(name, school, class_id)").order("created_at", { ascending: false }).limit(300);
    if (error) { $("fbList").innerHTML = `<div class="muted">건의함을 불러오지 못했어요. supabase_update_5.sql 을 실행했는지 확인해 주세요.</div>`; return; }
    FB = data || [];
    fbRender(); fbCount();
  }

  function who(f) {
    if (f.anonymous) return `🙈 익명${f.writer ? ` · ${WRITER[f.writer]}` : ""}`;
    const s = f.students;
    return `🙋 <b>${esc(s ? `${s.school || ""} ${s.name}`.trim() : "탈퇴한 학생")}</b>${s ? ` <span class="muted">(${esc(className(s.class_id))})</span>` : ""}${f.writer ? ` · ${WRITER[f.writer]}` : ""}`;
  }

  function fbRender() {
    const list = FILTER === "all" ? FB : FB.filter((f) => f.status === FILTER);
    const cnt = (k) => FB.filter((f) => f.status === k).length;
    document.querySelectorAll("#fbFilter .chip").forEach((c) => {
      const k = c.dataset.v; c.textContent = k === "all" ? `전체 ${FB.length}` : `${ST[k]} ${cnt(k)}`;
    });
    $("fbList").innerHTML = list.length ? list.map((f) => `
      <div class="fb-item ${f.status === "new" ? "new" : ""}" data-fb="${f.id}">
        <div class="fb-top"><span class="fb-cat">${CAT[f.category] || ""}</span>
          ${f.status === "new" ? '<span class="badge badge-gold">NEW</span>' : ""}
          <span class="small">${who(f)}</span><span class="muted small">${SSH.fmtDateTime(f.created_at)}</span></div>
        <div class="fb-body">${esc(f.body)}</div>
        <div class="fb-edit">
          <div><label>답변 <span class="muted">${f.anonymous ? "(익명 글: 쓴 휴대폰의 ‘내가 보낸 글’에서 보여요)" : "(저장하면 학생 📢 공지로 가요)"}</span></label>
            <textarea data-k="reply" placeholder="학생·학부모님께 보낼 답변">${esc(f.reply || "")}</textarea></div>
          <div><label>선생님 메모 <span class="muted">(학생에게 안 보여요)</span></label>
            <textarea data-k="memo" placeholder="예) 다음 업데이트 때 반영">${esc(f.memo || "")}</textarea></div>
        </div>
        <div class="fb-edit-bar">
          <select data-k="status">${Object.entries(ST).map(([k, l]) => `<option value="${k}" ${f.status === k ? "selected" : ""}>${l}</option>`).join("")}</select>
          <label><input type="checkbox" data-k="reply_public" ${f.reply_public ? "checked" : ""}> 📌 모두에게 공개 <span class="muted small">(작성자 없이)</span></label>
          <button class="btn btn-main btn-sm" data-fbsave="${f.id}">저장</button>
          <button class="btn btn-danger btn-sm" data-fbdel="${f.id}">삭제</button>
          ${f.replied_at ? `<span class="muted small">답변 ${SSH.fmtDateTime(f.replied_at)}</span>` : ""}
        </div>
      </div>`).join("")
      : `<div class="muted" style="padding:10px 0">${FB.length ? "이 상태의 글이 없어요." : "아직 들어온 건의가 없어요."}</div>`;
  }

  async function notifyStudent(f, reply) {
    const short = f.body.length > 60 ? f.body.slice(0, 60) + "…" : f.body;
    const n = await SSH.sb.from("notices").insert({
      scope: "student", class_id: null, title: "💬 보내 준 건의에 사승훈T가 답변했어요",
      body: `보낸 글: ${short}\n\n답변: ${reply}`, pinned: false, start_date: SSH.today(), end_date: SSH.addDays(SSH.today(), 14),
      link_kind: "page", link_target: "feedback", link_label: "건의함 바로가기",
    }).select().single();
    if (n.error) return false;
    const t = await SSH.sb.from("notice_targets").insert({ notice_id: n.data.id, student_id: f.student_id });
    return !t.error;
  }

  function bind() {
    $("fbFilter").addEventListener("click", (e) => {
      const c = e.target.closest(".chip"); if (!c) return;
      FILTER = c.dataset.v;
      document.querySelectorAll("#fbFilter .chip").forEach((x) => x.classList.toggle("active", x === c));
      fbRender();
    });
    $("fbList").addEventListener("click", async (e) => {
      const sv = e.target.closest("[data-fbsave]"), del = e.target.closest("[data-fbdel]");
      if (del) {
        if (!confirm("이 건의 글을 삭제할까요? 되돌릴 수 없어요.")) return;
        const { error } = await SSH.sb.from("feedbacks").delete().eq("id", del.dataset.fbdel);
        if (error) { SSH.toast("삭제하지 못했습니다.", true); return; }
        fbLoad(); return;
      }
      if (!sv) return;
      const f = FB.find((x) => x.id === sv.dataset.fbsave), box = sv.closest("[data-fb]");
      const get = (k) => box.querySelector(`[data-k="${k}"]`);
      const reply = get("reply").value.trim();
      const changed = reply && reply !== (f.reply || "");
      let status = get("status").value;
      if (changed && status === "new") status = "seen";
      const row = { status, memo: get("memo").value.trim(), reply, reply_public: get("reply_public").checked && !!reply,
        replied_at: changed ? new Date().toISOString() : reply ? f.replied_at : null };
      sv.disabled = true;
      const { error } = await SSH.sb.from("feedbacks").update(row).eq("id", f.id);
      if (error) { sv.disabled = false; SSH.toast("저장하지 못했습니다: " + error.message, true); return; }
      let msg = "저장했어요.";
      if (changed && !f.anonymous && f.student_id) msg = (await notifyStudent(f, reply)) ? "저장하고 학생 📢 공지로 답변을 보냈어요." : "저장했지만 공지는 보내지 못했어요. (업데이트 4 실행 여부 확인)";
      else if (changed && f.anonymous) msg = "저장했어요. 익명 글이라 글을 쓴 휴대폰의 건의함에서만 답변이 보여요.";
      if (get("reply_public").checked && !reply) msg += " (답변이 있어야 모두에게 공개돼요)";
      SSH.toast(msg);
      fbLoad();
    });
  }

  window.EXTRA_LOADERS = Object.assign(window.EXTRA_LOADERS || {}, { feedback: fbLoad });
  bind();
  fbCount().catch(() => {});
})();
