const chunkSize = 2_000_000;

export async function stageEditorialUpload(importsEndpoint: string, file: File, password: string) {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const digest = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  for (let offset = 0; offset < file.size; offset += chunkSize) {
    const response = await fetch(`${importsEndpoint}/staged/${digest}/${offset / chunkSize}?size=${file.size}`, {
      method: "PUT",
      headers: { "Content-Type": "application/octet-stream", "X-Knowledge-Admin": password },
      body: file.slice(offset, offset + chunkSize),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error || "檔案分段傳送失敗，請重新選擇檔案");
    }
  }
  return digest;
}
