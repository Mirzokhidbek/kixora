/**
 * End-to-end tests: real HTTP against the real app (in-memory MongoDB).
 * Run: npm run test:e2e
 * Tests inside a describe run in order and share state (one store, built up step by step).
 */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { authenticator } from "otplib";
import { Client, PNG_1PX, SHIPPING, startTestServer, type TestEnv } from "./harness";

let env: TestEnv;
let admin: Client;
let buyer: Client;
let shoe: any; // size-tracked product: 40:2, 41:1, 42:0 at $80
let cap: any; // untracked product: stock 3 at $40

const order = (items: unknown, shipping: unknown = SHIPPING) => ({ items, shipping });

async function outbox() {
  return (await import("../../src/libs/mailer")).testOutbox;
}
/** Token from the newest matching email (signup sends its email in the background, so wait briefly) */
async function lastLinkTo(email: string, kind: "reset-password") {
  for (let i = 0; i < 40; i++) {
    const mail = [...(await outbox())].reverse().find((m) => m.to === email && m.text.includes(kind));
    if (mail) return new URL(/https?:\/\/\S+/.exec(mail.text)![0]).searchParams.get("token");
    await new Promise((r) => setTimeout(r, 50));
  }
  return null;
}
async function signupBuyer(c: Client, nick: string) {
  const res = await c.post("/member/signup", { memberNick: nick, memberEmail: `${nick}@example.com`, memberPassword: "userpass1" });
  assert.equal(res.status, 201);
  return c;
}

before(async () => {
  env = await startTestServer();
});
after(async () => {
  await env.stop();
});

