function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAsCSV(users, filename = "ig-export.csv") {
  const header = "id,username,full_name,is_verified,profile_url";
  const rows = users.map((u) => {
    const safeName = (u.full_name || "").replace(/"/g, '""');
    return `${u.id},${u.username},"${safeName}",${Boolean(u.is_verified)},https://www.instagram.com/${u.username}/`;
  });
  const csv = [header, ...rows].join("\n");
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), filename);
}

export function exportAsJSON(data, filename = "ig-export.json") {
  const json = JSON.stringify(data, null, 2);
  downloadBlob(new Blob([json], { type: "application/json;charset=utf-8;" }), filename);
}
