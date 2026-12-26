export const state = {
  activeTabId: null,
  currentTab: "not_back", // "not_back" | "fans" | "mutuals" | "whitelist" | "osint"
  scanResult: null,
  whitelistMap: {},
  selectedIds: new Set()
};

export function getDatasetForTab(tab = state.currentTab) {
  if (tab === "whitelist") return Object.values(state.whitelistMap);
  if (!state.scanResult) return [];
  if (tab === "not_back") {
    return (state.scanResult.notFollowingBack || []).filter((u) => !state.whitelistMap[u.id]);
  }
  if (tab === "fans") return state.scanResult.fans || [];
  if (tab === "mutuals") return state.scanResult.mutuals || [];
  return [];
}

export function getVisibleUsers(query = "") {
  const q = query.trim().toLowerCase();
  const source = getDatasetForTab(state.currentTab);
  if (!q) return source;
  return source.filter(
    (u) =>
      u.username.toLowerCase().includes(q) ||
      (u.full_name && u.full_name.toLowerCase().includes(q))
  );
}
