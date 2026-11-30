/** =========================================================
 * KIXORA BRAND ADMIN - FOOTWEAR PRODUCTS SCRIPT
 * ========================================================= */

$(document).ready(function () {
  console.log("KIXORA Footwear Management Script Loaded.");

  function showSyncFeedback(message) {
    const rawOnline = $("#aiAutoSyncStatusPill").data("ai-online");
    const aiOnline = rawOnline === true || rawOnline === "true";
    const banner = $("#catalogSyncFeedback");
    const safePrefix = $("<div>").text(message).html();
    banner
      .removeClass("d-none alert-success alert-warning")
      .addClass(aiOnline ? "alert-success border" : "alert-warning border")
      .html(
        aiOnline
          ? `<i class="fa-solid fa-circle-check me-2"></i>${safePrefix} &mdash; Saved &amp; synced to AI catalog.`
          : `<i class="fa-solid fa-triangle-exclamation me-2"></i>${safePrefix} &mdash; Saved (AI offline &mdash; use Reindex later).`
      );
  }

  const pendingSyncMsg = sessionStorage.getItem("kixora_catalog_sync_msg");
  if (pendingSyncMsg) {
    sessionStorage.removeItem("kixora_catalog_sync_msg");
    showSyncFeedback(pendingSyncMsg);
  }

  // 1. Live Search by Model Name / Description
  $("#productSearchInput").on("keyup", function () {
    const value = $(this).val().toLowerCase().trim();
    filterProductsTable();
  });

  // 2. Collection Filter Pills
  $(".collection-filter-btn").on("click", function () {
    $(".collection-filter-btn").removeClass("active");
    $(this).addClass("active");
    filterProductsTable();
  });

  function filterProductsTable() {
    const searchVal = $("#productSearchInput").val().toLowerCase().trim();
    const activeCollection = $(".collection-filter-btn.active").data("collection");

    $(".product-row").each(function () {
      const name = $(this).data("name") || "";
      const desc = $(this).data("desc") || "";
      const collection = $(this).data("collection") || "";

      const matchesSearch = !searchVal || name.includes(searchVal) || desc.includes(searchVal);
      const matchesCollection = activeCollection === "ALL" || collection === activeCollection;

      if (matchesSearch && matchesCollection) {
        $(this).show();
      } else {
        $(this).hide();
      }
    });
  }

  // 3. Multi-Image upload: drag & drop zone, card previews, validation (see image-uploader.js)
  KixoraImages.createUploader(document.getElementById("productImagesInput"), {
    previewEl: document.getElementById("imagePreviewContainer"),
    title: "Drop studio photos here",
  });
  const editUploader = KixoraImages.createUploader(document.getElementById("editProductImages"), {
    previewEl: document.getElementById("editNewImagesPreview"),
    title: "Drop new photos to replace current ones",
  });

  /**
   * 3b. Stock by color & size: one row per color (from the colorways input), one column per EU size.
   * A filled cell is a variant (0 = sold out, empty = not made). Writes "Color:size:stock, ..." into
   * the hidden input (multipart create form) and keeps the total stock field in sync.
   */
  const EU_SIZES = [38, 39, 40, 41, 42, 43, 44, 45];

  function createVariantMatrix(el) {
    const colorsInput = $(el.dataset.colorsInput);
    const totalInput = $(el.dataset.totalInput);
    const output = $(el.dataset.output);
    const cells = new Map(); // "color(lowercase):size" -> stock string

    const colors = () =>
      String(colorsInput.val() || "")
        .split(",")
        .map((c) => c.trim().replace(/\s+/g, " "))
        .filter(Boolean)
        .filter((c, i, all) => all.findIndex((x) => x.toLowerCase() === c.toLowerCase()) === i);
    const key = (color, size) => `${color.toLowerCase()}:${size}`;

    function variants() {
      const list = [];
      colors().forEach((color) =>
        EU_SIZES.forEach((size) => {
          const raw = cells.get(key(color, size));
          if (raw !== undefined && raw !== "") list.push({ color, size, stock: Math.max(0, Math.floor(Number(raw) || 0)) });
        })
      );
      return list;
    }

    function sync() {
      const list = variants();
      output.val(list.map((v) => `${v.color}:${v.size}:${v.stock}`).join(", "));
      const total = list.reduce((sum, v) => sum + v.stock, 0);
      if (list.length) totalInput.val(total);
      totalInput.prop("readonly", list.length > 0).toggleClass("bg-light", list.length > 0);
      colors().forEach((color) => {
        const rowTotal = list.filter((v) => v.color === color).reduce((sum, v) => sum + v.stock, 0);
        $(el).find(`[data-row-total="${CSS.escape(color.toLowerCase())}"]`).text(rowTotal);
      });
      $(el).find("[data-grand-total]").text(total);
    }

    function render() {
      const list = colors();
      if (!list.length) {
        el.innerHTML = '<div class="text-muted small p-2 border rounded-2 bg-light">Add at least one color above to enter stock.</div>';
        sync();
        return;
      }
      const table = $('<table class="table table-sm align-middle mb-0 variant-matrix-table"></table>');
      const head = $("<tr><th>Color</th></tr>");
      EU_SIZES.forEach((size) => head.append($("<th class='text-center'></th>").text(size)));
      head.append("<th class='text-end'>Total</th>");
      table.append($("<thead></thead>").append(head));
      const body = $("<tbody></tbody>");
      list.forEach((color) => {
        const row = $("<tr></tr>").append($("<th class='fw-semibold text-dark'></th>").text(color));
        EU_SIZES.forEach((size) => {
          const input = $('<input type="number" min="0" step="1" class="form-control form-control-sm text-center vm-cell" placeholder="–">')
            .attr("aria-label", `${color} EU ${size} stock`)
            .val(cells.get(key(color, size)) ?? "")
            .on("input", function () {
              cells.set(key(color, size), this.value);
              $(this).toggleClass("sold-out", this.value !== "" && Number(this.value) === 0);
              sync();
            });
          input.toggleClass("sold-out", input.val() !== "" && Number(input.val()) === 0);
          row.append($("<td></td>").append(input));
        });
        row.append($("<td class='text-end fw-bold font-monospace'></td>").attr("data-row-total", color.toLowerCase()));
        body.append(row);
      });
      const foot = $("<tr class='table-light'><th>Total</th></tr>");
      EU_SIZES.forEach(() => foot.append("<td></td>"));
      foot.append("<td class='text-end fw-bold font-monospace' data-grand-total></td>");
      table.append(body).append($("<tfoot></tfoot>").append(foot));
      $(el).empty().append($('<div class="table-responsive border rounded-2"></div>').append(table));
      sync();
    }

    colorsInput.on("input", render);
    render();

    return {
      variants,
      /** Fill from saved variants (edit modal) */
      load(list) {
        cells.clear();
        (list || []).forEach((v) => cells.set(key(v.color, v.size), String(v.stock)));
        render();
      },
    };
  }

  createVariantMatrix(document.getElementById("addVariantMatrix"));
  const editMatrix = createVariantMatrix(document.getElementById("editVariantMatrix"));

  // 4. AJAX Product Status Toggle (PROCESS / PAUSE / DELETE)
  $(".product-status-select").on("change", function () {
    const id = $(this).data("id");
    const productStatus = $(this).val();

    axios
      .post(`/admin/product/${id}`, { productStatus: productStatus })
      .then(() => {
        const badge = $(`#status-badge-${id}`);
        badge
          .removeClass("process pause delete")
          .addClass(productStatus.toLowerCase())
          .text(productStatus);

        const caption = $(`#status-caption-${id}`);
        if (productStatus === "PROCESS") {
          caption.html('<span class="text-success">Live in Store &amp; AI</span>');
        } else if (productStatus === "PAUSE") {
          caption.html('<span class="text-muted">Hidden (Draft)</span>');
        } else {
          caption.html('<span class="text-danger">Removed</span>');
        }

        badge.css("transform", "scale(1.15)");
        setTimeout(() => badge.css("transform", "scale(1)"), 200);
        showSyncFeedback(`Status updated to ${productStatus}`);
      })
      .catch((err) => {
        alert("Failed to update product status!");
        console.error(err);
      });
  });

  // 5. Open Edit Product Modal & Populate Values
  $(".edit-product-trigger").on("click", function () {
    const id = $(this).data("id");
    const name = $(this).data("name");
    const price = $(this).data("price");
    const stock = $(this).data("stock");
    const collection = $(this).data("collection");
    const size = $(this).data("size");
    const desc = $(this).data("desc");
    const variants = $(this).data("variants") || [];

    $("#editProductId").val(id);
    $("#editProductName").val(name);
    $("#editProductPrice").val(price);
    $("#editProductLeftCount").val(stock);
    $("#editProductCollection").val(collection);
    $("#editProductSize").val(size);
    $("#editProductDesc").val(desc);
    $("#editProductCompareAt").val($(this).data("compare-at") || "");
    $("#editProductColors").val($(this).data("colors") || "");
    editMatrix.load(variants);
    $("#editProductStatus").val($(this).data("status") || "PROCESS");
    $("#editProductMaterial").val($(this).data("material") || "");
    $("#editProductMidsole").val($(this).data("midsole") || "");
    $("#editProductOutsole").val($(this).data("outsole") || "");
    $("#editProductWeight").val($(this).data("weight") || "");

    // Current images (a missing file shows a placeholder so the admin can see it needs replacing)
    const images = $(this).data("images") || [];
    KixoraImages.renderGallery(document.getElementById("editCurrentImages"), images);
    editUploader.reset();

    const editModal = new bootstrap.Modal(document.getElementById("editProductModal"));
    editModal.show();
  });

  // 6. Submit Product Edit via AJAX
  $("#editProductForm").on("submit", function (e) {
    e.preventDefault();
    const id = $("#editProductId").val();
    const colorsVal = $("#editProductColors").val().trim();
    const payload = {
      productName: $("#editProductName").val().trim(),
      productPrice: Number($("#editProductPrice").val()),
      productCompareAtPrice: $("#editProductCompareAt").val() === "" ? null : Number($("#editProductCompareAt").val()),
      productLeftCount: Number($("#editProductLeftCount").val()),
      // empty selects are omitted (undefined is dropped by JSON) so a value the
      // dropdown doesn't list is kept instead of being sent as null
      productCollection: $("#editProductCollection").val() || undefined,
      productStatus: $("#editProductStatus").val() || undefined,
      productColors: colorsVal ? colorsVal : undefined,
      productSize: $("#editProductSize").val() || undefined,
      productDesc: $("#editProductDesc").val().trim(),
      // color x size stock; an empty grid removes the variants (the total above is used then)
      productVariants: editMatrix.variants(),
      productMaterial: $("#editProductMaterial").val().trim(),
      productMidsole: $("#editProductMidsole").val().trim(),
      productOutsole: $("#editProductOutsole").val().trim(),
      productWeight: $("#editProductWeight").val().trim(),
    };

    const saveBtn = $("#saveEditProductBtn");
    saveBtn.prop("disabled", true).html('<i class="fa-solid fa-spinner fa-spin me-1"></i> Saving...');

    // Details first, then (optionally) the new images
    const files = Array.from($("#editProductImages")[0].files || []);
    axios
      .post(`/admin/product/${id}/update`, payload)
      .then(() => {
        if (!files.length) return;
        const formData = new FormData();
        files.forEach((file) => formData.append("productImages", file));
        return axios.post(`/admin/product/${id}/images`, formData);
      })
      .then(() => {
        sessionStorage.setItem(
          "kixora_catalog_sync_msg",
          files.length ? "Product details & images updated" : "Product details updated"
        );
        window.location.reload();
      })
      .catch((err) => {
        saveBtn.prop("disabled", false).html('<i class="fa-solid fa-check me-1"></i> Save Changes');
        alert(err.response?.data?.message || "Failed to update product. Please try again.");
        console.error(err);
      });
  });
});
