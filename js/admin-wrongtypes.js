// 선생님 화면: 🧩 오답 유형 관리 (분석지 오답 유형 · 자동 피드백)
(function () {
  const esc = SSH.esc;
  let WT = [], F = "all", Q = "", READY = true;
  const cats = () => [...new Set(WT.map((t) => t.category))];

  async function load() {
    const { data, error } = await SSH.sb.from("wrong_types").select("*").order("sort_order").order("type");
    if (error) { READY = false; $("wtList").innerHTML = '<div class="muted">불러오지 못했어요. supabase_update_7.sql 을 실행했는지 확인해 주세요.</div>'; return; }
    WT = data || [];
    if (!WT.length) {
      $("wtList").innerHTML = `<div class="muted" style="margin-bottom:8px">아직 저장된 유형이 없어요. 기본 유형(${(window.WRONG_TYPES || []).length}개)을 불러올까요?</div><button class="btn btn-main" id="wtSeed">기본 유형 불러오기</button>`;
      $("wtSeed").onclick = seed; drawCats(); return;
    }
    drawCats(); draw();
  }
  async function seed() {
    const base = window.WRONG_TYPES || [], order = [];
    base.forEach((t) => { if (!order.includes(t.category)) order.push(t.category); });
    const rows = base.map((t) => ({ category: t.category, type: t.type, feedback: t.feedback,
      sort_order: (order.indexOf(t.category) + 1) * 100 + base.filter((x) => x.category === t.category).indexOf(t) + 1 }));
    const { error } = await SSH.sb.from("wrong_types").upsert(rows, { onConflict: "type", ignoreDuplicates: true });
    if (error) { SSH.toast("불러오지 못했어요: " + error.message, true); return; }
    SSH.toast("기본 유형을 불러왔어요."); load();
  }
  function drawCats() {
    const cs = cats();
    $("wtCat").innerHTML = cs.map((c) => `<option>${esc(c)}</option>`).join("") + '<option value="__new">+ 새 분류 만들기</option>';
    $("wtCatNewWrap").hidden = $("wtCat").value !== "__new";
    if (F !== "all" && !cs.includes(F)) F = "all";
    $("wtFilter").innerHTML = [["all", `전체 ${WT.length}`], ...cs.map((c) => [c, `${c} ${WT.filter((t) => t.category === c).length}`])]
      .map(([v, l]) => `<button class="chip ${F === v ? "active" : ""}" data-v="${esc(v)}">${esc(l)}</button>`).join("");
  }
  function draw() {
    const list = WT.filter((t) => (F === "all" || t.category === F) && (!Q || (t.type + " " + t.feedback).toLowerCase().includes(Q)));
    const catOpts = (sel) => cats().map((c) => `<option ${c === sel ? "selected" : ""}>${esc(c)}</option>`).join("");
    let html = "", last = null;
    list.forEach((t) => {
      if (t.category !== last) { html += `<div class="wt-cat-h">${esc(t.category)}</div>`; last = t.category; }
      html += `<div class="wt-item" data-wt="${t.id}">
        <div class="wt-row"><select data-k="category" aria-label="분류">${catOpts(t.category)}</select><input data-k="type" value="${esc(t.type)}" maxlength="120" aria-label="유형 이름"><input type="number" data-k="sort_order" value="${t.sort_order}" aria-label="순서" title="순서 (작을수록 앞)"></div>
        <textarea data-k="feedback" aria-label="자동 피드백">${esc(t.feedback)}</textarea>
        <div class="wt-bar"><button class="btn btn-sub btn-sm" data-save="${t.id}">저장</button><button class="btn btn-danger btn-sm" data-del="${t.id}">삭제</button><span class="muted small">순서 숫자가 작을수록 앞에 나와요</span></div></div>`;
    });
    $("wtList").innerHTML = html || '<div class="muted">조건에 맞는 유형이 없어요.</div>';
  }

  function bind() {
    $("wtCat").addEventListener("change", () => ($("wtCatNewWrap").hidden = $("wtCat").value !== "__new"));
    $("wtFilter").addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (!c) return; F = c.dataset.v; drawCats(); draw(); });
    let tm; $("wtSearch").addEventListener("input", (e) => { clearTimeout(tm); tm = setTimeout(() => { Q = e.target.value.trim().toLowerCase(); draw(); }, 200); });
    $("wtAdd").onclick = async () => {
      if (!READY) { SSH.toast("먼저 supabase_update_7.sql 을 실행해 주세요.", true); return; }
      const category = $("wtCat").value === "__new" ? $("wtCatNew").value.trim() : $("wtCat").value;
      const type = $("wtName").value.trim(), feedback = $("wtFb").value.trim();
      if (!category || !type) { SSH.toast("분류와 유형 이름을 입력해 주세요.", true); return; }
      const inCat = WT.filter((t) => t.category === category);
      const ci = cats().indexOf(category);
      const sort_order = inCat.length ? Math.max(...inCat.map((t) => t.sort_order)) + 1 : ((ci < 0 ? cats().length : ci) + 1) * 100 + 1;
      const { error } = await SSH.sb.from("wrong_types").insert({ category, type, feedback, sort_order });
      if (error) { SSH.toast(/duplicate|unique/.test(error.message) ? "이미 같은 이름의 유형이 있어요." : "추가하지 못했어요: " + error.message, true); return; }
      $("wtName").value = ""; $("wtFb").value = ""; $("wtCatNew").value = "";
      F = category; SSH.toast(`'${type}' 유형을 추가했어요.`); load();
    };
    $("wtList").addEventListener("click", async (e) => {
      const sv = e.target.closest("[data-save]"), del = e.target.closest("[data-del]");
      if (sv) {
        const box = sv.closest("[data-wt]"), old = WT.find((t) => t.id === sv.dataset.save);
        const get = (k) => box.querySelector(`[data-k="${k}"]`).value;
        const row = { category: get("category"), type: get("type").trim(), feedback: get("feedback").trim(), sort_order: parseInt(get("sort_order"), 10) || 0 };
        if (!row.type) { SSH.toast("유형 이름을 입력해 주세요.", true); return; }
        if (row.type !== old.type && !confirm(`유형 이름을 '${old.type}' → '${row.type}'(으)로 바꿀까요?\n이미 올린 분석지에는 예전 이름이 그대로 남고, '반복되는 오답 유형'은 새 이름부터 따로 세요.`)) return;
        const { error } = await SSH.sb.from("wrong_types").update(row).eq("id", old.id);
        if (error) { SSH.toast(/duplicate|unique/.test(error.message) ? "이미 같은 이름의 유형이 있어요." : "저장하지 못했어요: " + error.message, true); return; }
        SSH.toast("저장했어요."); load();
      }
      if (del) {
        const t = WT.find((x) => x.id === del.dataset.del);
        if (!confirm(`'${t.type}' 유형을 삭제할까요?\n이미 올린 분석지는 바뀌지 않아요.`)) return;
        const { error } = await SSH.sb.from("wrong_types").delete().eq("id", t.id);
        if (error) { SSH.toast("삭제하지 못했어요.", true); return; }
        load();
      }
    });
  }

  window.EXTRA_LOADERS = Object.assign(window.EXTRA_LOADERS || {}, { wtypes: load });
  bind();
})();
