import { NextResponse } from "next/server";
import { RuleError } from "@/lib/rule-error";

export function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Turn a broken rule into a response, or null for any other error. */
export function ruleErrorResponse(error: unknown) {
  return error instanceof RuleError ? errorResponse(error.message, error.status) : null;
}
