# F22 personal profile / discovery snapshot
The new profile is designed for the current collection and any future imported collection, without changing the existing rating storage. This release does not implement BGG account import.

Rebuild the bounded metadata snapshot manually on Windows:
1. Download ZIP from https://boardgamegeek.com/data_dumps/bg_ranks through the approved BGG account/application.
2. Set the existing approved BGG_XML_API_TOKEN (or BGG_AUTH_VALUE) in the process environment, never a tracked file.
3. Run `python scripts/build-analyzer-discovery.py --zip <archive> --date YYYY-MM-DD`.
4. Review the output counts, run the data/unit/browser gates, and review the candidate before release. A failed batch does not overwrite the prior snapshot.

The selection is the first 120 eligible non-owned overall-ranked games plus up to 20 further distinct, non-owned games from each of eight ranked categories, with existing collection metadata included separately for comparison. The current collection catalogue snapshot seeds the acquisition only; runtime exclusion uses actual current owned IDs (if unavailable, the UI labels the ownership snapshot as potentially stale). BGG API batches verify each ID as a base game. Data is for non-commercial display and deterministic comparison only; no AI/LLM training. See https://boardgamegeek.com/wiki/page/BGG_XML_API2 and https://boardgamegeek.com/wiki/page/XML_API_Terms_of_Use. The site already displays Powered by BGG.

The ranks ZIP stays outside the repository. Snapshot is bounded, not a live exhaustive search. Missing fields remain unknown, and current collection rating data is not in the snapshot.
