/**
 * One-off migration to the order lifecycle introduced with PENDING_PAYMENT/PAID/.../RETURNED.
 *
 *   npm run orders:migrate                 -> dry run: counts what would change
 *   npm run orders:migrate -- --apply      -> renames statuses and seeds statusHistory
 *   npm run orders:migrate -- --apply --down -> reverts statuses to PAUSE/PROCESS/FINISH/DELETE
 *
 * Old -> new: PAUSE -> PENDING_PAYMENT, PROCESS -> PAID, FINISH -> DELIVERED, DELETE -> CANCELLED.
 * Orders without a history get one entry for their current status, dated at their last update.
 * --down works on the raw collection: it is meant to run with the previous code version.
 */
import "dotenv/config";
import mongoose from "mongoose";
import { env } from "../libs/config";
import { LEGACY_ORDER_STATUS, OrderStatus } from "../libs/enums/order.enum";

const APPLY = process.argv.includes("--apply");
const DOWN = process.argv.includes("--down");

async function main() {
  await mongoose.connect(env.mongoUrl);
  const orders = mongoose.connection.collection("orders");
  console.log(`${APPLY ? "APPLY" : "DRY RUN (add --apply to make changes)"} · ${DOWN ? "new -> old" : "old -> new"}`);

  const pairs = Object.entries(LEGACY_ORDER_STATUS).map(([oldStatus, newStatus]) =>
    DOWN ? { from: newStatus as string, to: oldStatus } : { from: oldStatus, to: newStatus as string }
  );

  for (const { from, to } of pairs) {
    const count = await orders.countDocuments({ orderStatus: from });
    console.log(`  ${from.padEnd(16)} -> ${to.padEnd(16)} ${count} order(s)`);
    if (APPLY && count) await orders.updateMany({ orderStatus: from }, { $set: { orderStatus: to } });
  }

  if (DOWN) {
    // Statuses that have no old equivalent cannot be reverted automatically
    const newOnly = [OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.RETURNED];
    const stranded = await orders.countDocuments({ orderStatus: { $in: newOnly } });
    if (stranded) console.warn(`  ! ${stranded} order(s) in ${newOnly.join("/")} have no old status; fix them by hand`);
  } else {
    const missingHistory = { $or: [{ statusHistory: { $exists: false } }, { statusHistory: { $size: 0 } }] };
    const count = await orders.countDocuments(missingHistory);
    console.log(`  history seeded for ${count} order(s)`);
    if (APPLY && count) {
      await orders.updateMany(missingHistory, [
        {
          $set: {
            statusHistory: [
              { status: "$orderStatus", at: { $ifNull: ["$updatedAt", "$createdAt"] }, actor: "system", note: "Migrated" },
            ],
          },
        },
      ]);
    }
  }

  const unknown = await orders.distinct("orderStatus", {
    orderStatus: { $nin: DOWN ? Object.keys(LEGACY_ORDER_STATUS) : Object.values(OrderStatus) },
  });
  if (APPLY && unknown.length) console.warn("  ! orders with unexpected statuses:", unknown);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
