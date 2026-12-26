window.IGFM = window.IGFM || {};

(() => {
  const { sleep, randomDelay } = window.IGFM.api;

  function getScrollableContainer() {
    const divs = Array.from(document.querySelectorAll("div"));
    return (
      divs.find((el) => {
        const style = window.getComputedStyle(el);
        return (
          (style.overflowY === "auto" || style.overflowY === "scroll") &&
          el.scrollHeight > el.clientHeight + 50
        );
      }) ||
      document.scrollingElement ||
      document.documentElement
    );
  }

  async function runDomUnfollow({ usernames, delayMode, shouldStop, onUnfollowed, sendStatus }) {
    const targets = new Set(usernames.map((u) => u.toLowerCase()));
    const checked = new Set();
    let unfollowed = 0;
    let idleRounds = 0;
    const [minDelay, maxDelay] = delayMode === "normal" ? [3000, 5000] : [6000, 12000];

    const initialScroller = getScrollableContainer();
    initialScroller.scrollTop = 0;
    window.scrollTo(0, 0);
    await sleep(1200);

    sendStatus({ phase: "unfollowing", message: "Mencari & unfollow via daftar Following..." });

    while (idleRounds < 6 && unfollowed < targets.size) {
      if (shouldStop()) {
        sendStatus({
          phase: "unfollow_stopped",
          message: `Dihentikan. Berhasil unfollow ${unfollowed} akun.`
        });
        break;
      }

      const links = Array.from(document.querySelectorAll('a[href^="/"]'));
      let foundNewInView = false;

      for (const link of links) {
        if (shouldStop() || unfollowed >= targets.size) break;
        const href = link.getAttribute("href");
        if (!href) continue;
        const parts = href.split("/").filter(Boolean);
        if (parts.length !== 1) continue;

        const uname = parts[0].toLowerCase();
        if (checked.has(uname)) continue;
        checked.add(uname);
        foundNewInView = true;

        if (targets.has(uname)) {
          let container = link.parentElement;
          let btn = null;

          for (let step = 0; step < 8 && container; step++) {
            const candidates = Array.from(
              container.querySelectorAll('button, div[role="button"], span, div')
            ).filter((el) => {
              const txt = (el.innerText || "").trim();
              return (
                /^(Following|Mengikuti|Diikuti|Requested|Diminta)$/i.test(txt) &&
                el.children.length <= 2
              );
            });
            if (candidates.length > 0) {
              btn = candidates[candidates.length - 1];
              break;
            }
            container = container.parentElement;
          }

          if (btn) {
            btn.scrollIntoView({ block: "center" });
            await sleep(500);
            btn.click();
            await sleep(1200);

            const confirmBtn = Array.from(
              document.querySelectorAll('button, div[role="button"], span, div')
            ).find((b) => {
              const txt = (b.innerText || "").trim();
              return (
                /^(Unfollow|Berhenti mengikuti|Batal mengikuti)$/i.test(txt) &&
                b.children.length <= 1
              );
            });

            if (confirmBtn) {
              confirmBtn.click();
              unfollowed++;
              await onUnfollowed(uname, unfollowed, targets.size);

              if (unfollowed < targets.size && !shouldStop()) {
                await sleep(randomDelay(minDelay, maxDelay));
              }
            }
          }
        }
      }

      const scroller = getScrollableContainer();
      const beforeScroll = scroller.scrollTop;
      scroller.scrollTop += 550;
      window.scrollBy(0, 550);
      await sleep(1800);
      const afterScroll = scroller.scrollTop;

      if (!foundNewInView && afterScroll === beforeScroll) {
        idleRounds++;
      } else {
        idleRounds = 0;
      }
    }

    if (!shouldStop()) {
      sendStatus({
        phase: "unfollow_done",
        message: `Selesai! Berhasil unfollow ${unfollowed} akun (Mode DOM).`
      });
    }

    return unfollowed;
  }

  window.IGFM.domUnfollow = { runDomUnfollow };
})();
