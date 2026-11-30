/** Admin AI Demand Analytics: non-blocking catalog reindex button */
$(function () {
  $("#reindexCatalogForm").on("submit", function (e) {
    if (!window.axios) return; // fall back to standard POST redirect cleanly
    e.preventDefault();

    var $btn = $("#reindexCatalogBtn");
    var $banner = $("#reindexLiveBanner");
    var originalHtml = $btn.html();

    $btn.prop("disabled", true).html('<i class="fa-solid fa-spinner fa-spin"></i> <span>Reindexing...</span>');
    $banner.addClass("d-none").removeClass("alert-success alert-danger");

    axios
      .post("/admin/ai-analytics/reindex", {}, { headers: { Accept: "application/json" } })
      .then(function (resp) {
        var data = resp.data || {};
        var count = data.total_count !== undefined ? data.total_count : (data.indexed_count || 0);
        $("#indexedCatalogCount").text(count);
        $banner
          .removeClass("d-none alert-danger")
          .addClass("alert-success border")
          .html('<i class="fa-solid fa-circle-check me-2"></i>Catalog vector index refreshed cleanly in ChromaDB (' + count + ' products synced).');
      })
      .catch(function (err) {
        var msg = (err.response && err.response.data && (err.response.data.detail || err.response.data.message)) || "Failed to reindex AI catalog.";
        $banner
          .removeClass("d-none alert-success")
          .addClass("alert-danger border")
          .html('<i class="fa-solid fa-circle-xmark me-2"></i>' + $("<div>").text(msg).html());
      })
      .finally(function () {
        $btn.prop("disabled", false).html(originalHtml);
      });
  });
});
