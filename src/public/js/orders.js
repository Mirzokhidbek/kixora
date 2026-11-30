/** =========================================================
 * KIXORA BRAND ADMIN - ORDERS & LOGISTICS SCRIPT
 * ========================================================= */

$(document).ready(function () {
  console.log("KIXORA Orders & Logistics Script Loaded.");

  // 1. Live Search by Customer, Phone, or Order ID
  $("#orderSearchInput").on("keyup", function () {
    filterOrdersTable();
  });

  // 2. Status Filter Tabs (ALL or one order status)
  $(".order-status-filter-btn").on("click", function () {
    $(".order-status-filter-btn").removeClass("active");
    $(this).addClass("active");
    filterOrdersTable();
  });

  function filterOrdersTable() {
    const searchVal = $("#orderSearchInput").val().toLowerCase().trim();
    const activeStatus = $(".order-status-filter-btn.active").data("status");

    $(".order-row").each(function () {
      const displayId = $(this).data("display-id") || "";
      const customer = $(this).data("customer") || "";
      const phone = $(this).data("phone") || "";
      const email = $(this).data("email") || "";
      const status = $(this).data("status") || "";

      const matchesSearch =
        !searchVal ||
        displayId.includes(searchVal) ||
        customer.includes(searchVal) ||
        phone.includes(searchVal) ||
        email.includes(searchVal);

      const matchesStatus = activeStatus === "ALL" || status === activeStatus;

      if (matchesSearch && matchesStatus) {
        $(this).show();
      } else {
        $(this).hide();
      }
    });
  }

  // 3. 1-Click Status Transitions (PENDING_PAYMENT -> PAID -> PROCESSING -> ... see orderRules.ts)
  $(document).on("click", ".status-step-btn", function () {
    const btn = $(this);
    const orderId = btn.data("id");
    const nextStatus = btn.data("next");
    const confirmText = btn.data("confirm");
    if (confirmText && !confirm(confirmText)) return;

    btn.prop("disabled", true).html('<i class="fa-solid fa-spinner fa-spin"></i> Updating...');

    axios
      .post("/admin/order/edit", {
        orderId: orderId,
        orderStatus: nextStatus,
      })
      .then((response) => {
        window.location.reload();
      })
      .catch((err) => {
        alert(err.response?.data?.message || "Failed to update order fulfillment status!");
        console.error(err);
        btn.prop("disabled", false);
      });
  });

  // 3b. Mark Shipped: asks for courier + tracking number, which the customer receives by email
  $(document).on("click", ".ship-order-btn", function () {
    $("#shipOrderId").val($(this).data("id"));
    $("#shipOrderNumber").text($(this).data("display-id"));
    $("#shipOrderForm")[0].reset();
    $("#shipOrderError").addClass("d-none").text("");
    new bootstrap.Modal(document.getElementById("shipOrderModal")).show();
  });

  $("#shipOrderForm").on("submit", function (e) {
    e.preventDefault();
    const submit = $("#shipOrderSubmit");
    submit.prop("disabled", true);
    axios
      .post("/admin/order/edit", {
        orderId: $("#shipOrderId").val(),
        orderStatus: "SHIPPED",
        shipment: {
          carrier: $("#shipCarrier").val().trim(),
          trackingNumber: $("#shipTrackingNumber").val().trim(),
          trackingUrl: $("#shipTrackingUrl").val().trim(),
        },
      })
      .then(() => window.location.reload())
      .catch((err) => {
        $("#shipOrderError").removeClass("d-none").text(err.response?.data?.message || "Could not mark the order as shipped.");
        submit.prop("disabled", false);
      });
  });

  // 4. View Printable Packing Slip / Invoice Modal
  $(".view-invoice-trigger").on("click", function () {
    const displayId = $(this).data("display-id");
    const date = $(this).data("date");
    const status = $(this).data("status");
    const customer = $(this).data("customer");
    const phone = $(this).data("phone");
    const email = $(this).data("email");
    const address = $(this).data("address");
    const total = $(this).data("total");

    $("#invoiceOrderNumber").text(displayId);
    $("#invoiceOrderDate").text(date);
    $("#invoiceOrderStatus").text(status);
    $("#invoiceCustomerName").text(customer);
    $("#invoiceCustomerPhone").text(phone);
    $("#invoiceCustomerEmail").text(email);
    $("#invoiceCustomerAddress").text(address);
    $("#invoiceTotalAmount").text("$" + total);

    const invoiceModal = new bootstrap.Modal(document.getElementById("invoiceModal"));
    invoiceModal.show();
  });

  // 5. Print Invoice
  $("#printInvoiceBtn").on("click", function () {
    const printContent = document.getElementById("printableInvoiceArea").innerHTML;
    const printWindow = window.open("", "_blank", "width=800,height=600");
    printWindow.document.write(`
      <html>
        <head>
          <title>KIXORA Packing Slip</title>
          <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
          <style>
            body { font-family: sans-serif; padding: 20px; }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          ${printContent}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 400);
  });
});
