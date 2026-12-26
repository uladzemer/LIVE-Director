// Only the downloadable HTML edition contains inline glTF and WebP files.
// An ordinary deployment fetches and caches the assets individually.
export function resource(name) {
  return (
    document.getElementById("asset-" + name)?.textContent ??
    import.meta.env.BASE_URL + name
  );
}
