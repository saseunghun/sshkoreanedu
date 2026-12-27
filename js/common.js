// 공통 기능: Supabase 연결, 로그인 아이디 변환, 권한 확인
(function () {
  const cfg = window.SSH_CONFIG || {};
  const configured = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.startsWith("여기에");

  const SSH = {};
  window.SSH = SSH;

  SSH.configured = configured;
  SSH.sb = configured
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
    : null;

  // 학생 계정 생성 전용 임시 연결 (선생님 로그인 상태를 건드리지 않음)
  SSH.tempClient = function () {
    return window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "ssh-temp" },
    });
  };

  // 로그인 아이디(한글 이름)를 내부용 이메일로 바꿈. 실제 메일은 보내지 않음.
  SSH.loginEmail = function (loginId) {
    const bytes = new TextEncoder().encode(String(loginId).trim().normalize("NFC"));
    let hex = "";
    bytes.forEach((b) => (hex += b.toString(16).padStart(2, "0")));
    return "u" + hex + "@student.sshkoreanedu.com";
  };

  // 4자리 비밀번호도 쓸 수 있도록 내부적으로 앞에 고정 문자를 붙임
  SSH.realPassword = function (pw) {
    return "ssh!" + String(pw).trim();
  };

  SSH.esc = function (s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  };

  SSH.fmtDate = function (v) {
    if (!v) return "-";
    const [y, m, d] = String(v).slice(0, 10).split("-").map(Number);
    const day = ["일", "월", "화", "수", "목", "금", "토"][new Date(y, m - 1, d, 12).getDay()];
    return `${y}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")} (${day})`;
  };

  SSH.fmtDateTime = function (v) {
    if (!v) return "-";
    const d = new Date(v);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  SSH.today = function () {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  SSH.kindLabel = { lesson: "수업 TEST · 마무리 TEST", clinic: "클리닉 TEST", mock: "꼭풀 모의고사", quiz: "복습 QUIZ 성적표" };

  SSH.addDays = function (ymd, n) {
    const [y, m, d] = ymd.split("-").map(Number);
    const t = new Date(y, m - 1, d + n, 12);
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  };
  // 한국 시간 날짜 (YYYY-MM-DD)
  SSH.kstDate = (ts) => new Date(new Date(ts).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  // 기한 표시: D-3 · 오늘까지 · 기한 지남
  SSH.dday = function (due) {
    if (!due) return null;
    const t = SSH.today(), ms = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
    const n = Math.round((ms(due) - ms(t)) / 864e5);
    if (n < 0) return { n, label: "기한 지남", cls: "dd-over" };
    if (n === 0) return { n, label: "오늘까지", cls: "dd-today" };
    return { n, label: `D-${n}`, cls: n <= 2 ? "dd-soon" : "dd-ok" };
  };
  SSH.ddBadge = (due) => { const d = SSH.dday(due); return d ? `<span class="dd ${d.cls}">${d.label}</span>` : ""; };
  // 기한이 지난 뒤에 푼 것인지
  SSH.isLate = (ts, due) => !!(due && ts && SSH.kstDate(ts) > due);
  // 파일 이름에 쓸 수 없는 글자 정리 · 이미지(Blob) 내려받기
  SSH.fileName = (s) => String(s || "").replace(/[\\/:*?"<>|#%&'()]+/g, "").replace(/\s+/g, "_").slice(0, 80) || "file";
  SSH.saveBlob = function (blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  SSH.reportFileName = (date, student, kind) => `${SSH.fileName(date)}_${SSH.fileName(student)}_${{ lesson: "수업분석지", clinic: "클리닉분석지", mock: "모의고사분석지", quiz: "QUIZ성적표" }[kind] || "분석지"}.png`;

  SSH.copyText = async function (text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement("textarea"); ta.value = text; ta.style.cssText = "position:fixed;left:-9999px";
      document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand("copy"); } catch (e2) {} ta.remove(); return ok;
    }
  };
  SSH.toast = function (msg, isError) {
    let el = document.getElementById("ssh-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "ssh-toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = "show" + (isError ? " error" : "");
    clearTimeout(SSH._toastTimer);
    SSH._toastTimer = setTimeout(() => (el.className = ""), 3200);
  };

  SSH.notConfiguredMessage = function () {
    document.body.innerHTML =
      '<div style="max-width:520px;margin:80px auto;padding:24px;font-family:sans-serif;line-height:1.7">' +
      "<h2>연결 설정이 필요합니다</h2><p>js/config.js 파일에 Supabase Project URL과 anon 키를 넣어 주세요.</p></div>";
  };

  SSH.isTeacher = async function () {
    const { data, error } = await SSH.sb.from("teachers").select("user_id").maybeSingle();
    return !error && !!data;
  };

  // 선생님 페이지 보호: 로그인 안 했거나 선생님이 아니면 로그인 화면으로
  SSH.requireTeacher = async function () {
    if (!SSH.configured) { SSH.notConfiguredMessage(); return null; }
    const { data } = await SSH.sb.auth.getSession();
    if (!data.session) { location.href = "index.html"; return null; }
    if (!(await SSH.isTeacher())) { location.href = "app.html"; return null; }
    return data.session;
  };

  // 학생 페이지 보호
  SSH.requireStudent = async function () {
    if (!SSH.configured) { SSH.notConfiguredMessage(); return null; }
    const { data } = await SSH.sb.auth.getSession();
    if (!data.session) { location.href = "index.html"; return null; }
    const { data: st } = await SSH.sb
      .from("students")
      .select("id, login_id, name, school, grade, class_id, password_changed, classes(name)")
      .eq("user_id", data.session.user.id)
      .maybeSingle();
    if (!st) {
      if (await SSH.isTeacher()) { location.href = "admin.html"; return null; }
      await SSH.sb.auth.signOut();
      location.href = "index.html?e=nostudent";
      return null;
    }
    return st;
  };

  SSH.signOut = async function () {
    await SSH.sb.auth.signOut();
    location.href = "index.html";
  };

  // 저장된 분석지 이미지 주소(1시간 유효)
  SSH.signedUrls = async function (paths, bucket) {
    const list = paths.filter(Boolean);
    if (!list.length) return {};
    const { data, error } = await SSH.sb.storage.from(bucket || "reports").createSignedUrls(list, 3600);
    if (error) return {};
    const map = {};
    data.forEach((d) => { if (d.signedUrl) map[d.path] = d.signedUrl; });
    return map;
  };
})();
