# Entity map shows the conceptual domain model

**Status:** Accepted 2026-12-10

The Entity map is a navigable 3D view of the principal ERD in
[`DOMAIN-MODEL.md`](../requirements/2026-10-15/deliverables/DOMAIN-MODEL.md), not a
reflection of PostgreSQL tables or foreign keys. The domain model is the honest source for
connections such as recipe version → recipe component and stock item → recipe component:
the physical tables carry those links in plain id columns rather than declared foreign keys,
and some documented entities have no physical table yet.

The model is a typed copy in `frontend/components/entity-map/entity-model.ts`, so the page
works without a new backend endpoint and cannot expose schema metadata to a role that does
not hold the data-explorer grant. The cost is that the copy must be updated when the domain
register changes; the page labels itself conceptual and points readers to the source.

`react-force-graph-3d` renders the graph on desktop when WebGL is available. The documented
location hierarchy is a self-loop, which has no useful position in a 3D force layout, so it
stays in the model but is not drawn. Every entity remains available in the plain index below
the canvas, which is the primary view on phones and the fallback without WebGL.
