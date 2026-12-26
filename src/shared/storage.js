const KEYS = {
  SCAN_RESULT: "igScanResult",
  WHITELIST: "igWhitelist",
  HISTORY: "igActionHistory"
};

export async function getScanResult() {
  const res = await chrome.storage.local.get([KEYS.SCAN_RESULT]);
  return res[KEYS.SCAN_RESULT] || null;
}

export async function setScanResult(scanResult) {
  await chrome.storage.local.set({ [KEYS.SCAN_RESULT]: scanResult });
}

export async function getWhitelist() {
  const res = await chrome.storage.local.get([KEYS.WHITELIST]);
  return res[KEYS.WHITELIST] || {};
}

export async function setWhitelist(whitelistMap) {
  await chrome.storage.local.set({ [KEYS.WHITELIST]: whitelistMap });
}

export async function getHistory() {
  const res = await chrome.storage.local.get([KEYS.HISTORY]);
  return res[KEYS.HISTORY] || [];
}

export async function appendHistory(entry) {
  const history = await getHistory();
  history.unshift({ ...entry, timestamp: Date.now() });
  await chrome.storage.local.set({ [KEYS.HISTORY]: history.slice(0, 100) });
}
