import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "vitrip",
    mockAi: process.env.MOCK_AI === "true",
  });
}
