import { setWhitelist } from "../shared/storage.js";
import { state, getDatasetForTab, getVisibleUsers } from "./state.js";

export const els = {
  connectionBadge: document.getElementById("connectionBadge"),
  statFollowing: document.getElementById("statFollowing"),
  statFollowers: document.getElementById("statFollowers"),
  statNotBack: document.getElementById("statNotBack"),
  statFans: document.getElementById("statFans"),
  scanBtn: document.getElementById("scanBtn"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  exportJsonBtn: document.getElementById("exportJsonBtn"),
  statusBox: document.getElementById("statusBox"),
  tabButtons: document.querySelectorAll(".tab"),
  searchInput: document.getElementById("searchInput"),
  selectAllCheckbox: document.getElementById("selectAllCheckbox"),
  selectedCountEl: document.getElementById("selectedCount"),
  modeSelect: document.getElementById("modeSelect"),
  delaySelect: document.getElementById("delaySelect"),
  userList: document.getElementById("userList"),
  listToolbar: document.querySelector(".list-toolbar"),
  osintPanel: document.getElementById("osintPanel"),
  osintInput: document.getElementById("osintInput"),
  osintBtn: document.getElementById("osintBtn"),
  osintResult: document.getElementById("osintResult"),
  unfollowBtn: document.getElementById("unfollowBtn"),
  stopBtn: document.getElementById("stopBtn")
};

export function setStatus(message, isError = false) {
  if (!message) {
    els.statusBox.classList.add("hidden");
    return;
  }
  els.statusBox.textContent = message;
  els.statusBox.classList.toggle("error", isError);
  els.statusBox.classList.remove("hidden");
}

export function updateStats() {
  if (!state.scanResult) {
    els.statFollowing.textContent = "-";
    els.statFollowers.textContent = "-";
    els.statNotBack.textContent = "-";
    els.statFans.textContent = "-";
    els.exportCsvBtn.disabled = true;
    els.exportJsonBtn.disabled = true;
    return;
  }

  const notBackCount = (state.scanResult.notFollowingBack || []).filter(
    (u) => !state.whitelistMap[u.id]
  ).length;
  els.statFollowing.textContent = String(state.scanResult.followingCount);
  els.statFollowers.textContent = String(state.scanResult.followersCount);
  els.statNotBack.textContent = String(notBackCount);
  els.statFans.textContent = String((state.scanResult.fans || []).length);

  const hasExportable = getDatasetForTab(state.currentTab).length > 0;
  els.exportCsvBtn.disabled = !hasExportable;
  els.exportJsonBtn.disabled = !hasExportable;
}

export function updateSelectionUI() {
  const visible = getVisibleUsers(els.searchInput.value);
  const visibleSelected = visible.filter((u) => state.selectedIds.has(u.id)).length;
  const canUnfollow = state.currentTab === "not_back" || state.currentTab === "mutuals";
  els.selectedCountEl.textContent = String(state.selectedIds.size);
  els.unfollowBtn.textContent = `Unfollow Terpilih (${state.selectedIds.size})`;
  els.unfollowBtn.disabled = state.selectedIds.size === 0 || !canUnfollow;
  els.selectAllCheckbox.checked = visible.length > 0 && visibleSelected === visible.length;
}

export function renderList() {
  const users = getVisibleUsers(els.searchInput.value);
  els.userList.innerHTML = "";

  if (users.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = state.scanResult
      ? "Tidak ada akun pada daftar ini."
      : "Buka instagram.com lalu klik Scan Akun.";
    els.userList.appendChild(empty);
    updateSelectionUI();
    return;
  }

  const canSelect = state.currentTab === "not_back" || state.currentTab === "mutuals";

  for (const user of users) {
    const li = document.createElement("li");
    li.className = "user-item";

    if (canSelect) {
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = state.selectedIds.has(user.id);
      cb.addEventListener("change", () => {
        if (cb.checked) state.selectedIds.add(user.id);
        else state.selectedIds.delete(user.id);
        updateSelectionUI();
      });
      li.appendChild(cb);
    }

    const avatar = document.createElement("img");
    avatar.className = "user-avatar";
    avatar.src = user.profile_pic_url || "";
    avatar.alt = user.username;
    avatar.onerror = () => {
      avatar.style.visibility = "hidden";
    };
    li.appendChild(avatar);

    const info = document.createElement("div");
    info.className = "user-info";

    const link = document.createElement("a");
    link.className = "user-username";
    link.href = `https://www.instagram.com/${user.username}/`;
    link.target = "_blank";
    link.textContent = `@${user.username}`;
    info.appendChild(link);

    if (user.full_name) {
      const name = document.createElement("span");
      name.className = "user-fullname";
      name.textContent = user.full_name;
      info.appendChild(name);
    }

    li.appendChild(info);

    const wlBtn = document.createElement("button");
    wlBtn.className = `whitelist-btn ${state.whitelistMap[user.id] ? "active" : ""}`;
    wlBtn.textContent = state.whitelistMap[user.id] ? "Di-whitelist" : "Whitelist";
    wlBtn.addEventListener("click", async () => {
      if (state.whitelistMap[user.id]) {
        delete state.whitelistMap[user.id];
      } else {
        state.whitelistMap[user.id] = user;
        state.selectedIds.delete(user.id);
      }
      await setWhitelist(state.whitelistMap);
      updateStats();
      renderList();
    });
    li.appendChild(wlBtn);

    els.userList.appendChild(li);
  }

  updateSelectionUI();
}

export function renderOsintProfile(p) {
  els.osintResult.innerHTML = "";

  const header = document.createElement("div");
  header.className = "osint-header";
  header.innerHTML = `
    <img class="user-avatar" src="${p.profile_pic_url}" alt="${p.username}" />
    <div class="user-info">
      <a class="user-username" href="https://www.instagram.com/${p.username}/" target="_blank">@${p.username}</a>
      <span class="user-fullname">${p.full_name || "-"} (ID: ${p.id})</span>
    </div>
  `;

  const meta = document.createElement("div");
  meta.className = "osint-meta";
  meta.innerHTML = `
    <div><strong>${p.posts}</strong><span class="stat-label">Posts</span></div>
    <div><strong>${p.followers}</strong><span class="stat-label">Followers</span></div>
    <div><strong>${p.following}</strong><span class="stat-label">Following</span></div>
  `;

  const tags = document.createElement("div");
  tags.className = "osint-tags";
  tags.innerHTML = `
    <span class="osint-tag">${p.is_private ? "Private" : "Public"}</span>
    ${p.is_verified ? '<span class="osint-tag">Verified</span>' : ""}
    ${p.is_business ? `<span class="osint-tag">${p.category || "Business"}</span>` : ""}
  `;

  const bio = document.createElement("div");
  bio.className = "osint-bio";
  bio.textContent = p.biography || "(Tidak ada bio)";

  const dorkBox = document.createElement("div");
  dorkBox.className = "osint-dork";
  const qMention = encodeURIComponent(`site:instagram.com "@${p.username}"`);
  const dorkLinks = [
    { label: "Mention di IG", url: `https://www.google.com/search?q=${qMention}` },
    {
      label: "Arsip IG (Wayback)",
      url: `https://web.archive.org/web/*/instagram.com/${encodeURIComponent(p.username)}*`
    }
  ];
  if (p.full_name) {
    const qName = encodeURIComponent(`site:instagram.com "${p.full_name}"`);
    dorkLinks.splice(1, 0, {
      label: "Nama di IG",
      url: `https://www.google.com/search?q=${qName}`
    });
  }

  dorkBox.innerHTML = `<span class="stat-label" style="text-align:left;margin-top:8px;">Jejak di Instagram:</span>`;
  const linkWrap = document.createElement("div");
  linkWrap.className = "osint-tags";
  for (const item of dorkLinks) {
    const a = document.createElement("a");
    a.className = "osint-dork-link";
    a.href = item.url;
    a.target = "_blank";
    a.textContent = item.label;
    linkWrap.appendChild(a);
  }
  dorkBox.appendChild(linkWrap);

  els.osintResult.appendChild(header);
  els.osintResult.appendChild(meta);
  els.osintResult.appendChild(tags);
  els.osintResult.appendChild(bio);
  els.osintResult.appendChild(dorkBox);
}
