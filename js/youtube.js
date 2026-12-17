// 유튜브 링크에서 영상 ID를 찾아 화면 안에서 재생할 수 있게 함
window.SSH_YT = {
  id(url) {
    try {
      const u = new URL(String(url).trim());
      if (u.hostname.includes("youtu.be")) return u.pathname.split("/")[1] || null;
      if (u.searchParams.get("v")) return u.searchParams.get("v");
      const m = u.pathname.match(/\/(shorts|live|embed)\/([\w-]{6,})/);
      return m ? m[2] : null;
    } catch (e) {
      return null;
    }
  },
  thumb(url) {
    const id = this.id(url);
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : "";
  },
  watch(url) {
    const id = this.id(url);
    return id ? `https://www.youtube.com/watch?v=${id}` : url;
  },
  // 유튜브 영상·숏츠 제목 가져오기 (실패하면 null)
  async title(url) {
    const id = this.id(url);
    if (!id) return null;
    const target = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
    const tries = [`https://www.youtube.com/oembed?url=${target}&format=json`, `https://noembed.com/embed?url=${target}`];
    for (const u of tries) {
      try {
        const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 6000);
        const r = await fetch(u, { signal: ctl.signal }); clearTimeout(tm);
        if (!r.ok) continue;
        const j = await r.json();
        if (j && j.title) return String(j.title).trim();
      } catch (e) { /* 다음 방법 시도 */ }
    }
    return null;
  },
  embed(url) {
    const id = this.id(url);
    return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
  },
};
