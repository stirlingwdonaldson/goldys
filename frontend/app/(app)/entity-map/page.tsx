import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { EntityMapView } from "@/components/entity-map/entity-map-view";
import { ENTITIES, ENTITY_RELATIONSHIPS } from "@/components/entity-map/entity-model";

export const metadata: Metadata = { title: "Entity map" };

export default function EntityMapPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Entity map"
        description="A concept map of how the venue’s business things connect, from recipes and ingredients through stock, labour and settlement."
        status={
          <Badge variant="neutral">
            {ENTITIES.length} entities, {ENTITY_RELATIONSHIPS.length} relationships
          </Badge>
        }
        help={
          <p>
            The documented principal domain model, not the physical database schema. Edges describe
            business relationships and cardinality, so a table or foreign key may differ.
          </p>
        }
      />
      <EntityMapView />
    </div>
  );
}
