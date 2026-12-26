(() => {
  const { getAuthInfo, sleep, randomDelay, fetchAllConnections, unfollowById, fetchUserProfile } =
    window.IGFM.api;
  const { runDomUnfollow } = window.IGFM.domUnfollow;

  let isScanning = false;
  let isUnfollowing = false;
  let stopRequested = false;

  function sendStatus(payload) {
    chrome.runtime.sendMessage({ type: "IG_STATUS_UPDATE", ...payload }).catch(() => {});
  }

  async function removeUserFromStoredScan(predicate) {
    const stored = await chrome.storage.local.get(["igScanResult"]);
    if (!stored.igScanResult) return null;

    let removedUser = null;
    const filterOut = (list = []) =>
      list.filter((u) => {
        if (predicate(u)) {
          removedUser = u;
          return false;
        }
        return true;
      });

    stored.igScanResult.notFollowingBack = filterOut(stored.igScanResult.notFollowingBack);
    stored.igScanResult.following = filterOut(stored.igScanResult.following);
    stored.igScanResult.mutuals = filterOut(stored.igScanResult.mutuals);
    stored.igScanResult.followingCount = Math.max(0, stored.igScanResult.followingCount - 1);

    await chrome.storage.local.set({ igScanResult: stored.igScanResult });
    return removedUser;
  }

  async function handleScan() {
    if (isScanning) return { ok: false, error: "Scan sedang berjalan." };
    const auth = getAuthInfo();
    if (!auth.isLoggedIn) {
      return { ok: false, error: "Kamu belum login ke Instagram." };
    }

    isScanning = true;
    try {
      sendStatus({ phase: "scanning", message: "Mengambil daftar Following..." });
      const following = await fetchAllConnections(auth.userId, "following", (count) => {
        sendStatus({ phase: "scanning", message: `Mengambil Following: ${count} akun...` });
      });

      sendStatus({ phase: "scanning", message: "Mengambil daftar Followers..." });
      const followers = await fetchAllConnections(auth.userId, "followers", (count) => {
        sendStatus({ phase: "scanning", message: `Mengambil Followers: ${count} akun...` });
      });

      const followerIds = new Set(followers.map((u) => u.id));
      const followingIds = new Set(following.map((u) => u.id));

      const notFollowingBack = following.filter((u) => !followerIds.has(u.id));
      const fans = followers.filter((u) => !followingIds.has(u.id));
      const mutuals = following.filter((u) => followerIds.has(u.id));

      const scanResult = {
        userId: auth.userId,
        followingCount: following.length,
        followersCount: followers.length,
        following,
        followers,
        notFollowingBack,
        fans,
        mutuals,
        scannedAt: Date.now()
      };

      await chrome.storage.local.set({ igScanResult: scanResult });
      sendStatus({ phase: "scan_done", scanResult });
      return { ok: true, scanResult };
    } catch (err) {
      sendStatus({ phase: "error", message: err.message });
      return { ok: false, error: err.message };
    } finally {
      isScanning = false;
    }
  }

  async function handleUnfollowBatch(userIds, delayMode = "safe", unfollowMode = "api", usernames = []) {
    if (isUnfollowing) return { ok: false, error: "Proses unfollow sedang berjalan." };
    const auth = getAuthInfo();
    if (!auth.isLoggedIn) {
      return { ok: false, error: "Kamu belum login ke Instagram." };
    }

    isUnfollowing = true;
    stopRequested = false;

    try {
      if (unfollowMode === "dom") {
        const successCount = await runDomUnfollow({
          usernames,
          delayMode,
          shouldStop: () => stopRequested,
          sendStatus,
          onUnfollowed: async (uname, current, total) => {
            const removed = await removeUserFromStoredScan(
              (u) => u.username.toLowerCase() === uname
            );
            sendStatus({
              phase: "unfollowed_one",
              userId: removed?.id || null,
              message: `Unfollow @${uname} (${current}/${total})`
            });
          }
        });
        return { ok: true, successCount };
      }

      const [minDelay, maxDelay] = delayMode === "normal" ? [5000, 9000] : [8000, 15000];
      let successCount = 0;

      for (let i = 0; i < userIds.length; i++) {
        if (stopRequested) {
          sendStatus({
            phase: "unfollow_stopped",
            message: `Dihentikan. Berhasil unfollow ${successCount} dari ${userIds.length} akun.`
          });
          break;
        }

        const targetId = userIds[i];
        sendStatus({
          phase: "unfollowing",
          current: i + 1,
          total: userIds.length,
          message: `Unfollow (${i + 1}/${userIds.length})...`
        });

        await unfollowById(targetId);
        successCount++;

        await removeUserFromStoredScan((u) => u.id === targetId);
        sendStatus({
          phase: "unfollowed_one",
          userId: targetId,
          current: i + 1,
          total: userIds.length
        });

        if (i < userIds.length - 1 && !stopRequested) {
          const waitMs = randomDelay(minDelay, maxDelay);
          sendStatus({
            phase: "waiting",
            message: `Jeda aman ${Math.round(waitMs / 1000)} detik sebelum lanjut...`
          });
          await sleep(waitMs);
        }
      }

      if (!stopRequested) {
        sendStatus({
          phase: "unfollow_done",
          message: `Selesai! Berhasil unfollow ${successCount} akun.`
        });
      }

      return { ok: true, successCount };
    } catch (err) {
      sendStatus({ phase: "error", message: err.message });
      return { ok: false, error: err.message };
    } finally {
      isUnfollowing = false;
      stopRequested = false;
    }
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === "PING") {
      sendResponse({ ok: true, auth: getAuthInfo(), isScanning, isUnfollowing });
      return false;
    }
    if (msg.type === "SCAN") {
      handleScan().then(sendResponse);
      return true;
    }
    if (msg.type === "UNFOLLOW_BATCH") {
      handleUnfollowBatch(
        msg.userIds || [],
        msg.delayMode || "safe",
        msg.unfollowMode || "api",
        msg.usernames || []
      ).then(sendResponse);
      return true;
    }
    if (msg.type === "STOP_UNFOLLOW") {
      stopRequested = true;
      sendResponse({ ok: true });
      return false;
    }
    if (msg.type === "GET_PROFILE") {
      fetchUserProfile(msg.username || "")
        .then((profile) => sendResponse({ ok: true, profile }))
        .catch((err) => sendResponse({ ok: false, error: err.message }));
      return true;
    }
    return false;
  });
})();
