/**
 * ============================================================================
 * sweetAlert.ts - Compact Frosted-Glass Pill Notification Engine for KIXORA
 * ============================================================================
 * Renders unified iOS-Focus-inspired translucent blur pill toasts and frosted
 * confirmation modals matching KIXORA's obsidian/cream visual language.
 */

import Swal from "sweetalert2";

type PillVariant = "dark" | "light" | "error";

const SVG_NS = "http://www.w3.org/2000/svg";

function createIconSvg(kind: "check" | "heart" | "alert"): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("width", "16");
  svg.setAttribute("height", "16");
  svg.setAttribute("aria-hidden", "true");

  if (kind === "heart") {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute(
      "d",
      "M10 17.2s-6.3-3.9-7.9-7.8C1 6.7 2.6 3.8 5.5 3.8c1.8 0 3.2 1 4.5 2.5 1.3-1.5 2.7-2.5 4.5-2.5 2.9 0 4.5 2.9 3.4 5.6C16.3 13.3 10 17.2 10 17.2z"
    );
    path.setAttribute("fill", "currentColor");
    svg.appendChild(path);
    return svg;
  }

  if (kind === "alert") {
    const circle = document.createElementNS(SVG_NS, "circle");
    circle.setAttribute("cx", "10");
    circle.setAttribute("cy", "10");
    circle.setAttribute("r", "8.2");
    circle.setAttribute("fill", "rgba(248, 113, 113, 0.24)");
    circle.setAttribute("stroke", "#FCA5A5");
    circle.setAttribute("stroke-width", "1.5");
    const line = document.createElementNS(SVG_NS, "path");
    line.setAttribute("d", "M10 5.8v4.8m0 2.9v.3");
    line.setAttribute("stroke", "#FCA5A5");
    line.setAttribute("stroke-width", "1.8");
    line.setAttribute("stroke-linecap", "round");
    svg.append(circle, line);
    return svg;
  }

  const circle = document.createElementNS(SVG_NS, "circle");
  circle.setAttribute("cx", "10");
  circle.setAttribute("cy", "10");
  circle.setAttribute("r", "8.2");
  circle.setAttribute("fill", "rgba(255, 255, 255, 0.16)");
  const check = document.createElementNS(SVG_NS, "path");
  check.setAttribute("d", "M6.5 10.3l2.3 2.3 4.7-5");
  check.setAttribute("fill", "none");
  check.setAttribute("stroke", "currentColor");
  check.setAttribute("stroke-width", "1.8");
  check.setAttribute("stroke-linecap", "round");
  check.setAttribute("stroke-linejoin", "round");
  svg.append(circle, check);
  return svg;
}

function createDotsSvg(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 18 6");
  svg.setAttribute("width", "15");
  svg.setAttribute("height", "5");
  svg.setAttribute("aria-hidden", "true");
  [3, 9, 15].forEach((cx) => {
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("cx", String(cx));
    dot.setAttribute("cy", "3");
    dot.setAttribute("r", "1.45");
    dot.setAttribute("fill", "currentColor");
    svg.appendChild(dot);
  });
  return svg;
}

function splitMessage(raw: string, fallbackSub: string): { title: string; subtitle: string } {
  const clean = raw.replace(/\s*\n+\s*/g, " · ").trim();
  const colonIdx = clean.indexOf(":");
  if (colonIdx > 4 && colonIdx < 36 && clean.length - colonIdx > 4) {
    return {
      title: clean.slice(0, colonIdx).trim(),
      subtitle: clean.slice(colonIdx + 1).trim(),
    };
  }
  return { title: clean, subtitle: fallbackSub };
}

function buildPillDom(titleText: string, subtitleText: string, variant: PillVariant): HTMLElement {
  const row = document.createElement("div");
  row.className = "kixora-pill-row";

  const iconWrap = document.createElement("span");
  iconWrap.className = "kixora-pill-icon";
  const isWishlist = /wishlist/i.test(titleText);
  const iconKind = variant === "error" ? "alert" : isWishlist ? "heart" : "check";
  if (variant === "light") {
    iconWrap.style.color = isWishlist ? "#8E8A82" : "#141413";
  } else if (variant === "dark") {
    iconWrap.style.color = "#FFFFFF";
  }
  iconWrap.appendChild(createIconSvg(iconKind));

  const copy = document.createElement("div");
  copy.className = "kixora-pill-copy";
  const titleEl = document.createElement("span");
  titleEl.className = "kixora-pill-title";
  titleEl.textContent = titleText;
  const subEl = document.createElement("span");
  subEl.className = "kixora-pill-sub";
  subEl.textContent = subtitleText;
  copy.append(titleEl, subEl);

  const dismissBtn = document.createElement("button");
  dismissBtn.type = "button";
  dismissBtn.className = "kixora-pill-more";
  dismissBtn.setAttribute("aria-label", "Dismiss notification");
  dismissBtn.appendChild(createDotsSvg());

  row.append(iconWrap, copy, dismissBtn);
  return row;
}

const PillToast = Swal.mixin({
  toast: true,
  position: "top",
  showConfirmButton: false,
  timer: 2800,
  timerProgressBar: false,
  didOpen: (toast) => {
    const container = Swal.getContainer();
    if (container) {
      container.style.zIndex = "2000";
      container.style.paddingTop = "90px";
    }
    const dismissBtn = toast.querySelector(".kixora-pill-more");
    dismissBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      Swal.close();
    });
    toast.addEventListener("mouseenter", Swal.stopTimer);
    toast.addEventListener("mouseleave", Swal.resumeTimer);
  },
});

async function firePillToast(
  message: string,
  variant: PillVariant,
  duration: number,
  fallbackSub: string
) {
  const { title, subtitle } = splitMessage(message, fallbackSub);
  const dom = buildPillDom(title, subtitle, variant);
  const popupClass = [
    "kixora-luxury-toast",
    variant === "light" ? "kixora-luxury-toast--light" : "",
    variant === "error" ? "kixora-luxury-toast--error" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return PillToast.fire({
    html: dom,
    timer: duration,
    background: "transparent",
    customClass: {
      popup: popupClass,
    },
  });
}

/**
 * Display a compact dark frosted-glass notification pill for primary confirmations.
 */
export const sweetTopSuccessAlert = async (title: string, duration: number = 2800) => {
  return firePillToast(title, "dark", duration, "Kixora · Confirmed");
};

/**
 * Display a compact warm-ivory frosted-glass pill for lightweight saved/update status.
 */
export const sweetTopSmallSuccessAlert = async (title: string, duration: number = 2500) => {
  return firePillToast(title, "light", duration, "On · Kixora");
};

/**
 * Display a compact smoky-rose frosted-glass alert pill for validation or API errors.
 */
export const sweetErrorAlert = async (message: string) => {
  return firePillToast(
    message || "An unexpected error occurred",
    "error",
    3400,
    "Action Required"
  );
};

/**
 * Display a frosted confirmation modal before destructive actions (e.g. Emptying Bag).
 */
export const sweetConfirmAlert = async (
  title: string,
  text: string,
  confirmButtonText: string = "Yes, proceed"
): Promise<boolean> => {
  const result = await Swal.fire({
    title,
    text,
    icon: "warning",
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: "Cancel",
    background: "transparent",
    color: "#ffffff",
    confirmButtonColor: "#141413",
    cancelButtonColor: "#374151",
    customClass: {
      popup: "kixora-luxury-modal",
      confirmButton: "kixora-btn-confirm",
      cancelButton: "kixora-btn-cancel",
    },
  });

  return result.isConfirmed;
};

export default Swal;
