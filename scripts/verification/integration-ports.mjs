// One offset keeps the browser, Next server and fixture API on the same pair.
const offset = Number(process.env.VERIFICATION_INTEGRATION_PORT_OFFSET ?? 0);
if (!Number.isInteger(offset) || offset < 0 || offset > 65535 - 8027) {
  throw new Error("Invalid integration port offset");
}
export const integrationFrontPort = 3027 + offset;
export const integrationBackPort = 8027 + offset;
export const front = "http://127.0.0.1:" + integrationFrontPort;
export const back = "http://127.0.0.1:" + integrationBackPort;
