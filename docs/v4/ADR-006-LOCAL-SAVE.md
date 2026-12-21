# V4-006 · Local prototype saves and reward receipts

**Status** PROPOSED. Owner approval is pending.

The V4 prototype stores a versioned envelope at `soul-of-meal.save.v3`. On an origin with a V3.2 guest save, explicit import reads `soul-of-meal.save.v2`, preserves the original string and copies recognized progression. The complete legacy object is archived. The V4 profile opens in the village, and unfinished legacy modes stay in the archive.

A claim updates inventory, profile and ledger in one localStorage write. The prior valid envelope is kept as a recovery copy. A deterministic checksum detects corrupted envelopes. Transactions reread state inside an exclusive Web Lock when available. The fallback serializes synchronous writes in the current tab. Test results cover storage exceptions, retry, duplicate claims and migration. Local saves remain editable by the browser owner.

A shared cloud migration would need a versioned server contract and a separate production release decision. IndexedDB is an alternative if profile size or localStorage quota makes this prototype unsuitable. The V3.2 guest and account flows remain available through their current entry points. For rollback, use the V3.2 client and the original storage key.

### Explicit local restart in the V4 preview

The title menu and Tower settings offer an export, a cache-only operation and a separately confirmed restart. The export includes the local save slots, including both guest formats where present. This preview does not import downloaded files. The cache action targets only the game practice packages for the current release scope and its bundled strategy client. When offline, a restart retains downloaded assets.

A restart removes the current V4 save, backup, local audio preferences and Tower bindings under the existing save lock. A session marker prevents stale writes and reimporting old progress on the next launch. Legacy guest saves, summoned heroes and their strategy preferences are retained unless the player explicitly selects guest deletion before confirming. No server or account operation is involved. Migration remains read-only. Reverting the client cannot recover a deliberately deleted profile.
