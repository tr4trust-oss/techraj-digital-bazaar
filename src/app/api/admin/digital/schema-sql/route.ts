import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { requireAdmin } from "@/lib/adminAuth";

export async function GET() {
  try {
    const ctx = await requireAdmin();
    if (ctx instanceof NextResponse) return ctx;

    const sqlPath = path.join(
      process.cwd(),
      "database",
      "migrations",
      "011_digital_delivery_system.sql",
    );
    const sql = await readFile(sqlPath, "utf8");
    return NextResponse.json({ sql });
  } catch (error: any) {
    console.error("[admin/digital/schema-sql] error:", error?.message);
    return NextResponse.json(
      { error: "Unable to read migration 011 SQL file." },
      { status: 500 },
    );
  }
}
