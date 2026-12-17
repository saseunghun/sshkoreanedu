// 포도알 모으기 · 사승훈T 키우기 (그림과 단계 계산)
(function () {
  const G = {};
  window.SSHG = G;
  // 단계: min = 이 단계에 도달하는 누적 포도알, prize = 이 단계에 도달하면 받는 보상
  G.LEVELS = [
    { min: 0, name: "알 속의 사승훈T", msg: "알록달록한 알이에요. 포도알을 모으면 곧 깨어나요!", prize: null },
    { min: 10, name: "새싹 사승훈T", msg: "알을 깨고 새싹이 돋았어요!", prize: "커피(음료) 1잔" },
    { min: 20, name: "열공 사승훈T", msg: "연필을 들었어요! 공부 습관이 자라는 중이에요.", prize: "커피(음료) 1잔 + 디저트(베이커리)" },
    { min: 30, name: "꼼꼼 사승훈T", msg: "책을 펼쳤어요. 꼼꼼하게 복습하는 모습이 멋져요.", prize: "도서문화상품권 10,000원" },
    { min: 50, name: "완전 사승훈T", msg: "학사모를 썼어요! 실력이 완전히 자리 잡고 있어요.", prize: "도서문화상품권 20,000원" },
    { min: 70, name: "궁극 사승훈T", msg: "왕관 획득! 궁극의 단계에 올랐어요.", prize: "도서문화상품권 30,000원" },
    { min: 100, name: "전설의 사승훈T", msg: "빈틈없이! 꼼꼼하게! 확실하게! 전설이 되었어요!", prize: "도서문화상품권 50,000원" },
  ];
  G.MAX = G.LEVELS.length - 1;

  G.state = function (total) {
    let lv = 0;
    G.LEVELS.forEach((l, i) => { if (total >= l.min) lv = i; });
    const cur = G.LEVELS[lv], next = G.LEVELS[lv + 1];
    const need = next ? next.min - cur.min : 0;
    const have = next ? total - cur.min : 0;
    return { total, level: lv, info: cur, next, need, have, toNext: next ? next.min - total : 0,
      levelPct: next ? Math.round((have / need) * 100) : 100 };
  };

  // 이미 도달한 레벨 중 상품을 아직 안 받은 레벨
  G.pendingPrizes = function (total, givenLevels) {
    const st = G.state(total), out = [];
    for (let l = 1; l <= st.level; l++) if (!givenLevels.includes(l)) out.push({ level: l, ...G.LEVELS[l] });
    return out;
  };

  // 포도송이 (slots: 10 / 20 / 30알)
  G.bunchSVG = function (filled, slots = 20, size = 220) {
    const rows = { 10: [4, 3, 2, 1], 20: [5, 5, 4, 3, 2, 1], 30: [6, 6, 5, 5, 4, 3, 1] }[slots] || [5, 5, 4, 3, 2, 1];
    const maxN = Math.max(...rows), r = slots >= 30 ? 13 : 15, gap = 2, w = maxN * (2 * r + gap);
    const h = 40 + rows.length * (2 * r - 3) + r;
    let k = 0, circles = "";
    rows.forEach((n, ri) => {
      const y = 46 + ri * (2 * r - 3);
      const x0 = (w - n * (2 * r + gap)) / 2 + r + 6;
      for (let i = 0; i < n; i++, k++) {
        const on = k < filled, cx = x0 + i * (2 * r + gap);
        circles += `<circle cx="${cx}" cy="${y}" r="${r}" fill="${on ? "url(#gOn)" : "#efe9f3"}" stroke="${on ? "#5b2f7a" : "#d8cde2"}" stroke-width="1.5"/>`;
        if (on) circles += `<circle cx="${cx - 5}" cy="${y - 6}" r="${r / 4}" fill="#fff" opacity=".55"/>`;
      }
    });
    return `<svg viewBox="0 0 ${w + 12} ${h}" width="${size}" height="${size * h / (w + 12)}" aria-label="포도알 ${filled}/${slots}">
      <defs><radialGradient id="gOn" cx="35%" cy="35%"><stop offset="0" stop-color="#b57ad6"/><stop offset="1" stop-color="#6a2f93"/></radialGradient></defs>
      <path d="M${w / 2 + 6} 30 C ${w / 2 + 4} 16, ${w / 2 + 12} 8, ${w / 2 + 20} 4" stroke="#6b4b2a" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M${w / 2 + 14} 14 C ${w / 2 + 40} 0, ${w / 2 + 62} 14, ${w / 2 + 52} 30 C ${w / 2 + 36} 30, ${w / 2 + 22} 26, ${w / 2 + 14} 14 Z" fill="#6fa25a"/>
      ${circles}</svg>`;
  };

  // 사승훈T 캐릭터 (0: 알, 1~6: 단계별 소품)
  G.eggSVG = function (size) {
    return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" aria-label="사승훈T 알">
      <defs><clipPath id="eggClip"><path d="M100 18 C 146 18, 166 92, 162 128 C 158 168, 132 188, 100 188 C 68 188, 42 168, 38 128 C 34 92, 54 18, 100 18 Z"/></clipPath>
        <radialGradient id="eggShade" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></radialGradient></defs>
      <ellipse cx="100" cy="192" rx="52" ry="6" fill="#000" opacity=".08"/>
      <g clip-path="url(#eggClip)">
        <rect x="0" y="0" width="200" height="200" fill="#fff4d6"/>
        <path d="M20 70 L40 58 L60 70 L80 58 L100 70 L120 58 L140 70 L160 58 L180 70 L180 84 L160 72 L140 84 L120 72 L100 84 L80 72 L60 84 L40 72 L20 84 Z" fill="#ff8fa3"/>
        <path d="M20 118 Q40 104 60 118 T100 118 T140 118 T180 118 L180 132 Q160 118 140 132 T100 132 T60 132 T20 132 Z" fill="#6cc3d5"/>
        <rect x="0" y="150" width="200" height="12" fill="#9ad16b"/>
        <circle cx="70" cy="40" r="7" fill="#b57ad6"/><circle cx="122" cy="36" r="5" fill="#f6c945"/><circle cx="100" cy="96" r="8" fill="#f6c945"/>
        <circle cx="62" cy="100" r="5" fill="#b57ad6"/><circle cx="140" cy="98" r="6" fill="#ff8fa3"/><circle cx="80" cy="172" r="6" fill="#6cc3d5"/><circle cx="124" cy="174" r="7" fill="#b57ad6"/>
        <rect x="0" y="0" width="200" height="200" fill="url(#eggShade)"/>
      </g>
      <path d="M100 18 C 146 18, 166 92, 162 128 C 158 168, 132 188, 100 188 C 68 188, 42 168, 38 128 C 34 92, 54 18, 100 18 Z" fill="none" stroke="#d9b56a" stroke-width="3"/>
      <g fill="#f6c945"><path d="M30 44 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/><path d="M170 60 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z"/></g>
    </svg>`;
  };

  G.charSVG = function (level, size = 200) {
    if (level <= 0) return G.eggSVG(size);
    const sprout = `<path d="M100 38 C 100 26, 100 22, 100 16" stroke="#4f8a3c" stroke-width="4" fill="none"/><ellipse cx="90" cy="16" rx="11" ry="6" fill="#7cc061" transform="rotate(-25 90 16)"/><ellipse cx="110" cy="14" rx="11" ry="6" fill="#7cc061" transform="rotate(25 110 14)"/>`;
    const pencil = `<g transform="rotate(-35 150 70)"><rect x="140" y="40" width="9" height="52" rx="2" fill="#f2c94c"/><polygon points="140,92 149,92 144.5,104" fill="#f1d7b0"/><polygon points="142.5,99 146.5,99 144.5,104" fill="#333"/><rect x="140" y="36" width="9" height="7" fill="#e88"/></g>`;
    const book = `<g><rect x="58" y="150" width="84" height="40" rx="4" fill="#3f7a4a"/><path d="M100 152 L100 188" stroke="#fff" stroke-width="2"/><rect x="64" y="156" width="30" height="28" fill="#fff" opacity=".9"/><rect x="106" y="156" width="30" height="28" fill="#fff" opacity=".9"/><path d="M69 164h20M69 170h20M69 176h14M111 164h20M111 170h20M111 176h14" stroke="#9bb" stroke-width="2"/></g>`;
    const cap = `<g><polygon points="100,14 154,32 100,50 46,32" fill="#2d2d2d"/><rect x="74" y="34" width="52" height="16" fill="#2d2d2d"/><path d="M150 33 L150 58" stroke="#f2c94c" stroke-width="3"/><circle cx="150" cy="60" r="5" fill="#f2c94c"/></g>`;
    const crown = `<g><polygon points="62,40 72,10 88,30 100,4 112,30 128,10 138,40" fill="#f6c945" stroke="#d49b14" stroke-width="2"/><circle cx="100" cy="24" r="5" fill="#e0565b"/><circle cx="78" cy="30" r="3.5" fill="#5b8def"/><circle cx="122" cy="30" r="3.5" fill="#5b8def"/></g>`;
    const sparkle = `<g fill="#f6c945"><path d="M28 60 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z"/><path d="M168 96 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3z"/><path d="M160 30 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z"/></g>`;
    const cape = `<path d="M50 150 C 30 170, 26 190, 24 198 L176 198 C 174 190, 170 170, 150 150 Z" fill="#c0392b"/>`;
    const halo = `<circle cx="100" cy="110" r="96" fill="url(#lg)" />`;
    const props = { 1: sprout, 2: pencil, 3: book, 4: cap, 5: crown, 6: crown + sparkle }[level] || "";
    const hoodie = ["#7cb36b", "#5f9f72", "#3f7a4a", "#2f5938", "#6a2f93", "#d4a017"][level - 1] || "#3f7a4a";
    return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" aria-label="사승훈T ${level}단계">
      ${level === 6 ? `<defs><radialGradient id="lg"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></radialGradient></defs>${halo}${cape}` : ""}
      <ellipse cx="100" cy="192" rx="56" ry="6" fill="#000" opacity=".08"/>
      <path d="M46 196 C 46 150, 70 136, 100 136 C 130 136, 154 150, 154 196 Z" fill="${hoodie}"/>
      <path d="M86 140 L100 158 L114 140" fill="#fff" opacity=".9"/>
      <text x="100" y="184" text-anchor="middle" font-size="15" font-weight="900" fill="#fff" font-family="sans-serif">SSH</text>
      <circle cx="100" cy="92" r="50" fill="#ffe0c7"/>
      <path d="M50 88 C 48 52, 76 36, 102 38 C 132 38, 154 56, 150 90 C 144 74, 132 64, 116 62 C 104 72, 80 76, 62 72 C 56 78, 52 84, 50 88 Z" fill="#2b2420"/>
      <ellipse cx="80" cy="98" rx="6" ry="7.5" fill="#2b2420"/><ellipse cx="120" cy="98" rx="6" ry="7.5" fill="#2b2420"/>
      <circle cx="82" cy="95" r="2.2" fill="#fff"/><circle cx="122" cy="95" r="2.2" fill="#fff"/>
      <ellipse cx="68" cy="114" rx="9" ry="5.5" fill="#ffadad" opacity=".7"/><ellipse cx="132" cy="114" rx="9" ry="5.5" fill="#ffadad" opacity=".7"/>
      <path d="M88 116 Q100 128 112 116" stroke="#8a3b2e" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <circle cx="50" cy="96" r="8" fill="#ffd2b3"/><circle cx="150" cy="96" r="8" fill="#ffd2b3"/>
      ${props}</svg>`;
  };

  G.HOWTO = [
    ["quiz", "온라인 복습 QUIZ 완료", "홈페이지에서 복습 QUIZ를 끝까지 풀면"],
    ["homework", "숙제 완료", "숙제를 해 오면"],
    ["attendance", "지각 없이 출석", "수업에 지각하지 않으면"],
    ["praise", "수업 중 칭찬", "수업 시간에 사승훈T가 주는 칭찬 포도알"],
  ];

  G.reasonLabel = { quiz: "복습 QUIZ 완료", homework: "숙제 완료", attendance: "지각 없이 출석", praise: "수업 중 칭찬", adjust: "선생님 조정" };
})();
