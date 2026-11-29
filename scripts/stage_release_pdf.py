"""Stage a reviewed PDF for public release using the authenticated editorial endpoint."""
import hashlib
from urllib.request import Request, urlopen


def stage_release_pdf(editorial_url, origin, cookie, data):
    if not 0 < len(data) <= 50_000_000:
        raise ValueError("PDF must be between 1 byte and 50 MB")
    digest = hashlib.sha256(data).hexdigest()
    chunk_size = 2_000_000
    for offset in range(0, len(data), chunk_size):
        path = f"{editorial_url}/imports/staged/{digest}/{offset // chunk_size}?size={len(data)}"
        request = Request(path, method="PUT", data=data[offset:offset + chunk_size],
                          headers={"Origin": origin, "Cookie": cookie, "Content-Type": "application/octet-stream"})
        with urlopen(request, timeout=45) as response:
            response.read()
    return digest
