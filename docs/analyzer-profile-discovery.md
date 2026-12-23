# F22 personal profile / discovery snapshot
The new profile is designed for the current collection and any future imported collection, without changing the existing rating storage. This release does not implement BGG account import.

Rebuild the bounded metadata snapshot manually on Windows:
1. Download ZIP from https://boardgamegeek.com/data_dumps/bg_ranks through the approved BGG account/application.
2. Set the existing approved BGG_XML_API_TOKEN (or BGG_AUTH_VALUE) in the process environment, never a tracked file.
3. Run `python scripts/build-analyzer-discovery.py --zip <archive> --date YYYY-MM-DD`.
4. Review the output counts and cover metadata. Each verified XMLAPI2 `thing` item supplies its own `thumbnail`, falling back to `image` only when the thumbnail is missing or invalid. Only HTTPS images on `cf.geekdo-images.com` are accepted. Missing images remain absent. A failed batch does not overwrite the prior snapshot.
5. Refresh `src/lib/analyzer-cover-snapshot.json` separately from approved XMLAPI2 `thing` responses for the exact catalogue and discovery IDs. Preserve the `{source, requested, covers}` format, with decimal BGG IDs as keys and verified URLs as values. Check the requested ID set, returned `boardgame` type, host allowlist and coverage before replacing the snapshot. The initial verified acquisition covered 428 of 428 IDs. The discovery builder writes its own game metadata and does not overwrite this separate cover snapshot.
6. Run `python -m doctest scripts/build-analyzer-discovery.py` for offline image selection checks, then run the data, unit and browser gates and review the candidate before release.

The selection is the first 120 eligible non-owned overall-ranked games plus up to 20 further distinct, non-owned games from each of eight ranked categories, with existing collection metadata included separately for comparison. The current collection catalogue snapshot seeds the acquisition only; runtime exclusion uses actual current owned IDs (if unavailable, the UI labels the ownership snapshot as potentially stale). BGG API batches verify each ID as a base game. Data is for non-commercial display and deterministic comparison only; no AI/LLM training. See https://boardgamegeek.com/wiki/page/BGG_XML_API2 and https://boardgamegeek.com/wiki/page/XML_API_Terms_of_Use. The site already displays Powered by BGG.

Analyzer covers prefer the collection or discovery image and retry a distinct verified snapshot URL for the same BGG ID after an image error. A missing primary uses the verified URL directly. Missing or exhausted sources display 暫無盒面. URLs are never inferred from titles or IDs.

For browser verification, compare the rendered image `src` with the exact snapshot entry for a game without a primary image. Check the accessible title and game link, force a primary image error and verify the distinct fallback, then force a fallback error and verify 暫無盒面 without another retry. Check an unknown ID without a primary image and a primary identical to the snapshot URL. The isolated analyzer fixture throws to exercise provider unavailability. A successful empty collection must remain empty.

The ranks ZIP stays outside the repository. Snapshot is bounded, not a live exhaustive search. Missing fields remain unknown, and current collection rating data is not in the snapshot.
