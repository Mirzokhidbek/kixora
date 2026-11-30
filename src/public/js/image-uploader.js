/**
 * KIXORA ADMIN - Modern image uploader
 *
 * Turns a plain <input type="file"> into a drag & drop zone with a card grid preview
 * (cover badge, file name/size, remove button, full-screen lightbox).
 * The native input stays the source of truth, so normal form submits and
 * `input.files` reads keep working unchanged.
 */
(function () {
  "use strict";

  const DEFAULT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  const MAX_BYTES = 5 * 1024 * 1024;

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  /* ---------- Lightbox (one shared overlay for the page) ---------- */
  let lightbox = null;
  let lbState = { items: [], index: 0 };

  function ensureLightbox() {
    if (lightbox) return lightbox;
    lightbox = el("div", "img-lightbox");
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-modal", "true");
    lightbox.innerHTML =
      '<button type="button" class="img-lightbox-close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>' +
      '<button type="button" class="img-lightbox-nav prev" aria-label="Previous"><i class="fa-solid fa-chevron-left"></i></button>' +
      '<figure class="img-lightbox-figure"><img alt=""><figcaption></figcaption></figure>' +
      '<button type="button" class="img-lightbox-nav next" aria-label="Next"><i class="fa-solid fa-chevron-right"></i></button>';
    document.body.appendChild(lightbox);

    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox || e.target.closest(".img-lightbox-close")) closeLightbox();
      else if (e.target.closest(".prev")) stepLightbox(-1);
      else if (e.target.closest(".next")) stepLightbox(1);
    });
    document.addEventListener("keydown", (e) => {
      if (!lightbox.classList.contains("open")) return;
      if (e.key === "Escape") {
        e.stopPropagation(); // keep the Bootstrap modal underneath open
        closeLightbox();
      } else if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
    }, true);
    return lightbox;
  }

  function renderLightbox() {
    const item = lbState.items[lbState.index];
    if (!item) return;
    lightbox.querySelector("img").src = item.src;
    lightbox.querySelector("figcaption").textContent =
      (lbState.items.length > 1 ? `${lbState.index + 1} / ${lbState.items.length} · ` : "") + (item.caption || "");
    const multi = lbState.items.length > 1;
    lightbox.querySelectorAll(".img-lightbox-nav").forEach((b) => (b.hidden = !multi));
  }

  function stepLightbox(delta) {
    const n = lbState.items.length;
    lbState.index = (lbState.index + delta + n) % n;
    renderLightbox();
  }

  function openLightbox(items, index) {
    ensureLightbox();
    lbState = { items, index };
    renderLightbox();
    lightbox.classList.add("open");
  }

  function closeLightbox() {
    if (lightbox) lightbox.classList.remove("open");
  }

  /* ---------- Tile builder (used for new files and existing images) ---------- */
  function buildTile({ src, name, meta, isCover, onRemove, onOpen }) {
    const tile = el("div", "img-tile");
    const media = el("button", "img-tile-media");
    media.type = "button";
    media.setAttribute("aria-label", "Preview " + (name || "image"));
    // Blurred copy of the photo fills the empty space around it (see .img-tile-media::before)
    media.style.setProperty("--tile-bg", `url("${String(src).replace(/["\\\n]/g, encodeURIComponent)}")`);
    const img = el("img");
    img.src = src;
    img.alt = name || "";
    img.loading = "lazy";
    img.addEventListener("load", () => tile.classList.add("loaded"));
    img.addEventListener("error", () => {
      tile.classList.add("missing");
      media.innerHTML = '<span class="img-tile-missing"><i class="fa-regular fa-image"></i>Missing</span>';
    });
    media.appendChild(img);
    media.appendChild(el("span", "img-tile-zoom")).innerHTML = '<i class="fa-solid fa-magnifying-glass-plus"></i>';
    media.addEventListener("click", onOpen);
    tile.appendChild(media);

    if (isCover) tile.appendChild(el("span", "img-tile-badge", "Cover"));

    if (onRemove) {
      const remove = el("button", "img-tile-remove");
      remove.type = "button";
      remove.setAttribute("aria-label", "Remove " + (name || "image"));
      remove.innerHTML = '<i class="fa-solid fa-xmark"></i>';
      remove.addEventListener("click", (e) => {
        e.stopPropagation();
        onRemove();
      });
      tile.appendChild(remove);
    }

    if (name || meta) {
      const info = el("div", "img-tile-info");
      if (name) info.appendChild(el("span", "img-tile-name", name)).title = name;
      if (meta) info.appendChild(el("span", "img-tile-meta", meta));
      tile.appendChild(info);
    }
    return tile;
  }

  /** Read-only gallery for images already saved on the server (edit modal). */
  function renderGallery(container, urls) {
    container.innerHTML = "";
    container.classList.remove("d-flex", "flex-wrap", "gap-2"); // Bootstrap's !important display would beat the grid
    container.classList.add("img-grid");
    if (!urls.length) {
      container.appendChild(el("div", "img-grid-empty", "No images yet"));
      return;
    }
    const items = urls.map((src, i) => ({ src, caption: i === 0 ? "Cover image" : `Image ${i + 1}` }));
    urls.forEach((src, i) => {
      container.appendChild(buildTile({ src, isCover: i === 0, onOpen: () => openLightbox(items, i) }));
    });
  }

  /* ---------- Uploader ---------- */
  function createUploader(input, options) {
    const opts = Object.assign({ max: 5, types: DEFAULT_TYPES, maxBytes: MAX_BYTES, title: "Drop product photos here" }, options);
    let objectUrls = [];

    // Build: [dropzone (contains the real input)] [status line] [grid]
    const wrapper = el("div", "img-uploader");
    input.parentNode.insertBefore(wrapper, input);

    const zone = el("label", "img-dropzone");
    zone.innerHTML =
      '<span class="img-dropzone-icon"><i class="fa-solid fa-cloud-arrow-up"></i></span>' +
      `<span class="img-dropzone-title"></span>` +
      '<span class="img-dropzone-sub">or <u>browse files</u></span>' +
      `<span class="img-dropzone-hint">JPG, PNG, WEBP, GIF · max ${formatSize(opts.maxBytes)} each · up to ${opts.max} photos</span>`;
    zone.querySelector(".img-dropzone-title").textContent = opts.title;
    input.classList.add("img-dropzone-input");
    input.classList.remove("form-control-modern", "w-100");
    zone.appendChild(input); // native input covers the zone: click + drop work natively
    wrapper.appendChild(zone);

    const status = el("div", "img-uploader-status");
    wrapper.appendChild(status);
    const grid = opts.previewEl || el("div");
    grid.classList.add("img-grid");
    grid.classList.remove("d-flex", "flex-wrap", "gap-2", "mt-2");
    wrapper.appendChild(grid);

    ["dragenter", "dragover"].forEach((t) => zone.addEventListener(t, () => zone.classList.add("dragover")));
    ["dragleave", "drop"].forEach((t) => zone.addEventListener(t, () => zone.classList.remove("dragover")));

    function setFiles(files) {
      const dt = new DataTransfer();
      files.forEach((f) => dt.items.add(f));
      input.files = dt.files;
    }

    function showStatus(count, errors) {
      status.innerHTML = "";
      if (count) {
        status.appendChild(el("span", "img-uploader-count")).innerHTML =
          `<i class="fa-solid fa-images"></i> ${count} / ${opts.max} selected`;
        const clear = el("button", "img-uploader-clear", "Clear all");
        clear.type = "button";
        clear.addEventListener("click", () => {
          setFiles([]);
          render([]);
        });
        status.appendChild(clear);
      }
      errors.forEach((msg) => {
        status.appendChild(el("div", "img-uploader-error")).innerHTML =
          '<i class="fa-solid fa-triangle-exclamation"></i> ';
        status.lastChild.appendChild(document.createTextNode(msg));
      });
    }

    function render(files, errors) {
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
      objectUrls = files.map((f) => URL.createObjectURL(f));
      grid.innerHTML = "";
      zone.classList.toggle("has-files", files.length > 0);
      const items = files.map((f, i) => ({ src: objectUrls[i], caption: f.name }));
      files.forEach((file, i) => {
        grid.appendChild(
          buildTile({
            src: objectUrls[i],
            name: file.name,
            meta: formatSize(file.size),
            isCover: i === 0,
            onOpen: () => openLightbox(items, i),
            onRemove: () => {
              const next = files.filter((_, j) => j !== i);
              setFiles(next);
              render(next);
            },
          })
        );
      });
      showStatus(files.length, errors || []);
    }

    input.addEventListener("change", () => {
      const errors = [];
      let files = Array.from(input.files || []).filter((f) => {
        if (!opts.types.includes(f.type)) {
          errors.push(`"${f.name}" is not a supported image format.`);
          return false;
        }
        if (f.size > opts.maxBytes) {
          errors.push(`"${f.name}" is larger than ${formatSize(opts.maxBytes)}.`);
          return false;
        }
        return true;
      });
      if (files.length > opts.max) {
        errors.push(`Only the first ${opts.max} photos were kept.`);
        files = files.slice(0, opts.max);
      }
      if (files.length !== (input.files || []).length) setFiles(files);
      render(files, errors);
    });

    return {
      reset() {
        setFiles([]);
        render([]);
      },
    };
  }

  window.KixoraImages = { createUploader, renderGallery, openLightbox };
})();
