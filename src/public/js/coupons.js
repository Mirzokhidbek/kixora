/** =========================================================
 * KIXORA ADMIN - PROMO CODES
 * ========================================================= */
$(document).ready(function () {
  // Value field follows the type: percent / dollars / not needed for free delivery
  function syncTypeFields() {
    const type = $("#couponType").val();
    $("#couponValueBox").toggle(type !== "FREE_SHIPPING");
    $("#couponMaxBox").toggle(type === "PERCENT");
    $("#couponValueLabel").text(type === "FIXED" ? "AMOUNT ($)" : "PERCENT");
    $("#couponValue").attr("placeholder", type === "FIXED" ? "10.00" : "15");
  }
  $("#couponType").on("change", syncTypeFields);
  syncTypeFields();

  $("#couponCode").on("input", function () {
    this.value = this.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  });

  /** datetime-local value (local time) -> ISO string, empty -> null */
  const toIso = (v) => (v ? new Date(v).toISOString() : null);
  const numOrNull = (v) => (v === "" ? null : Number(v));

  $("#couponForm").on("submit", function (e) {
    e.preventDefault();
    const type = $("#couponType").val();
    const payload = {
      code: $("#couponCode").val().trim(),
      type,
      value: type === "FREE_SHIPPING" ? 0 : Number($("#couponValue").val() || 0),
      maxDiscount: type === "PERCENT" ? numOrNull($("#couponMax").val()) : null,
      description: $("#couponDescription").val().trim(),
      minSubtotal: Number($("#couponMinSubtotal").val() || 0),
      usageLimit: numOrNull($("#couponUsageLimit").val()),
      perMemberLimit: numOrNull($("#couponPerMember").val()),
      startsAt: toIso($("#couponStartsAt").val()),
      endsAt: toIso($("#couponEndsAt").val()),
      collections: $(".coupon-collection:checked").map((_, el) => el.value).get(),
      excludeSaleItems: $("#couponExcludeSale").is(":checked"),
    };
    const btn = $("#couponSubmit").prop("disabled", true);
    $("#couponError").addClass("d-none");
    axios
      .post("/admin/coupon/create", payload)
      .then(() => window.location.reload())
      .catch((err) => {
        $("#couponError").removeClass("d-none").text(err.response?.data?.message || "Could not create the promo code.");
        btn.prop("disabled", false);
      });
  });

  $(".coupon-toggle-btn").on("click", function () {
    const btn = $(this).prop("disabled", true);
    axios
      .post(`/admin/coupon/${btn.data("id")}/status`, { isActive: String(btn.data("active")) === "true" })
      .then(() => window.location.reload())
      .catch((err) => {
        alert(err.response?.data?.message || "Could not update the promo code.");
        btn.prop("disabled", false);
      });
  });
});
