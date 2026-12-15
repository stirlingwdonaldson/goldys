import { NextResponse } from "next/server";

export function GET() {
  if (process.env.DESIGN_PREVIEW !== "1") return new NextResponse(null, { status: 404 });
  return NextResponse.json({
    displayName: "Design Preview",
    department: "ALL",
    seniority: "OWNER",
    mustChangePassword: false,
  });
}
