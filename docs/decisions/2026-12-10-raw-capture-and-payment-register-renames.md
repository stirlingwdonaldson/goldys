# Raw capture independent of processing

Authenticated push capture commits independently of an enclosing processing transaction. All four ordinary push entry points suspend a caller transaction while run accounting and byte-faithful persistence commit. Recovery receipts retain their separate mandatory transaction because their atomicity belongs to the recovery protocol. No source payload is decoded or validated against a vendor schema during capture.

Empty authorized webhook bodies reach capture as zero bytes, alongside malformed JSON and invalid UTF-8. Authentication, transport limits and storage availability remain prerequisites. Parsing and publication outcomes remain separate from successful capture, with their existing diagnostics and retry safeguards.

The initial investigation on 10 December retained both failed payment deliveries in full; a register-name conflict interrupted publication. The newer [Lightspeed identity decision](2026-12-11-lightspeed-identity.md), merged in PR346, now governs renames and observation ordering. This change preserves that implementation and its tests. It adds no payment identity policy, migration, replay, or source write-back.

PostgreSQL regressions exercise all four push entry points inside a caller transaction that subsequently rolls back, and retain empty, malformed and binary bodies through all thirteen active webhook routes. Raw retention does not certify external source completeness or resolve missing metadata and inventory absence authority.
