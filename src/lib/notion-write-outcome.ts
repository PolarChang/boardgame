/** After dispatch, only an explicit rejection proves the remote write did not land. */
export function isUncertainNotionWrite(error: unknown): boolean {
  if (!error || typeof error !== "object") return true;
  const code = "code" in error ? error.code : undefined;
  return !(typeof code === "string" && [
    "validation_error", "invalid_request", "invalid_json", "unauthorized",
    "restricted_resource", "object_not_found", "rate_limited",
  ].includes(code));
}
