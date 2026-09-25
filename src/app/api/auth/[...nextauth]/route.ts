import type { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { withSignInDiagnosis } from "@/lib/sign-in-problem";

export const GET = (request: NextRequest) => withSignInDiagnosis(() => handlers.GET(request));
export const POST = (request: NextRequest) => withSignInDiagnosis(() => handlers.POST(request));
