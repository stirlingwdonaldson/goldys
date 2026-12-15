import { NextResponse } from "next/server";

// Design-preview stub for /api/me (see `bun run design`). Returns 404 unless
// DESIGN_PREVIEW=1, so it is inert in normal dev and production builds.
export function GET() {
  if (process.env.DESIGN_PREVIEW !== "1") return new NextResponse(null, { status: 404 });
  return NextResponse.json({
    displayName: "Design Preview",
    department: "ALL",
    seniority: "OWNER",
    mustChangePassword: false,
  });
}
