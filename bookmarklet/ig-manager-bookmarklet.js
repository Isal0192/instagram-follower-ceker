(() => {
  if (document.getElementById("igfm-overlay")) {
    document.getElementById("igfm-overlay").remove();
    return;
  }

  const IG_APP_ID = "936619743392459";
  const getCookie = (n) => {
    const m = document.cookie.match(new RegExp("(^| )" + n + "=([^;]+)"));
    return m ? decodeURIComponent(m[2]) : null;
  };
  const userId = getCookie("ds_user_id");
  const csrf = getCookie("csrftoken");
  if (!userId || !csrf) {
    alert("Pastikan kamu sudah login di instagram.com!");
    return;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

  async function igFetch(url, opts = {}) {
    const res = await fetch(url, {
      ...opts,
      credentials: "include",
      headers: {
        "x-ig-app-id": IG_APP_ID,
        "x-csrftoken": csrf,
        "x-requested-with": "XMLHttpRequest",
        ...(opts.headers || {})
      }
    });
    if (res.status === 429) throw new Error("Rate limit (429). Istirahat dulu.");
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }

  async function fetchAll(type, onProg) {
    const list = [];
    let maxId = "";
    do {
      const q = new URLSearchParams({ count: "50" });
      if (maxId) q.set("max_id", maxId);
      const d = await igFetch(`/api/v1/friendships/${userId}/${type}/?${q}`);
      if (Array.isArray(d.users)) {
        d.users.forEach((u) =>
          list.push({ id: String(u.pk || u.id), username: u.username, full_name: u.full_name || "" })
        );
      }
      onProg(list.length);
      maxId = d.next_max_id || "";
      if (maxId) await sleep(rand(1200, 2200));
    } while (maxId);
    return list;
  }

  const root = document.createElement("div");
  root.id = "igfm-overlay";
  root.style.cssText =
    "position:fixed;inset:0;z-index:999999;background:rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;font-family:sans-serif;padding:12px;";
  root.innerHTML = `
    <div style="background:#111827;color:#f3f4f6;width:100%;max-width:420px;max-height:88vh;border-radius:12px;border:1px solid #374151;display:flex;flex-direction:column;padding:14px;gap:10px;font-size:13px;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="font-size:15px;">IG Follower Manager</strong>
        <button id="igfm-close" style="background:#374151;color:#fff;border:none;border-radius:6px;padding:4px 10px;cursor:pointer;">Tutup</button>
      </div>
      <div style="display:flex;gap:8px;">
        <button id="igfm-scan" style="flex:1;background:#e1306c;color:#fff;border:none;border-radius:8px;padding:9px;font-weight:600;cursor:pointer;">Scan Akun</button>
        <button id="igfm-csv" disabled style="background:#1f2937;color:#fff;border:1px solid #374151;border-radius:8px;padding:9px 12px;cursor:pointer;">CSV</button>
      </div>
      <div id="igfm-status" style="font-size:12px;color:#9ca3af;">Siap. Klik Scan Akun.</div>
      <div style="display:flex;gap:6px;">
        <button class="igfm-tab" data-t="not_back" style="flex:1;padding:6px;border-radius:6px;border:none;background:#374151;color:#fff;font-weight:600;">Gak Folback</button>
        <button class="igfm-tab" data-t="fans" style="flex:1;padding:6px;border-radius:6px;border:none;background:#1f2937;color:#9ca3af;">Fans</button>
        <button class="igfm-tab" data-t="osint" style="flex:1;padding:6px;border-radius:6px;border:none;background:#1f2937;color:#9ca3af;">OSINT</button>
      </div>
      <div id="igfm-osint" style="display:none;flex-direction:column;gap:8px;">
        <div style="display:flex;gap:6px;">
          <input id="igfm-osint-in" placeholder="Username (tanpa @)..." style="flex:1;padding:8px;border-radius:6px;border:1px solid #374151;background:#1f2937;color:#fff;" />
          <button id="igfm-osint-btn" style="background:#e1306c;color:#fff;border:none;border-radius:6px;padding:8px 12px;">Cek</button>
        </div>
        <div id="igfm-osint-out" style="background:#1f2937;padding:10px;border-radius:8px;font-size:12px;"></div>
      </div>
      <div id="igfm-list-wrap" style="display:flex;flex-direction:column;gap:8px;flex:1;min-height:0;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <label><input type="checkbox" id="igfm-all" /> Pilih semua (<span id="igfm-cnt">0</span>)</label>
          <input id="igfm-q" placeholder="Cari..." style="width:140px;padding:4px 8px;border-radius:6px;border:1px solid #374151;background:#1f2937;color:#fff;" />
        </div>
        <ul id="igfm-list" style="list-style:none;margin:0;padding:0;overflow-y:auto;flex:1;border:1px solid #374151;border-radius:8px;max-height:240px;"></ul>
        <div style="display:flex;gap:8px;">
          <button id="igfm-unf" disabled style="flex:1;background:#ef4444;color:#fff;border:none;border-radius:8px;padding:9px;font-weight:600;">Unfollow Terpilih (0)</button>
          <button id="igfm-stop" style="display:none;background:#374151;color:#fff;border:none;border-radius:8px;padding:9px 14px;">Stop</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);

  let data = { not_back: [], fans: [] };
  let tab = "not_back";
  let sel = new Set();
  let stop = false;

  const $ = (id) => document.getElementById(id);
  const render = () => {
    const q = $("igfm-q").value.trim().toLowerCase();
    const items = (data[tab] || []).filter(
      (u) => !q || u.username.toLowerCase().includes(q) || u.full_name.toLowerCase().includes(q)
    );
    const ul = $("igfm-list");
    ul.innerHTML = "";
    items.forEach((u) => {
      const li = document.createElement("li");
      li.style.cssText = "display:flex;align-items:center;gap:8px;padding:8px;border-bottom:1px solid #1f2937;";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = sel.has(u.id);
      cb.onchange = () => {
        cb.checked ? sel.add(u.id) : sel.delete(u.id);
        $("igfm-cnt").textContent = sel.size;
        $("igfm-unf").textContent = `Unfollow Terpilih (${sel.size})`;
        $("igfm-unf").disabled = sel.size === 0 || tab !== "not_back";
      };
      li.appendChild(cb);
      const span = document.createElement("span");
      span.textContent = `@${u.username}${u.full_name ? " - " + u.full_name : ""}`;
      li.appendChild(span);
      ul.appendChild(li);
    });
    $("igfm-cnt").textContent = sel.size;
    $("igfm-unf").textContent = `Unfollow Terpilih (${sel.size})`;
    $("igfm-unf").disabled = sel.size === 0 || tab !== "not_back";
  };

  $("igfm-close").onclick = () => root.remove();
  $("igfm-q").oninput = render;
  $("igfm-all").onchange = (e) => {
    const items = data[tab] || [];
    e.target.checked ? items.forEach((u) => sel.add(u.id)) : sel.clear();
    render();
  };

  document.querySelectorAll(".igfm-tab").forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll(".igfm-tab").forEach((x) => {
        x.style.background = "#1f2937";
        x.style.color = "#9ca3af";
      });
      b.style.background = "#374151";
      b.style.color = "#fff";
      tab = b.dataset.t;
      sel.clear();
      $("igfm-osint").style.display = tab === "osint" ? "flex" : "none";
      $("igfm-list-wrap").style.display = tab === "osint" ? "none" : "flex";
      if (tab !== "osint") render();
    };
  });

  $("igfm-scan").onclick = async () => {
    $("igfm-scan").disabled = true;
    try {
      $("igfm-status").textContent = "Mengambil Following...";
      const following = await fetchAll("following", (n) => ($("igfm-status").textContent = `Following: ${n}...`));
      $("igfm-status").textContent = "Mengambil Followers...";
      const followers = await fetchAll("followers", (n) => ($("igfm-status").textContent = `Followers: ${n}...`));
      const fIds = new Set(followers.map((u) => u.id));
      const flIds = new Set(following.map((u) => u.id));
      data.not_back = following.filter((u) => !fIds.has(u.id));
      data.fans = followers.filter((u) => !flIds.has(u.id));
      $("igfm-status").textContent = `Selesai! Gak folback: ${data.not_back.length}, Fans: ${data.fans.length}`;
      $("igfm-csv").disabled = false;
      render();
    } catch (e) {
      $("igfm-status").textContent = "Error: " + e.message;
    } finally {
      $("igfm-scan").disabled = false;
    }
  };

  $("igfm-unf").onclick = async () => {
    const ids = Array.from(sel);
    stop = false;
    $("igfm-unf").disabled = true;
    $("igfm-stop").style.display = "block";
    for (let i = 0; i < ids.length; i++) {
      if (stop) break;
      $("igfm-status").textContent = `Unfollow ${i + 1}/${ids.length}...`;
      await igFetch(`/api/v1/friendships/destroy/${ids[i]}/`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" }
      });
      sel.delete(ids[i]);
      data.not_back = data.not_back.filter((u) => u.id !== ids[i]);
      render();
      if (i < ids.length - 1 && !stop) await sleep(rand(7000, 14000));
    }
    $("igfm-stop").style.display = "none";
    $("igfm-status").textContent = stop ? "Dihentikan." : "Unfollow selesai!";
  };
  $("igfm-stop").onclick = () => (stop = true);

  $("igfm-csv").onclick = () => {
    const rows = (data[tab] || []).map((u) => `${u.id},${u.username},"${u.full_name.replace(/"/g, '""')}"`);
    const blob = new Blob([["id,username,full_name", ...rows].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ig-${tab}.csv`;
    a.click();
  };

  $("igfm-osint-btn").onclick = async () => {
    const uname = $("igfm-osint-in").value.trim().replace(/^@/, "");
    if (!uname) return;
    $("igfm-osint-out").textContent = "Mencari...";
    try {
      const d = await igFetch(`/api/v1/users/web_profile_info/?username=${encodeURIComponent(uname)}`);
      const u = d?.data?.user;
      if (!u) throw new Error("Tidak ditemukan");
      $("igfm-osint-out").innerHTML = `
        <strong>@${u.username}</strong> (${u.full_name || "-"})<br/>
        ID: ${u.id} | ${u.is_private ? "Private" : "Public"}<br/>
        Posts: ${u.edge_owner_to_timeline_media?.count ?? 0} | Followers: ${u.edge_followed_by?.count ?? 0} | Following: ${u.edge_follow?.count ?? 0}<br/>
        <div style="margin-top:6px;color:#9ca3af;">${u.biography || "(Tidak ada bio)"}</div>
      `;
    } catch (e) {
      $("igfm-osint-out").textContent = "Error: " + e.message;
    }
  };
})();
