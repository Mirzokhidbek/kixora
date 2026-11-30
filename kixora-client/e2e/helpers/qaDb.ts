import { execFileSync } from "child_process";
import path from "path";

const REPO_ROOT = path.resolve(process.cwd(), "..");
const TOOL_PATH = path.resolve(REPO_ROOT, "test/e2e/qaDbTool.ts");

function runTool(args: string[]): Record<string, any> {
  const stdout = execFileSync(
    "node",
    ["--require", "ts-node/register", TOOL_PATH, ...args],
    {
      cwd: REPO_ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  const lines = stdout.trim().split("\n").filter(Boolean);
  return JSON.parse(lines[lines.length - 1] || "{}");
}

export function createTempQaAdmin(nick: string, password: string): { adminId: string; memberNick: string } {
  return runTool(["create-temp-admin", nick, password]) as { adminId: string; memberNick: string };
}

export function cleanupQaData(): {
  qaMembersLeft: number;
  qaProductsLeft: number;
  activeProcessProducts: number;
  remainingAdminNicks: string[];
} {
  return runTool(["cleanup"]) as {
    qaMembersLeft: number;
    qaProductsLeft: number;
    activeProcessProducts: number;
    remainingAdminNicks: string[];
  };
}

export function verifyJwtAbsentFromCheckpoints(token: string): { dbBytes: number; jwtOccurrences: number } {
  return runTool(["verify-jwt-not-in-checkpoints", token]) as { dbBytes: number; jwtOccurrences: number };
}

export function inspectQaDbState(): {
  activeProcessProducts: number;
  qaMembersLeft: number;
  qaProductsLeft: number;
} {
  return runTool(["inspect-state"]) as {
    activeProcessProducts: number;
    qaMembersLeft: number;
    qaProductsLeft: number;
  };
}
