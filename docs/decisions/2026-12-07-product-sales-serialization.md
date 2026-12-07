# Product sales write serialization

Product source corrections, overrides, resolution rules and projection rebuilds use
one product-sales transaction advisory lock under PostgreSQL READ COMMITTED.
`ProductSalesWriteLock` owns the lock and rejects other isolation levels before
mutation. The lock is independent of the daily-sales lock.

Source-specific canonical row locks cannot protect a resolution that reads several
sources. Two transactions can each read the other's old source fact and publish a
conflict even though both committed corrections agree. Locking only the projector
also creates an inverted order: a writer already owns canonical rows when a rebuild
owns the projection lock and waits on those rows.

The product lock is acquired before canonical name discovery and version writes,
override source validation and writes, rule mutation, or any projection reads and
writes. Batches acquire it before their first item and hold it until commit, so
opposing input orders and product renames do not require ordering several locks.
Incremental projection and full rebuild use the same lock. Synchronous projection
listeners join the writer's transaction and re-enter that transaction lock.

Rule save selects the lock by entity type. Delete first reads only the current
rule's scalar entity type, acquires that domain's lock, then loads the current rule
again. A replacement committed while deletion waits makes the old rule unavailable;
it cannot leave a stale managed rule in the persistence context before locking.

The tradeoff is serialization of all product-sales writes, including different
products and dates. This bounded domain lock covers whole-domain rebuilds and
catch-all rules without a schema change. If measured contention requires finer
granularity, replace the protocol across all these entry points together; adding
per-product locks only to the projector would reintroduce the race.

`ProductSalesSerializationIntegrationTest` uses PostgreSQL 16, latches and observed
advisory-lock waits to check cross-source corrections, absent keys, opposing batches,
both rebuild directions, overrides and rule save/delete. It compares committed
incremental projections and exception state with a clean rebuild and checks that
product rules can progress while the unrelated daily-sales lock is held.