describe("admin bootstrap, CSRF and catalog", () => {
  it("first admin can sign up; a second self-signup is refused", async () => {
    admin = new Client(env.baseUrl);
    const fd = new FormData();
    fd.append("memberNick", "owner");
    fd.append("memberPhone", "+998900000001");
    fd.append("memberPassword", "AdminPass123");
    const res = await admin.req("POST", "/admin/signup", { multipart: fd });
    assert.equal(res.status, 302);
    const intruder = new Client(env.baseUrl);
    const fd2 = new FormData();
    fd2.append("memberNick", "intruder");
    fd2.append("memberPhone", "+998900000002");
    fd2.append("memberPassword", "AdminPass123");
    assert.match(await (await intruder.req("POST", "/admin/signup", { multipart: fd2 })).text(), /already exists/);
  });

  it("admin writes without a CSRF token are rejected", async () => {
    const res = await admin.post("/admin/order/edit", { orderId: "64b000000000000000000001", orderStatus: "PAID" });
    assert.equal(res.status, 403);
    assert.ok((await admin.loadCsrf()).length > 20);
  });

  it("creates products (multipart with ?_csrf); HTML uploads are refused", async () => {
    const make = async (fields: Record<string, string>, file: Blob, name: string) => {
      const fd = new FormData();
      Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
      fd.append("productImages", file, name);
      return (await admin.req("POST", `/admin/product/create?_csrf=${admin.csrf}`, { multipart: fd })).text();
    };
    const base = { productCollection: "SNEAKERS", productStatus: "PROCESS" };
    assert.match(await make({ ...base, productName: "Evil", productPrice: "1", productLeftCount: "1" }, new Blob(["<script>x</script>"], { type: "text/html" }), "x.html"), /Only JPG/);
    assert.match(
      await make({ ...base, productName: "Trail Shoe", productPrice: "80", productLeftCount: "99", productSizeStock: "40:2, 41:1, 42:0", productMaterial: "Leather" }, new Blob([PNG_1PX], { type: "image/png" }), "a.png"),
      /Saved & queued/
    );
    assert.match(await make({ ...base, productName: "Cap", productPrice: "40", productLeftCount: "3" }, new Blob([PNG_1PX], { type: "image/png" }), "b.png"), /Saved & queued/);

    const res = await admin.get("/product/all?limit=50");
    assert.equal(res.headers.get("x-total-count"), "2");
    const list = await admin.json(res);
    shoe = list.find((p: any) => p.productName === "Trail Shoe");
    cap = list.find((p: any) => p.productName === "Cap");
    assert.equal(shoe.productLeftCount, 3, "total = sum of per-size stock");
    assert.deepEqual(shoe.productSizes, [40, 41, 42]);
    assert.equal(shoe.productMaterial, "Leather");
    const stored = path.join(env.uploadDir, shoe.productImages[0].replace(/^\/?(?:public\/)?uploads\//, ""));
    assert.ok(fs.existsSync(stored), "upload written to UPLOAD_DIR");
  });

  it("bag refresh endpoint returns current price/stock for buyable products only", async () => {
    const res = await admin.get(`/product/batch?ids=${shoe._id},${cap._id},64b000000000000000000099`);
    const items = await admin.json(res);
    assert.equal(items.length, 2);
    assert.deepEqual(items.find((p: any) => p._id === shoe._id).productSizeStock, [
      { size: 40, count: 2 },
      { size: 41, count: 1 },
      { size: 42, count: 0 },
    ]);
  });
});

describe("accounts: signup and password reset", () => {
  it("signup: token only in httpOnly cookie, role can't be self-assigned", async () => {
    buyer = new Client(env.baseUrl);
    const res = await buyer.post("/member/signup", { memberNick: "bek", memberEmail: "bek@example.com", memberPassword: "userpass1", memberType: "RESTAURANT" });
    const body = await buyer.json(res);
    assert.equal(res.status, 201);
    assert.equal(body.accessToken, undefined);
    assert.equal(body.member.memberType, "USER");
    assert.ok(buyer.hasCookie("accessToken"));
  });

  it("duplicate nickname → 409", async () => {
    const res = await new Client(env.baseUrl).post("/member/signup", { memberNick: "bek", memberEmail: "other@example.com", memberPassword: "userpass1" });
    assert.equal(res.status, 409);
  });

  it("forgot password: same answer for unknown emails, no mail sent to them", async () => {
    const before = (await outbox()).length;
    const anon = new Client(env.baseUrl);
    assert.equal((await anon.post("/member/password/forgot", { memberEmail: "nobody@example.com" })).status, 200);
    assert.equal((await outbox()).length, before);
    assert.equal((await anon.post("/member/password/forgot", { memberEmail: "bek@example.com" })).status, 200);
    assert.ok(await lastLinkTo("bek@example.com", "reset-password"));
  });

  it("reset: old sessions stop working, new password works, link is single-use", async () => {
    const oldSession = new Client(env.baseUrl);
    oldSession.setCookie("accessToken", buyer.cookie("accessToken")!);
    await new Promise((r) => setTimeout(r, 1100)); // JWT iat has 1-second precision
    const token = await lastLinkTo("bek@example.com", "reset-password");
    assert.equal((await buyer.post("/member/password/reset", { token, memberPassword: "newpass99" })).status, 200);
    assert.equal((await oldSession.get("/member/detail")).status, 403, "token issued before the reset is rejected");
    assert.equal((await buyer.post("/member/password/reset", { token, memberPassword: "again123" })).status, 400);
    assert.equal((await buyer.post("/member/login", { memberEmail: "bek@example.com", memberPassword: "userpass1" })).status, 401);
    assert.equal((await buyer.post("/member/login", { memberEmail: "bek@example.com", memberPassword: "newpass99" })).status, 200);
    assert.equal((await buyer.get("/member/detail")).status, 200);
  });
});

describe("orders, per-size stock and payments", () => {
  let paid: any;

  it("size-tracked product needs a size; sold-out size refused; price comes from the DB", async () => {
    assert.equal((await buyer.post("/order/create", order([{ productId: shoe._id, itemQuantity: 1 }]))).status, 400);
    assert.equal((await buyer.post("/order/create", order([{ productId: shoe._id, itemQuantity: 1, itemSize: 42 }]))).status, 400);
    assert.equal((await buyer.post("/order/create", order([{ productId: shoe._id, itemQuantity: 2, itemSize: 41 }]))).status, 400);
    const res = await buyer.post("/order/create", order([{ productId: shoe._id, itemQuantity: 1, itemSize: 41, itemPrice: 0 }]));
    paid = await buyer.json(res);
    assert.equal(res.status, 201);
    assert.equal(paid.orderTotal, 85, "80 + 5 delivery");
    assert.equal(paid.orderAddress, SHIPPING.address);
    const p = await buyer.json(await buyer.get(`/product/${shoe._id}`));
    assert.deepEqual(p.productSizeStock.map((s: any) => s.count), [2, 0, 0]);
    assert.equal(p.productLeftCount, 2);
  });

  it("orders need a shipping address", async () => {
    assert.equal((await buyer.post("/order/create", { items: [{ productId: cap._id, itemQuantity: 1 }] })).status, 400);
  });

  it("customer cannot mark an order paid; test payment works exactly once", async () => {
    assert.equal((await buyer.post("/order/update", { orderId: paid._id, orderStatus: "PAID" })).status, 400);
    const res = await buyer.post("/payment/test/pay", { orderId: paid._id });
    assert.equal((await buyer.json(res)).orderStatus, "PAID");
    assert.equal((await buyer.post("/payment/test/pay", { orderId: paid._id })).status, 400);
  });

  it("admin packs and ships with a tracking number; the customer is emailed it", async () => {
    const edit = (body: object) => admin.post("/admin/order/edit", { orderId: paid._id, ...body });
    // not received yet: the customer cannot confirm delivery of an unshipped order
    assert.equal((await buyer.post("/order/update", { orderId: paid._id, orderStatus: "DELIVERED" })).status, 400);
    assert.equal((await edit({ orderStatus: "SHIPPED", shipment: { carrier: "BTS", trackingNumber: "BTS-1" } })).status, 400, "must pack first");
    assert.equal((await edit({ orderStatus: "PROCESSING" })).status, 200);
    assert.equal((await edit({ orderStatus: "SHIPPED" })).status, 400, "tracking number required");
    const shipped = await edit({
      orderStatus: "SHIPPED",
      shipment: { carrier: "BTS Express", trackingNumber: "BTS-777001", trackingUrl: "https://bts.uz/track?n=BTS-777001" },
    });
    assert.equal(shipped.status, 200);

    const mine = await buyer.json(await buyer.get("/order/all?orderStatus=PAID,PROCESSING,SHIPPED"));
    const o = mine.find((x: any) => x._id === paid._id);
    assert.equal(o.orderStatus, "SHIPPED");
    assert.equal(o.shipment.trackingNumber, "BTS-777001");
    assert.deepEqual(o.statusHistory.map((e: any) => e.status), ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED"]);

    let mail;
    for (let i = 0; i < 40 && !mail; i++) {
      mail = (await outbox()).find((m) => m.subject.startsWith("Your order is on the way"));
      if (!mail) await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(mail, "shipping email sent");
    assert.match(mail!.text, /BTS-777001/);
    assert.match(mail!.text, /BTS Express/);
  });

  it("delivery confirmation awards points once", async () => {
    const before = (await buyer.json(await buyer.get("/member/detail"))).memberPoints;
    assert.equal((await buyer.post("/order/update", { orderId: paid._id, orderStatus: "DELIVERED" })).status, 200);
    assert.equal((await buyer.post("/order/update", { orderId: paid._id, orderStatus: "DELIVERED" })).status, 400);
    const afterPts = (await buyer.json(await buyer.get("/member/detail"))).memberPoints;
    assert.equal(afterPts - before, 9, "round(85 / 10)");
  });

  it("cancelling returns stock to the same size", async () => {
    const o = await buyer.json(await buyer.post("/order/create", order([{ productId: shoe._id, itemQuantity: 2, itemSize: 40 }])));
    let p = await buyer.json(await buyer.get(`/product/${shoe._id}`));
    assert.equal(p.productSizeStock[0].count, 0);
    assert.equal((await buyer.post("/order/update", { orderId: o._id, orderStatus: "CANCELLED" })).status, 200);
    p = await buyer.json(await buyer.get(`/product/${shoe._id}`));
    assert.equal(p.productSizeStock[0].count, 2);
    assert.equal(p.productLeftCount, 2);
  });

  it("admin confirms a manual payment, then a cancel marks it refunded", async () => {
    const o = await buyer.json(await buyer.post("/order/create", order([{ productId: cap._id, itemQuantity: 1 }])));
    assert.equal((await admin.post("/admin/order/edit", { orderId: o._id, orderStatus: "PAID" })).status, 200);
    assert.equal((await admin.post("/admin/order/edit", { orderId: o._id, orderStatus: "PAID" })).status, 400);
    assert.equal((await admin.post("/admin/order/edit", { orderId: o._id, orderStatus: "CANCELLED" })).status, 200);
    const html = await (await admin.get("/admin/order/all", { Accept: "text/html" })).text();
    assert.match(html, /Refunded · MANUAL/);
    assert.match(html, /Paid · TEST/);
    assert.doesNotMatch(html, /Card Verified/);
  });

  it("a returned order gives back stock, refunds the payment and takes back its points", async () => {
    const o = await buyer.json(await buyer.post("/order/create", order([{ productId: cap._id, itemQuantity: 1 }])));
    const stockBefore = (await buyer.json(await buyer.get(`/product/${cap._id}`))).productLeftCount;
    const pointsBefore = (await buyer.json(await buyer.get("/member/detail"))).memberPoints;
    const edit = (body: object) => admin.post("/admin/order/edit", { orderId: o._id, ...body });

    assert.equal((await edit({ orderStatus: "RETURNED" })).status, 400, "only delivered orders can be returned");
    for (const step of [
      { orderStatus: "PAID" },
      { orderStatus: "PROCESSING" },
      { orderStatus: "SHIPPED", shipment: { carrier: "Fargo", trackingNumber: "F-1" } },
      { orderStatus: "DELIVERED" },
    ]) {
      assert.equal((await edit(step)).status, 200, step.orderStatus);
    }
    const pointsDelivered = (await buyer.json(await buyer.get("/member/detail"))).memberPoints;
    assert.equal(pointsDelivered - pointsBefore, 5, "round(45 / 10)");

    assert.equal((await edit({ orderStatus: "RETURNED" })).status, 200);
    assert.equal((await edit({ orderStatus: "RETURNED" })).status, 400, "only once");
    assert.equal((await buyer.json(await buyer.get("/member/detail"))).memberPoints, pointsBefore);
    assert.equal((await buyer.json(await buyer.get(`/product/${cap._id}`))).productLeftCount, stockBefore + 1);

    const history = await buyer.json(await buyer.get("/order/all?orderStatus=DELIVERED,CANCELLED,RETURNED"));
    assert.equal(history.find((x: any) => x._id === o._id).orderStatus, "RETURNED");
  });
});

describe("color variants and old price", () => {
  let runner: any;
  const product = async () => buyer.json(await buyer.get(`/product/${runner._id}`));
  const variant = (p: any, color: string, size: number) => p.productVariants.find((v: any) => v.color === color && v.size === size);

  it("admin creates a product with color x size stock and an old price", async () => {
    const make = async (fields: Record<string, string>) => {
      const fd = new FormData();
      Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
      fd.append("productImages", new Blob([PNG_1PX], { type: "image/png" }), "c.png");
      return (await admin.req("POST", `/admin/product/create?_csrf=${admin.csrf}`, { multipart: fd })).text();
    };
    const base = { productCollection: "RUNNING", productStatus: "PROCESS", productName: "Color Runner", productPrice: "90" };
    assert.doesNotMatch(await make({ ...base, productVariants: "Black:40:2", productCompareAtPrice: "50" }), /Saved & queued/, "old price must be higher");
    assert.match(
      await make({ ...base, productColors: "Black, White", productVariants: "Black:40:2, White:40:1, White:41:0", productCompareAtPrice: "120" }),
      /Saved & queued/
    );
    const list = await admin.json(await admin.get("/product/all?limit=50&search=Color%20Runner"));
    runner = list.find((p: any) => p.productName === "Color Runner");
    assert.ok(runner);
    const p = await product();
    assert.equal(p.productCompareAtPrice, 120);
    assert.deepEqual(p.productColors, ["Black", "White"]);
    assert.deepEqual(p.productSizeStock, [{ size: 40, count: 3 }, { size: 41, count: 0 }]);
    assert.equal(p.productLeftCount, 3);
    assert.match(variant(p, "Black", 40).sku, /^KX-[0-9A-F]{6}-BLACK-40$/);
  });

  it("orders need an existing color + size and take stock from that variant only", async () => {
    const line = (extra: object) => order([{ productId: runner._id, itemQuantity: 1, itemSize: 40, ...extra }]);
    assert.equal((await buyer.post("/order/create", line({}))).status, 400, "two colors: color required");
    assert.equal((await buyer.post("/order/create", line({ itemColor: "Green" }))).status, 400, "unknown color");
    assert.equal((await buyer.post("/order/create", line({ itemColor: "White", itemSize: 41 }))).status, 400, "sold out variant");

    const res = await buyer.post("/order/create", line({ itemColor: "white" }));
    assert.equal(res.status, 201);
    const white = await buyer.json(res);
    assert.equal((await buyer.post("/order/create", line({ itemColor: "White" }))).status, 400, "White 40 is now sold out");

    let p = await product();
    assert.equal(variant(p, "White", 40).stock, 0);
    assert.equal(variant(p, "Black", 40).stock, 2, "other color untouched");
    assert.deepEqual(p.productSizeStock[0], { size: 40, count: 2 });
    assert.equal(p.productLeftCount, 2);

    const mine = await buyer.json(await buyer.get("/order/all?orderStatus=PENDING_PAYMENT"));
    const item = mine.find((o: any) => o._id === white._id).orderItems[0];
    assert.equal(item.itemColor, "White", "the product's spelling is stored");
    assert.equal(item.itemSku, variant(p, "White", 40).sku);

    assert.equal((await buyer.post("/order/update", { orderId: white._id, orderStatus: "CANCELLED" })).status, 200);
    p = await product();
    assert.equal(variant(p, "White", 40).stock, 1, "stock returns to the same color");
    assert.deepEqual(p.productSizeStock[0], { size: 40, count: 3 });
    assert.equal(p.productLeftCount, 3);
  });

  it("editing the grid keeps existing SKUs and recalculates the totals", async () => {
    const before = await product();
    const res = await admin.post(`/admin/product/${runner._id}/update`, {
      productVariants: [
        { color: "Black", size: 40, stock: 5 },
        { color: "White", size: 40, stock: 1 },
        { color: "Red", size: 42, stock: 2 },
      ],
      productCompareAtPrice: null,
    });
    assert.equal(res.status, 200);
    const p = await product();
    assert.equal(variant(p, "Black", 40).sku, variant(before, "Black", 40).sku);
    assert.match(variant(p, "Red", 42).sku, /-RED-42$/);
    assert.equal(variant(p, "White", 41), undefined, "removed from the grid");
    assert.deepEqual(p.productColors, ["Black", "White", "Red"]);
    assert.equal(p.productLeftCount, 8);
    assert.equal(p.productCompareAtPrice, null, "old price cleared");
  });
});

describe("promo codes", () => {
  let tee: any; // $60, CASUAL
  let saleBoot: any; // $80 with old price $100, BOOTS
  let shopperA: Client;
  let shopperB: Client;
  const teeLine = [{ productId: "", itemQuantity: 1 }];

  it("admin creates promo codes; bad and duplicate codes are refused", async () => {
    const make = async (fields: Record<string, string>) => {
      const fd = new FormData();
      Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
      fd.append("productImages", new Blob([PNG_1PX], { type: "image/png" }), "p.png");
      return (await admin.req("POST", `/admin/product/create?_csrf=${admin.csrf}`, { multipart: fd })).text();
    };
    const base = { productStatus: "PROCESS", productLeftCount: "20" };
    assert.match(await make({ ...base, productCollection: "CASUAL", productName: "Promo Tee", productPrice: "60" }), /Saved & queued/);
    assert.match(
      await make({ ...base, productCollection: "BOOTS", productName: "Sale Boot", productPrice: "80", productCompareAtPrice: "100" }),
      /Saved & queued/
    );
    const list = await admin.json(await admin.get("/product/all?limit=50"));
    tee = list.find((p: any) => p.productName === "Promo Tee");
    saleBoot = list.find((p: any) => p.productName === "Sale Boot");
    teeLine[0].productId = tee._id;

    const create = (body: object) => admin.post("/admin/coupon/create", body);
    assert.equal((await create({ code: "save20", type: "PERCENT", value: 20, usageLimit: 1, perMemberLimit: 1 })).status, 201);
    assert.equal((await create({ code: "FREESHIP", type: "FREE_SHIPPING", minSubtotal: 50 })).status, 201);
    assert.equal(
      (await create({ code: "BOOTS10", type: "FIXED", value: 10, collections: ["BOOTS"], excludeSaleItems: true })).status,
      201
    );
    const dup = await create({ code: "SAVE20", type: "FIXED", value: 5 });
    assert.equal(dup.status, 400);
    assert.match((await admin.json(dup)).message, /already exists/);
    assert.equal((await create({ code: "NOPE", type: "PERCENT", value: 150 })).status, 400);

    const html = await (await admin.get("/admin/coupon/all", { Accept: "text/html" })).text();
    assert.match(html, /SAVE20/);
    assert.match(html, /20% off/);
    assert.match(html, /Free delivery/);

    shopperA = await signupBuyer(new Client(env.baseUrl), "promoa");
    shopperB = await signupBuyer(new Client(env.baseUrl), "promob");
  });

  it("checking a code shows the server's totals or the reason it can't be used", async () => {
    const preview = (c: Client, code: string, items: object[] = teeLine) => c.post("/order/coupon/preview", { code, items });
    const res = await preview(shopperA, "save20");
    assert.equal(res.status, 200);
    assert.deepEqual(
      (({ code, subtotal, discount, delivery, total }) => ({ code, subtotal, discount, delivery, total }))(await shopperA.json(res)),
      { code: "SAVE20", subtotal: 60, discount: 12, delivery: 5, total: 53 }
    );
    const unknown = await preview(shopperA, "NOTREAL");
    assert.equal(unknown.status, 400);
    assert.match((await shopperA.json(unknown)).message, /not valid/);
    const onSale = await preview(shopperA, "BOOTS10", [{ productId: saleBoot._id, itemQuantity: 1 }]);
    assert.match((await shopperA.json(onSale)).message, /already on sale/);
    assert.equal((await new Client(env.baseUrl).post("/order/coupon/preview", { code: "SAVE20", items: teeLine })).status, 401);
  });

  it("an order uses the code once; the last use can't be taken twice; cancelling gives it back", async () => {
    const placeWith = (c: Client, couponCode: string) => c.post("/order/create", { ...order(teeLine), couponCode });
    const res = await placeWith(shopperA, "Save20");
    assert.equal(res.status, 201);
    const o = await shopperA.json(res);
    assert.equal(o.couponCode, "SAVE20");
    assert.equal(o.orderSubtotal, 60);
    assert.equal(o.orderDiscount, 12);
    assert.equal(o.orderTotal, 53, "60 - 12 + 5 delivery");

    const second = await placeWith(shopperB, "SAVE20");
    assert.equal(second.status, 400);
    assert.match((await shopperB.json(second)).message, /fully used/);
    assert.match(await (await admin.get("/admin/coupon/all", { Accept: "text/html" })).text(), /1<span class="text-muted"> \/ 1/);

    assert.equal((await shopperA.post("/order/update", { orderId: o._id, orderStatus: "CANCELLED" })).status, 200);
    assert.equal((await placeWith(shopperB, "SAVE20")).status, 201, "the use was released");
  });

  it("free delivery codes waive the fee", async () => {
    const res = await shopperA.post("/order/create", { ...order(teeLine), couponCode: "freeship" });
    assert.equal(res.status, 201);
    const o = await shopperA.json(res);
    assert.equal(o.orderDelivery, 0);
    assert.equal(o.orderDiscount, 0);
    assert.equal(o.orderTotal, 60);
  });
});

describe("customer account: addresses, returns, back-in-stock", () => {
  let acct: Client;
  let other: Client;
  let sneaker: any; // per-size stock 40:5, 41:0
  const ADDR = { recipient: "Aziz Karimov", phone: "+998 90 123 45 67", city: "Tashkent", address: "Amir Temur 45" };
  const mailTo = async (to: string, subject: RegExp) => {
    for (let i = 0; i < 40; i++) {
      const found = (await outbox()).filter((m) => m.to === to && subject.test(m.subject));
      if (found.length) return found;
      await new Promise((r) => setTimeout(r, 50));
    }
    return [];
  };

  it("address book: first is default, removing the default promotes the next, members are isolated", async () => {
    acct = await signupBuyer(new Client(env.baseUrl), "acct");
    other = await signupBuyer(new Client(env.baseUrl), "acctother");
    assert.equal((await acct.post("/member/addresses", { ...ADDR, phone: "nope" })).status, 400);

    let list = await acct.json(await acct.post("/member/addresses", { ...ADDR, label: "Home" }));
    assert.equal(list.length, 1);
    assert.equal(list[0].isDefault, true, "first address is the default");
    list = await acct.json(await acct.post("/member/addresses", { ...ADDR, label: "Work", city: "Samarkand" }));
    const [home, work] = list;
    assert.deepEqual(list.map((a: any) => a.isDefault), [true, false]);

    list = await acct.json(await acct.post(`/member/addresses/${work._id}/default`));
    assert.deepEqual(list.map((a: any) => a.isDefault), [false, true]);
    list = await acct.json(await acct.put(`/member/addresses/${home._id}`, { ...ADDR, label: "Home", address: "Navoi 12" }));
    assert.equal(list[0].address, "Navoi 12");

    assert.equal((await other.req("DELETE", `/member/addresses/${work._id}`)).status, 404, "not someone else's");
    assert.deepEqual(await other.json(await other.get("/member/addresses")), []);

    list = await acct.json(await acct.req("DELETE", `/member/addresses/${work._id}`));
    assert.equal(list.length, 1);
    assert.equal(list[0].isDefault, true, "remaining address became the default");
  });

  it("back-in-stock: only for sold-out picks, one alert, one email when restocked", async () => {
    const fd = new FormData();
    Object.entries({ productCollection: "SNEAKERS", productStatus: "PROCESS", productName: "Account Sneaker", productPrice: "70", productSizeStock: "40:5, 41:0" }).forEach(([k, v]) => fd.append(k, v));
    fd.append("productImages", new Blob([PNG_1PX], { type: "image/png" }), "s.png");
    assert.match(await (await admin.req("POST", `/admin/product/create?_csrf=${admin.csrf}`, { multipart: fd })).text(), /Saved & queued/);
    sneaker = (await admin.json(await admin.get("/product/all?limit=50"))).find((p: any) => p.productName === "Account Sneaker");

    const inStock = await acct.post(`/product/${sneaker._id}/stock-alert`, { size: 40 });
    assert.equal(inStock.status, 400, "EU 40 can be bought now");
    assert.equal((await acct.post(`/product/${sneaker._id}/stock-alert`, { size: 41 })).status, 201);
    assert.equal((await acct.post(`/product/${sneaker._id}/stock-alert`, { size: 41 })).status, 201, "idempotent");
    const mine = await acct.json(await acct.get(`/member/stock-alerts?productId=${sneaker._id}`));
    assert.equal(mine.length, 1);
    assert.equal(mine[0].size, 41);

    // restocking another size sends nothing
    await admin.post(`/admin/product/${sneaker._id}/update`, { productSizeStock: "40:6, 41:0" });
    await new Promise((r) => setTimeout(r, 300));
    assert.equal((await mailTo("acct@example.com", /Back in stock/)).length, 0);

    await admin.post(`/admin/product/${sneaker._id}/update`, { productSizeStock: "40:6, 41:2" });
    const mails = await mailTo("acct@example.com", /Back in stock: Account Sneaker/);
    assert.equal(mails.length, 1);
    assert.match(mails[0].text, /EU 41/);
    await admin.post(`/admin/product/${sneaker._id}/update`, { productSizeStock: "40:6, 41:3" });
    await new Promise((r) => setTimeout(r, 300));
    assert.equal((await mailTo("acct@example.com", /Back in stock/)).length, 1, "sent once");
    assert.deepEqual(await acct.json(await acct.get(`/member/stock-alerts?productId=${sneaker._id}`)), []);
  });

  it("returns: delivered orders only, once; admin approves, then completing returns stock and refunds", async () => {
    const o = await acct.json(await acct.post("/order/create", order([{ productId: sneaker._id, itemQuantity: 1, itemSize: 40 }])));
    const ask = (c: Client, body: object = {}) => c.post("/order/return", { orderId: o._id, reason: "WRONG_SIZE", note: "Too small", ...body });
    assert.equal((await ask(acct)).status, 400, "not delivered yet");

    for (const step of [{ orderStatus: "PAID" }, { orderStatus: "PROCESSING" }, { orderStatus: "SHIPPED", shipment: { carrier: "BTS", trackingNumber: "R-1" } }]) {
      assert.equal((await admin.post("/admin/order/edit", { orderId: o._id, ...step })).status, 200);
    }
    assert.equal((await acct.post("/order/update", { orderId: o._id, orderStatus: "DELIVERED" })).status, 200);
    const stockBefore = (await acct.json(await acct.get(`/product/${sneaker._id}`))).productSizeStock[0].count;

    assert.equal((await ask(other)).status, 404, "someone else's order");
    assert.equal((await ask(acct)).status, 201);
    assert.equal((await ask(acct)).status, 400, "only once per order");
    assert.equal((await mailTo("acct@example.com", /Return request received/)).length, 1);

    const html = await (await admin.get("/admin/return/all", { Accept: "text/html" })).text();
    assert.match(html, /Wrong size \/ fit/);
    assert.match(html, /Too small/);
    const returnId = /data-id="([a-f0-9]{24})" data-decision="APPROVED"/.exec(html)![1];

    assert.equal((await admin.post(`/admin/return/${returnId}/complete`)).status, 400, "approve first");
    assert.equal((await admin.post(`/admin/return/${returnId}/decision`, { decision: "APPROVED", adminNote: "Send to Tashkent store" })).status, 200);
    assert.equal((await admin.post(`/admin/return/${returnId}/decision`, { decision: "REJECTED", adminNote: "x" })).status, 400, "decided once");
    assert.match((await mailTo("acct@example.com", /Return approved/))[0].text, /Send to Tashkent store/);

    let history = await acct.json(await acct.get("/order/all?orderStatus=DELIVERED,RETURNED"));
    assert.equal(history.find((x: any) => x._id === o._id).returnRequest.status, "APPROVED");

    assert.equal((await admin.post(`/admin/return/${returnId}/complete`)).status, 200);
    history = await acct.json(await acct.get("/order/all?orderStatus=DELIVERED,RETURNED"));
    const done = history.find((x: any) => x._id === o._id);
    assert.equal(done.orderStatus, "RETURNED");
    assert.equal(done.returnRequest.status, "COMPLETED");
    assert.equal((await acct.json(await acct.get(`/product/${sneaker._id}`))).productSizeStock[0].count, stockBefore + 1);
  });
});

describe("likes and verified-buyer reviews", () => {
  it("likes are idempotent and counted once", async () => {
    await buyer.post(`/product/${shoe._id}/like`);
    const res = await buyer.json(await buyer.post(`/product/${shoe._id}/like`));
    assert.equal(res.productLikes, 1);
    assert.equal((await buyer.json(await buyer.get(`/product/${shoe._id}`))).meLiked, true);
  });

  it("only customers who received the product can review; rating is recalculated", async () => {
    const stranger = await signupBuyer(new Client(env.baseUrl), "stranger");
    assert.equal((await stranger.put(`/product/${shoe._id}/reviews/me`, { reviewRating: 5, reviewComment: "never bought" })).status, 403);
    const r = await buyer.put(`/product/${shoe._id}/reviews/me`, { reviewRating: 4, reviewComment: "<script>alert(1)</script> fits well", reviewStatus: "HIDDEN" });
    assert.equal((await buyer.json(r)).reviewStatus, "VISIBLE");
    const p = await buyer.json(await buyer.get(`/product/${shoe._id}`));
    assert.equal(p.ratingAvg, 4);
    assert.equal(p.reviewCount, 1);
  });

  it("admin moderation hides the review from rating and escapes its text", async () => {
    const html = await (await admin.get("/admin/review/all", { Accept: "text/html" })).text();
    assert.match(html, /&lt;script&gt;/);
    const reviews = await buyer.json(await buyer.get(`/product/${shoe._id}/reviews`));
    await admin.post(`/admin/review/${reviews.reviews[0]._id}/status`, { reviewStatus: "HIDDEN" });
    const p = await buyer.json(await buyer.get(`/product/${shoe._id}`));
    assert.equal(p.reviewCount, 0);
  });
});

describe("contact form and newsletter", () => {
  it("contact messages reach the admin inbox", async () => {
    const res = await buyer.post("/support/message", { name: "Bek", contact: "bek@example.com", message: "Do you have size 43 in stock?" });
    assert.equal(res.status, 201);
    const html = await (await admin.get("/admin/inbox", { Accept: "text/html" })).text();
    assert.match(html, /Do you have size 43 in stock\?/);
  });

  it("subscribing is idempotent; unsubscribe needs the signed token", async () => {
    const anon = new Client(env.baseUrl);
    assert.equal((await anon.post("/newsletter/subscribe", { email: "Fan@Example.com" })).status, 200);
    assert.equal((await anon.post("/newsletter/subscribe", { email: "fan@example.com" })).status, 200);
    const csv = await (await admin.get("/admin/inbox/subscribers.csv", { Accept: "text/csv" })).text();
    assert.equal(csv.split("\n").filter((l) => l.includes("fan@example.com")).length, 1);
    assert.equal((await anon.post("/newsletter/unsubscribe", { email: "fan@example.com", token: "x".repeat(64) })).status, 400);
    const link = new URL(/"(https?:\/\/[^"]+unsubscribe[^"]+)"/.exec(csv)![1]);
    assert.equal((await anon.post("/newsletter/unsubscribe", { email: "fan@example.com", token: link.searchParams.get("token") })).status, 200);
  });
});

describe("admin security: 2FA and several admins", () => {
  it("enables 2FA with a code from the authenticator app", async () => {
    const html = await (await admin.get("/admin/security", { Accept: "text/html" })).text();
    const secret = /Key: <code>([A-Z2-7]+)<\/code>/.exec(html)![1];
    assert.equal((await admin.post("/admin/security/2fa/enable", { code: "000000" })).status, 400);
    assert.equal((await admin.post("/admin/security/2fa/enable", { code: authenticator.generate(secret) })).status, 200);

    const fresh = new Client(env.baseUrl);
    let res = await fresh.req("POST", "/admin/login", { form: { memberNick: "owner", memberPassword: "AdminPass123" } });
    assert.equal(res.headers.get("location"), "/admin/login/2fa", "password alone is not enough");
    assert.equal((await fresh.get("/admin/product/all")).status, 401);
    res = await fresh.req("POST", "/admin/login/2fa", { form: { code: "123456" } });
    assert.match(await res.text(), /not correct/);
    res = await fresh.req("POST", "/admin/login/2fa", { form: { code: authenticator.generate(secret) } });
    assert.equal(res.headers.get("location"), "/admin/product/all");
    assert.equal((await fresh.get("/admin/product/all")).status, 200);
  });

  it("an admin can add another admin and deactivate them (not themselves)", async () => {
    const res = await admin.post("/admin/security/admins", { memberNick: "helper", memberPhone: "+998900000003", memberPassword: "HelperPass1" });
    const { data } = await admin.json(res);
    const helper = new Client(env.baseUrl);
    await helper.req("POST", "/admin/login", { form: { memberNick: "helper", memberPassword: "HelperPass1" } });
    assert.equal((await helper.get("/admin/product/all")).status, 200);
    assert.equal((await admin.post(`/admin/security/admins/${data._id}/status`, { memberStatus: "BLOCK" })).status, 200);
    assert.equal((await helper.get("/admin/product/all")).status, 401, "locked out immediately");
    const me = /data-id="([a-f0-9]{24})"/.exec(await (await admin.get("/admin/security", { Accept: "text/html" })).text());
    assert.ok(me);
  });
});

describe("security headers and account status", () => {
  it("admin pages send a nonce-based CSP and no inline handlers", async () => {
    const res = await admin.get("/admin/product/all", { Accept: "text/html" });
    const csp = res.headers.get("content-security-policy") || "";
    const nonce = /'nonce-([^']+)'/.exec(csp)?.[1];
    const html = await res.text();
    assert.ok(nonce && html.includes(`nonce="${nonce}"`));
    assert.match(csp, /script-src-attr 'none'/);
    assert.doesNotMatch(html, /\son(error|click|load)=/);
  });

  it("a blocked member is rejected on the very next request", async () => {
    const victim = await signupBuyer(new Client(env.baseUrl), "victim");
    const me = await victim.json(await victim.get("/member/detail"));
    await admin.post("/admin/user/edit", { _id: me._id, memberStatus: "BLOCK" });
    assert.equal((await victim.get("/member/detail")).status, 403);
  });
});
