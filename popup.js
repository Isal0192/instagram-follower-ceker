import { getScanResult, getWhitelist } from "./src/shared/storage.js";
import { exportAsCSV, exportAsJSON } from "./src/shared/export.js";
import { state, getDatasetForTab, getVisibleUsers } from "./src/popup/state.js";
import { els, setStatus, updateStats, renderList, renderOsintProfile } from "./src/popup/ui.js";

async function init() {
  state.scanResult = await getScanResult();
  state.whitelistMap = await getWhitelist();

  updateStats();
  renderList();

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url || !tab.url.startsWith("https://www.instagram.com/")) {
    els.connectionBadge.textContent = "Buka Instagram";
    els.connectionBadge.className = "badge badge-warn";
    els.scanBtn.disabled = true;
    return;
  }

  state.activeTabId = tab.id;
  try {
    const res = await chrome.tabs.sendMessage(state.activeTabId, { type: "PING" });
    if (res?.auth?.isLoggedIn) {
      els.connectionBadge.textContent = "Terhubung";
      els.connectionBadge.className = "badge badge-ok";
    } else {
      els.connectionBadge.textContent = "Belum Login";
      els.connectionBadge.className = "badge badge-warn";
      els.scanBtn.disabled = true;
    }
  } catch {
    els.connectionBadge.textContent = "Refresh Tab";
    els.connectionBadge.className = "badge badge-warn";
    els.scanBtn.disabled = true;
  }
}

els.scanBtn.addEventListener("click", async () => {
  if (!state.activeTabId) return;
  els.scanBtn.disabled = true;
  setStatus("Memulai scan...");
  const res = await chrome.tabs.sendMessage(state.activeTabId, { type: "SCAN" });
  els.scanBtn.disabled = false;
  if (res?.ok) {
    state.scanResult = res.scanResult;
    state.selectedIds.clear();
    setStatus("Scan selesai!");
    updateStats();
    renderList();
  } else {
    setStatus(res?.error || "Gagal melakukan scan.", true);
  }
});

els.unfollowBtn.addEventListener("click", async () => {
  if (!state.activeTabId || state.selectedIds.size === 0) return;
  const ids = Array.from(state.selectedIds);
  const usernames = getDatasetForTab(state.currentTab)
    .filter((u) => state.selectedIds.has(u.id))
    .map((u) => u.username);

  els.unfollowBtn.disabled = true;
  els.scanBtn.disabled = true;
  els.stopBtn.classList.remove("hidden");

  const res = await chrome.tabs.sendMessage(state.activeTabId, {
    type: "UNFOLLOW_BATCH",
    userIds: ids,
    usernames,
    unfollowMode: els.modeSelect.value,
    delayMode: els.delaySelect.value
  });

  els.stopBtn.classList.add("hidden");
  els.scanBtn.disabled = false;
  if (!res?.ok) {
    setStatus(res?.error || "Proses unfollow terhenti.", true);
  }
});

els.stopBtn.addEventListener("click", async () => {
  if (!state.activeTabId) return;
  await chrome.tabs.sendMessage(state.activeTabId, { type: "STOP_UNFOLLOW" });
  setStatus("Menghentikan proses unfollow...");
});

els.selectAllCheckbox.addEventListener("change", () => {
  const visible = getVisibleUsers(els.searchInput.value);
  if (els.selectAllCheckbox.checked) {
    visible.forEach((u) => state.selectedIds.add(u.id));
  } else {
    visible.forEach((u) => state.selectedIds.delete(u.id));
  }
  renderList();
});

els.searchInput.addEventListener("input", renderList);

els.tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    els.tabButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.currentTab = btn.dataset.tab;
    state.selectedIds.clear();

    const isOsint = state.currentTab === "osint";
    els.userList.classList.toggle("hidden", isOsint);
    els.listToolbar.classList.toggle("hidden", isOsint);
    els.searchInput.classList.toggle("hidden", isOsint);
    els.osintPanel.classList.toggle("hidden", !isOsint);

    updateStats();
    if (!isOsint) renderList();
  });
});

els.osintBtn.addEventListener("click", async () => {
  if (!state.activeTabId) return;
  const username = els.osintInput.value.trim();
  if (!username) return;

  els.osintBtn.disabled = true;
  els.osintResult.textContent = "Mengambil data profil...";
  const res = await chrome.tabs.sendMessage(state.activeTabId, { type: "GET_PROFILE", username });
  els.osintBtn.disabled = false;

  if (!res?.ok) {
    els.osintResult.textContent = res?.error || "Gagal mengambil profil.";
    return;
  }
  renderOsintProfile(res.profile);
});

els.exportCsvBtn.addEventListener("click", () => {
  exportAsCSV(getDatasetForTab(state.currentTab), `ig-${state.currentTab}.csv`);
});

els.exportJsonBtn.addEventListener("click", () => {
  exportAsJSON(getDatasetForTab(state.currentTab), `ig-${state.currentTab}.json`);
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type !== "IG_STATUS_UPDATE") return;
  if (msg.message) setStatus(msg.message, msg.phase === "error");

  if (msg.phase === "unfollowed_one" && state.scanResult && msg.userId) {
    state.selectedIds.delete(msg.userId);
    state.scanResult.notFollowingBack = (state.scanResult.notFollowingBack || []).filter(
      (u) => u.id !== msg.userId
    );
    state.scanResult.mutuals = (state.scanResult.mutuals || []).filter((u) => u.id !== msg.userId);
    state.scanResult.followingCount = Math.max(0, state.scanResult.followingCount - 1);
    updateStats();
    renderList();
  }
});

init();
