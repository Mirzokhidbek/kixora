import "dotenv/config";
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { env } from "../../src/libs/config";
import { MemberStatus, MemberType } from "../../src/libs/enums/member.enum";

async function syncAiDelete(productId: string): Promise<void> {
  try {
    await fetch(`${env.aiAgentUrl}/internal/ai/catalog/${encodeURIComponent(productId)}`, {
      method: "DELETE",
      headers: { "X-Internal-Secret": env.internalApiSecret },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Best-effort cleanup if AI service is offline
  }
}

async function run() {
  const [cmd, ...args] = process.argv.slice(2);

  if (cmd === "verify-jwt-not-in-checkpoints") {
    const token = args[0] || "";
    if (!token || token.length < 20) {
      throw new Error("A valid JWT string is required for checkpoint inspection.");
    }
    const dbPath = path.resolve(__dirname, "../../ai-agent/data/checkpoints.db");
    if (!fs.existsSync(dbPath)) {
      throw new Error(`checkpoints.db not found at ${dbPath}`);
    }
    const raw = fs.readFileSync(dbPath);
    const occurrences = raw.includes(Buffer.from(token, "utf8")) ? 1 : 0;
    console.log(JSON.stringify({ dbBytes: raw.length, jwtOccurrences: occurrences }));
    if (occurrences !== 0) {
      process.exitCode = 1;
    }
    return;
  }

  await mongoose.connect(env.mongoUrl);
  const db = mongoose.connection.db!;

  try {
    if (cmd === "create-temp-admin") {
      const nick = args[0];
      const password = args[1];
      if (!nick || !password) throw new Error("Usage: create-temp-admin <nick> <password>");
      const passwordHash = await bcrypt.hash(password, 10);
      await db.collection("members").deleteMany({ memberNick: nick });
      const inserted = await db.collection("members").insertOne({
        memberNick: nick,
        memberPhone: "+821000009999",
        memberPassword: passwordHash,
        memberType: MemberType.RESTAURANT,
        memberStatus: MemberStatus.ACTIVE,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      console.log(JSON.stringify({ created: true, adminId: String(inserted.insertedId), memberNick: nick }));
      return;
    }

    if (cmd === "cleanup") {
      const qaMembers = await db
        .collection("members")
        .find({
          $or: [
            { memberNick: /^qa_(?:e2e|admin_e2e)_/i },
            { memberEmail: /@kixora\.test$/i },
          ],
        })
        .project({ _id: 1 })
        .toArray();
      const qaMemberIds = qaMembers.map((m) => m._id);

      const qaProducts = await db
        .collection("products")
        .find({ productName: "QA E2E Aero Pulse" })
        .project({ _id: 1 })
        .toArray();
      const qaProductIds = qaProducts.map((p) => p._id);

      for (const pid of qaProductIds) {
        await syncAiDelete(String(pid));
      }

      if (qaMemberIds.length > 0) {
        const qaOrders = await db
          .collection("orders")
          .find({ memberId: { $in: qaMemberIds } })
          .project({ _id: 1 })
          .toArray();
        const qaOrderIds = qaOrders.map((o) => o._id);

        if (qaOrderIds.length > 0) {
          await db.collection("orderitems").deleteMany({ orderId: { $in: qaOrderIds } });
          await db.collection("payments").deleteMany({ orderId: { $in: qaOrderIds } });
          await db.collection("orders").deleteMany({ _id: { $in: qaOrderIds } });
        }
        await db.collection("productlikes").deleteMany({ memberId: { $in: qaMemberIds } });
        await db.collection("productreviews").deleteMany({ memberId: { $in: qaMemberIds } });
        await db.collection("views").deleteMany({ memberId: { $in: qaMemberIds } });
        await db.collection("accounttokens").deleteMany({ memberId: { $in: qaMemberIds } });
        await db.collection("members").deleteMany({ _id: { $in: qaMemberIds } });
      }

      if (qaProductIds.length > 0) {
        await db.collection("orderitems").deleteMany({ productId: { $in: qaProductIds } });
        await db.collection("productlikes").deleteMany({ productRefId: { $in: qaProductIds } });
        await db.collection("productreviews").deleteMany({ productId: { $in: qaProductIds } });
        await db.collection("views").deleteMany({ viewRefId: { $in: qaProductIds } });
        await db.collection("products").deleteMany({ _id: { $in: qaProductIds } });
      }

      await db.collection("supportmessages").deleteMany({
        $or: [{ contact: /@kixora\.test$/i }, { name: /^QA /i }],
      });
      await db.collection("subscribers").deleteMany({ email: /@kixora\.test$/i });

      // Remove QA Express admin sessions only if any matched
      const allSessions = await db.collection("sessions").find({}).toArray();
      for (const s of allSessions) {
        const nick = String((s as any)?.session?.member?.memberNick || "");
        if (/^qa_admin_e2e_/i.test(nick)) {
          await db.collection("sessions").deleteOne({ _id: s._id });
        }
      }

      const [qaMembersLeft, qaProductsLeft, activeProcessProducts, remainingAdmins] = await Promise.all([
        db.collection("members").countDocuments({
          $or: [
            { memberNick: /^qa_(?:e2e|admin_e2e)_/i },
            { memberEmail: /@kixora\.test$/i },
          ],
        }),
        db.collection("products").countDocuments({ productName: "QA E2E Aero Pulse" }),
        db.collection("products").countDocuments({ productStatus: "PROCESS" }),
        db.collection("members")
          .find({ memberType: MemberType.RESTAURANT })
          .project({ memberNick: 1 })
          .toArray(),
      ]);

      console.log(
        JSON.stringify({
          qaMembersLeft,
          qaProductsLeft,
          activeProcessProducts,
          remainingAdminNicks: remainingAdmins.map((a) => a.memberNick),
        })
      );
      return;
    }

    if (cmd === "inspect-state") {
      const [activeProcessProducts, qaMembersLeft, qaProductsLeft] = await Promise.all([
        db.collection("products").countDocuments({ productStatus: "PROCESS" }),
        db.collection("members").countDocuments({
          $or: [
            { memberNick: /^qa_(?:e2e|admin_e2e)_/i },
            { memberEmail: /@kixora\.test$/i },
          ],
        }),
        db.collection("products").countDocuments({ productName: "QA E2E Aero Pulse" }),
      ]);
      console.log(JSON.stringify({ activeProcessProducts, qaMembersLeft, qaProductsLeft }));
      return;
    }

    throw new Error(`Unknown command: ${cmd}`);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
