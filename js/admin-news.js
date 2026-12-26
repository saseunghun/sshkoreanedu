// 선생님 화면: 📰 입시 · 학교 뉴스 관리, 🗓️ 시간표 · 학교 목록 관리
(function () {
  const esc = SSH.esc;
  let SCHOOLS = [], POSTS = [], TT = [], KIND = "admission", LISTF = "all", IMGS = [], DRAFTS = [];
  const sName = (id) => (SCHOOLS.find((s) => s.id === id) || {}).name || "(삭제된 학교)";

  async function loadSchools() {
    const { data } = await SSH.sb.from("schools").select("*").order("sort_order").order("name");
    SCHOOLS = data || [];
    const opts = SCHOOLS.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
    ["nwSchool", "ttSchool"].forEach((id) => { const el = $(id), v = el.value; el.innerHTML = opts; if (v && SCHOOLS.some((s) => s.id === v)) el.value = v; });
  }

  /* ---------------- 뉴스 ---------------- */
  function setKind(k) {
    KIND = k;
    document.querySelectorAll("#nwKind .chip").forEach((c) => c.classList.toggle("active", c.dataset.v === k));
    document.querySelectorAll("#nwForm [data-k]").forEach((el) => (el.hidden = el.dataset.k !== k));
    $("nwTitle").placeholder = k === "admission" ? "예) 학생부 자율·자치활동 기록법" : "예) 동북고2 2학기 기말고사 국어 총평";
  }
  function thumbs() {
    $("nwThumbs").innerHTML = IMGS.map((im, i) => `<div><img src="${im.file ? URL.createObjectURL(im.file) : SSHN.imgUrl(im.path)}" alt=""><button type="button" data-rm="${i}" aria-label="이미지 빼기">×</button></div>`).join("");
  }
  function resetForm() {
    $("nwForm").reset(); $("nwId").value = ""; IMGS = []; thumbs();
    $("nwDate").value = SSH.today(); $("nwPub").checked = true;
    $("nwFormTitle").textContent = "✍️ 직접 쓰기"; $("nwSave").textContent = "올리기";
    setKind(KIND);
  }
  const parseSrc = (t) => t.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/https?:\/\/\S+/); if (!m) return null;
    const label = l.replace(m[0], "").replace(/^(출처|원문)\s*[:：]?/, "").trim();
    return { label: label || SSHN.host(m[0]), url: m[0] };
  }).filter(Boolean);

  async function uploadImgs() {
    const paths = [];
    for (const im of IMGS) {
      if (im.path) { paths.push(im.path); continue; }
      const ext = (im.file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const path = `${KIND}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await SSH.sb.storage.from("news").upload(path, im.file, { contentType: im.file.type || "image/png" });
      if (error) throw new Error("이미지를 올리지 못했어요: " + error.message);
      paths.push(path);
    }
    return paths;
  }

  async function loadPosts() {
    const { data, error } = await SSH.sb.from("news_posts").select("*").order("post_date", { ascending: false }).order("created_at", { ascending: false }).limit(500);
    if (error) { $("nwTable").innerHTML = `<tr><td class="muted">불러오지 못했어요. supabase_update_6.sql 을 실행했는지 확인해 주세요.</td></tr>`; return; }
    POSTS = data || []; drawPosts();
  }
  function drawPosts() {
    const list = LISTF === "all" ? POSTS : POSTS.filter((p) => p.kind === LISTF);
    $("nwTable").innerHTML = `<tr><th>날짜</th><th>구분</th><th>대상 · 학교</th><th>제목</th><th>공개</th><th></th></tr>` + (list.length ? list.map((p) => `<tr>
      <td class="nowrap">${p.post_date}</td><td class="nowrap">${p.kind === "admission" ? "📰 입시" : "🏫 학교"}</td>
      <td class="nowrap">${p.kind === "admission" ? SSHN.AUD[p.audience] : `${esc(sName(p.school_id))} · ${SSHN.CAT[p.category].replace(/^\S+\s/, "")}`}</td>
      <td>${p.pinned ? "📌 " : ""}${esc(p.title)}${(p.images || []).length ? ` <span class="muted small">🖼 ${p.images.length}</span>` : ""}</td>
      <td>${p.published ? "공개" : '<span class="muted">숨김</span>'}</td>
      <td class="nowrap"><button class="btn btn-sub btn-sm" data-ed="${p.id}">수정</button> <button class="btn btn-danger btn-sm" data-del="${p.id}">삭제</button></td></tr>`).join("")
      : `<tr><td colspan="6" class="muted">아직 올린 소식이 없어요.</td></tr>`);
  }
  function edit(p) {
    $("nwId").value = p.id; setKind(p.kind);
    $("nwDate").value = p.post_date; $("nwAud").value = p.audience;
    if (p.school_id) $("nwSchool").value = p.school_id;
    $("nwCat").value = p.category; $("nwExam").value = p.exam_date || "";
    $("nwTitle").value = p.title; $("nwSub").value = p.subtitle || "";
    $("nwPts").value = (p.points || []).join("\n");
    $("nwSrc").value = (p.sources || []).map((s) => (s.label && s.label !== SSHN.host(s.url) ? `${s.label} ${s.url}` : s.url)).join("\n");
    $("nwPin").checked = p.pinned; $("nwPub").checked = p.published;
    IMGS = (p.images || []).map((path) => ({ path })); thumbs();
    $("nwFormTitle").textContent = "✏️ 소식 고치기"; $("nwSave").textContent = "저장";
    $("nwForm").scrollIntoView({ behavior: "smooth" });
  }

  /* 카톡 글 나누기 */
  function drawDrafts() {
    $("kkDrafts").innerHTML = DRAFTS.map((d, i) => `<div class="nw-draft">
      <input type="checkbox" data-ck="${i}" ${d.on ? "checked" : ""} aria-label="올리기">
      <div><b>${esc(d.title)}</b>${d.subtitle ? `<div class="muted small">${esc(d.subtitle)}</div>` : ""}
        <div class="small" style="margin-top:4px">✎ 요약 ${d.points.length}줄 · 🔗 출처 ${d.sources.length}개${d.sources.length ? "" : ' <span style="color:#c0392b">(출처 없음)</span>'}</div></div>
      <select data-au="${i}">${Object.entries(SSHN.AUD).map(([k, l]) => `<option value="${k}" ${d.audience === k ? "selected" : ""}>${l}</option>`).join("")}</select></div>`).join("");
    $("kkSave").hidden = !DRAFTS.length;
    $("kkSave").textContent = `선택한 기사 ${DRAFTS.filter((d) => d.on).length}개 올리기`;
  }

  /* ---------------- 시간표 · 학교 ---------------- */
  async function loadTT() {
    const { data, error } = await SSH.sb.from("timetable").select("*").order("sort_order").order("created_at");
    if (error) { $("ttTable").innerHTML = `<tr><td class="muted">불러오지 못했어요. supabase_update_6.sql 을 실행했는지 확인해 주세요.</td></tr>`; return; }
    TT = data || []; drawTT(); drawSchools();
  }
  function drawSchools() {
    $("scList").innerHTML = SCHOOLS.map((s) => `<div class="sc-row" data-sc="${s.id}"><input value="${esc(s.name)}" data-k="name" maxlength="30" aria-label="학교 이름"><input type="number" value="${s.sort_order}" data-k="order" aria-label="순서">
      <button type="button" class="btn btn-sub btn-sm" data-scsave="${s.id}">저장</button><button type="button" class="btn btn-danger btn-sm" data-scdel="${s.id}">삭제</button></div>`).join("") || '<div class="muted">학교가 없어요.</div>';
  }
  function drawTT() {
    const rows = [...TT].sort((a, b) => SCHOOLS.findIndex((s) => s.id === a.school_id) - SCHOOLS.findIndex((s) => s.id === b.school_id) || a.sort_order - b.sort_order);
    $("ttTable").innerHTML = `<tr><th>학교</th><th>반 이름</th><th>요일 · 시간</th><th>개강일</th><th>상태</th><th>보이기</th><th></th></tr>` + (rows.length ? rows.map((r) => `<tr>
      <td class="nowrap">${esc(sName(r.school_id))}</td><td>${esc(r.class_name)}${r.memo ? `<div class="muted small">${esc(r.memo)}</div>` : ""}</td><td>${esc(r.day_time)}</td>
      <td class="nowrap">${r.start_date || "-"}</td><td class="nowrap"><span class="badge ${SSHN.ST[r.status][1]}">${SSHN.ST[r.status][0]}</span></td><td>${r.visible ? "보임" : '<span class="muted">숨김</span>'}</td>
      <td class="nowrap"><button class="btn btn-sub btn-sm" data-tted="${r.id}">수정</button> <button class="btn btn-danger btn-sm" data-ttdel="${r.id}">삭제</button></td></tr>`).join("")
      : `<tr><td colspan="7" class="muted">아직 등록한 수업이 없어요. 왼쪽에서 추가해 주세요.</td></tr>`);
  }
  function resetTT() { $("ttForm").reset(); $("ttId").value = ""; $("ttOrder").value = 0; $("ttVis").checked = true; $("ttFormTitle").textContent = "수업 추가"; }

  function bind() {
    $("nwKind").addEventListener("click", (e) => { const c = e.target.closest(".chip"); if (c) setKind(c.dataset.v); });
    $("nwListF").addEventListener("click", (e) => {
      const c = e.target.closest(".chip"); if (!c) return; LISTF = c.dataset.v;
      document.querySelectorAll("#nwListF .chip").forEach((x) => x.classList.toggle("active", x === c)); drawPosts();
    });
    $("nwImg").addEventListener("change", (e) => { [...e.target.files].forEach((f) => IMGS.push({ file: f })); e.target.value = ""; thumbs(); });
    $("nwThumbs").addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (b) { IMGS.splice(+b.dataset.rm, 1); thumbs(); } });
    $("nwReset").onclick = resetForm;
    $("nwForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (KIND === "school" && !$("nwSchool").value) { SSH.toast("학교를 골라 주세요. 학교는 '시간표 · 학교 목록'에서 추가할 수 있어요.", true); return; }
      const id = $("nwId").value, old = POSTS.find((p) => p.id === id);
      $("nwSave").disabled = true;
      try {
        const images = await uploadImgs();
        const row = { kind: KIND, post_date: $("nwDate").value, title: $("nwTitle").value.trim(), subtitle: $("nwSub").value.trim(),
          points: $("nwPts").value.split("\n").map((l) => l.trim().replace(/^[✎✏•·\-]\s*/u, "")).filter(Boolean), sources: parseSrc($("nwSrc").value),
          images, pinned: $("nwPin").checked, published: $("nwPub").checked,
          audience: KIND === "admission" ? $("nwAud").value : "all", school_id: KIND === "school" ? $("nwSchool").value : null,
          category: KIND === "school" ? $("nwCat").value : "etc", exam_date: KIND === "school" ? $("nwExam").value || null : null };
        const { error } = id ? await SSH.sb.from("news_posts").update(row).eq("id", id) : await SSH.sb.from("news_posts").insert(row);
        if (error) throw new Error(error.message);
        const gone = (old?.images || []).filter((p) => !images.includes(p));
        if (gone.length) await SSH.sb.storage.from("news").remove(gone);
        SSH.toast(id ? "저장했어요." : "올렸어요. 홍보 페이지와 학생 화면에 바로 보여요.");
        resetForm(); loadPosts();
      } catch (err) { SSH.toast(String(err.message || err), true); }
      $("nwSave").disabled = false;
    });
    $("nwTable").addEventListener("click", async (e) => {
      const ed = e.target.closest("[data-ed]"), del = e.target.closest("[data-del]");
      if (ed) edit(POSTS.find((p) => p.id === ed.dataset.ed));
      if (del) {
        const p = POSTS.find((x) => x.id === del.dataset.del);
        if (!confirm(`'${p.title}' 소식을 삭제할까요?`)) return;
        const { error } = await SSH.sb.from("news_posts").delete().eq("id", p.id);
        if (error) { SSH.toast("삭제하지 못했어요.", true); return; }
        if ((p.images || []).length) await SSH.sb.storage.from("news").remove(p.images);
        loadPosts();
      }
    });
    $("kkSplit").onclick = () => {
      const arts = SSHN.parseKakao($("kkText").value);
      if (!arts.length) { SSH.toast("나눌 기사를 찾지 못했어요. 글을 붙여 넣었는지 확인해 주세요.", true); return; }
      DRAFTS = arts.map((a) => ({ ...a, on: true, audience: $("kkAud").value }));
      drawDrafts();
    };
    $("kkDrafts").addEventListener("change", (e) => {
      const ck = e.target.closest("[data-ck]"), au = e.target.closest("[data-au]");
      if (ck) DRAFTS[+ck.dataset.ck].on = ck.checked;
      if (au) DRAFTS[+au.dataset.au].audience = au.value;
      drawDrafts();
    });
    $("kkSave").onclick = async () => {
      const pick = DRAFTS.filter((d) => d.on);
      if (!pick.length) { SSH.toast("올릴 기사를 하나 이상 골라 주세요.", true); return; }
      const date = $("kkDate").value || SSH.today();
      $("kkSave").disabled = true;
      const { error } = await SSH.sb.from("news_posts").insert(pick.map((d) => ({ kind: "admission", post_date: date, audience: d.audience,
        title: d.title.slice(0, 200), subtitle: d.subtitle, points: d.points, sources: d.sources })));
      $("kkSave").disabled = false;
      if (error) { SSH.toast("올리지 못했어요: " + error.message, true); return; }
      SSH.toast(`입시 뉴스 ${pick.length}개를 올렸어요.`);
      DRAFTS = []; $("kkText").value = ""; drawDrafts(); loadPosts();
    };

    $("ttReset").onclick = resetTT;
    $("ttForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!$("ttSchool").value) { SSH.toast("먼저 오른쪽에서 학교를 추가해 주세요.", true); return; }
      const id = $("ttId").value;
      const row = { school_id: $("ttSchool").value, class_name: $("ttName").value.trim(), day_time: $("ttTime").value.trim(), start_date: $("ttStart").value || null,
        status: $("ttStatus").value, memo: $("ttMemo").value.trim(), sort_order: +$("ttOrder").value || 0, visible: $("ttVis").checked };
      const { error } = id ? await SSH.sb.from("timetable").update(row).eq("id", id) : await SSH.sb.from("timetable").insert(row);
      if (error) { SSH.toast("저장하지 못했어요: " + error.message, true); return; }
      SSH.toast("저장했어요. 홍보 페이지 첫 화면에 바로 보여요."); resetTT(); loadTT();
    });
    $("ttTable").addEventListener("click", async (e) => {
      const ed = e.target.closest("[data-tted]"), del = e.target.closest("[data-ttdel]");
      if (ed) {
        const r = TT.find((x) => x.id === ed.dataset.tted);
        $("ttId").value = r.id; $("ttSchool").value = r.school_id; $("ttName").value = r.class_name; $("ttTime").value = r.day_time;
        $("ttStart").value = r.start_date || ""; $("ttStatus").value = r.status; $("ttMemo").value = r.memo; $("ttOrder").value = r.sort_order; $("ttVis").checked = r.visible;
        $("ttFormTitle").textContent = "수업 고치기"; $("ttForm").scrollIntoView({ behavior: "smooth" });
      }
      if (del && confirm("이 수업을 시간표에서 삭제할까요?")) {
        const { error } = await SSH.sb.from("timetable").delete().eq("id", del.dataset.ttdel);
        if (error) { SSH.toast("삭제하지 못했어요.", true); return; } loadTT();
      }
    });
    $("scAdd").onclick = async () => {
      const name = $("scNew").value.trim(); if (!name) return;
      const { error } = await SSH.sb.from("schools").insert({ name, sort_order: +$("scNewOrder").value || 0 });
      if (error) { SSH.toast(/duplicate|unique/.test(error.message) ? "이미 있는 학교예요." : "추가하지 못했어요: " + error.message, true); return; }
      $("scNew").value = ""; await loadSchools(); drawSchools(); SSH.toast(`'${name}'을(를) 추가했어요.`);
    };
    $("scList").addEventListener("click", async (e) => {
      const sv = e.target.closest("[data-scsave]"), del = e.target.closest("[data-scdel]");
      if (sv) {
        const row = sv.closest("[data-sc]");
        const name = row.querySelector('[data-k="name"]').value.trim(); if (!name) return;
        const { error } = await SSH.sb.from("schools").update({ name, sort_order: +row.querySelector('[data-k="order"]').value || 0 }).eq("id", sv.dataset.scsave);
        if (error) { SSH.toast(/duplicate|unique/.test(error.message) ? "이미 있는 학교 이름이에요." : "저장하지 못했어요.", true); return; }
        await loadSchools(); drawSchools(); drawTT(); SSH.toast("저장했어요.");
      }
      if (del) {
        const s = SCHOOLS.find((x) => x.id === del.dataset.scdel), n = TT.filter((r) => r.school_id === s.id).length;
        if (!confirm(`'${s.name}'을(를) 삭제할까요?${n ? `\n이 학교 시간표 ${n}개도 함께 지워져요.` : ""}\n(이 학교의 학교 소식 글은 남아요.)`)) return;
        const { error } = await SSH.sb.from("schools").delete().eq("id", s.id);
        if (error) { SSH.toast("삭제하지 못했어요.", true); return; }
        await loadSchools(); loadTT();
      }
    });
  }

  window.EXTRA_LOADERS = Object.assign(window.EXTRA_LOADERS || {}, {
    news: async () => { await loadSchools(); if (!$("nwDate").value) resetForm(); if (!$("kkDate").value) $("kkDate").value = SSH.today(); loadPosts(); },
    timetable: async () => { await loadSchools(); loadTT(); },
  });
  bind();
})();
