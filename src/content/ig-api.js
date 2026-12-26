window.IGFM = window.IGFM || {};

(() => {
  const IG_APP_ID = "936619743392459";

  function getCookie(name) {
    const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
    return match ? decodeURIComponent(match[2]) : null;
  }

  function getAuthInfo() {
    const userId = getCookie("ds_user_id");
    const csrfToken = getCookie("csrftoken");
    return { userId, csrfToken, isLoggedIn: Boolean(userId && csrfToken) };
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function randomDelay(minMs, maxMs) {
    return Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  }

  async function igFetch(url, options = {}) {
    const { csrfToken } = getAuthInfo();
    const headers = {
      "x-ig-app-id": IG_APP_ID,
      "x-csrftoken": csrfToken || "",
      "x-requested-with": "XMLHttpRequest",
      ...(options.headers || {})
    };

    const response = await fetch(url, {
      ...options,
      headers,
      credentials: "include"
    });

    if (response.status === 429) {
      throw new Error("RATE_LIMIT: Terlalu banyak permintaan. Istirahat sejenak sebelum mencoba lagi.");
    }

    if (!response.ok) {
      throw new Error(`HTTP_${response.status}: Gagal menghubungi Instagram.`);
    }

    return response.json();
  }

  async function fetchAllConnections(userId, type, onProgress) {
    const users = [];
    let nextMaxId = "";
    let hasMore = true;

    while (hasMore) {
      const query = new URLSearchParams({ count: "50" });
      if (nextMaxId) query.set("max_id", nextMaxId);

      const url = `https://www.instagram.com/api/v1/friendships/${userId}/${type}/?${query.toString()}`;
      const data = await igFetch(url);

      if (Array.isArray(data.users)) {
        for (const u of data.users) {
          users.push({
            id: String(u.pk || u.id),
            username: u.username,
            full_name: u.full_name || "",
            profile_pic_url: u.profile_pic_url || "",
            is_verified: Boolean(u.is_verified)
          });
        }
      }

      if (onProgress) onProgress(users.length);

      if (data.next_max_id) {
        nextMaxId = data.next_max_id;
        await sleep(randomDelay(1200, 2400));
      } else {
        hasMore = false;
      }
    }

    return users;
  }

  async function unfollowById(targetId) {
    return igFetch(`https://www.instagram.com/api/v1/friendships/destroy/${targetId}/`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded"
      }
    });
  }

  async function fetchUserProfile(username) {
    const clean = username.replace(/^@/, "").trim();
    if (!clean) throw new Error("Username tidak boleh kosong.");
    const data = await igFetch(
      `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(clean)}`
    );
    const u = data?.data?.user;
    if (!u) throw new Error("Profil tidak ditemukan.");
    return {
      id: u.id,
      username: u.username,
      full_name: u.full_name || "",
      biography: u.biography || "",
      external_url: u.external_url || "",
      followers: u.edge_followed_by?.count ?? 0,
      following: u.edge_follow?.count ?? 0,
      posts: u.edge_owner_to_timeline_media?.count ?? 0,
      is_private: Boolean(u.is_private),
      is_verified: Boolean(u.is_verified),
      is_business: Boolean(u.is_business_account),
      category: u.category_name || "",
      profile_pic_url: u.profile_pic_url_hd || u.profile_pic_url || ""
    };
  }

  window.IGFM.api = {
    getAuthInfo,
    sleep,
    randomDelay,
    fetchAllConnections,
    unfollowById,
    fetchUserProfile
  };
})();
