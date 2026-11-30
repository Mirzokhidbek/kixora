/** =========================================================
 * KIXORA ADMIN - RETURN REQUESTS
 * ========================================================= */
$(document).ready(function () {
  function fail(btn, err, fallback) {
    alert(err.response?.data?.message || fallback);
    btn.prop("disabled", false);
  }

  $(".return-decision-btn").on("click", function () {
    const btn = $(this);
    const decision = btn.data("decision");
    const note = prompt(btn.data("prompt"), "");
    if (note === null) return; // cancelled
    if (decision === "REJECTED" && !note.trim()) {
      alert("Please give the customer a reason.");
      return;
    }
    btn.prop("disabled", true);
    axios
      .post(`/admin/return/${btn.data("id")}/decision`, { decision, adminNote: note.trim() })
      .then(() => window.location.reload())
      .catch((err) => fail(btn, err, "Could not update the return request."));
  });

  $(".return-complete-btn").on("click", function () {
    const btn = $(this);
    if (!confirm("Did the pair arrive back? The order becomes RETURNED: stock is restored, the payment is marked refunded (refund the customer yourself) and loyalty points are taken back.")) return;
    btn.prop("disabled", true);
    axios
      .post(`/admin/return/${btn.data("id")}/complete`)
      .then(() => window.location.reload())
      .catch((err) => fail(btn, err, "Could not complete the return."));
  });
});
