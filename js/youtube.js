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
  embed(url) {
    const id = this.id(url);
    return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
  },
};
