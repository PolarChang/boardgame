const chunkSize = 2_000_000;
const maxConcurrentChunks = 3;

export async function stageEditorialUpload(importsEndpoint: string, file: File, password: string) {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const digest = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  const totalParts = Math.ceil(file.size / chunkSize);
  let nextPart = 0;
  let failure: Error | null = null;
  async function worker() {
    while (!failure) {
      const part = nextPart++;
      if (part >= totalParts) return;
      const offset = part * chunkSize;
      const response = await fetch(`${importsEndpoint}/staged/${digest}/${part}?size=${file.size}`, {
        method: "PUT",
        headers: { "Content-Type": "application/octet-stream", "X-Knowledge-Admin": password },
        body: file.slice(offset, offset + chunkSize),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        failure = new Error(result.error || "檔案分段傳送失敗，請重新選擇檔案");
        return;
      }
    }
  }
  const concurrency = Math.min(maxConcurrentChunks, Math.max(1, totalParts));
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  if (failure) throw failure;
  return digest;
}
