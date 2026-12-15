"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/components/hooks/use-mobile";
import { useCssColours } from "@/components/network/use-css-colours";
import { cn } from "@/lib/utils";
import {
  ENTITIES,
  ENTITY_GROUPS,
  connectionCounts,
  entityById,
  groupById,
  neighboursOf,
  type Entity,
  type EntityGroupId,
} from "./entity-model";

const EntityForceGraph = dynamic(() => import("./entity-force-graph"), {
  ssr: false,
  loading: () => <p className="absolute inset-0 grid place-items-center text-sm text-primary-foreground/60">Preparing the 3D view…</p>,
});

const COLOUR_VARS = Object.fromEntries(ENTITY_GROUPS.map((group) => [group.id, group.colourVar])) as Record<
  EntityGroupId,
  string
>;

export function EntityMapView() {
  const isMobile = useIsMobile();
  const colours = useCssColours(COLOUR_VARS);
  const counts = useMemo(connectionCounts, []);
  const [focusId, setFocusId] = useState<string>();
  const [query, setQuery] = useState("");
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    setWebgl(Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl")));
  }, []);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return ENTITIES.filter((entity) =>
      `${entity.label} ${entity.id} ${entity.ref ?? ""}`.toLowerCase().includes(needle),
    ).slice(0, 8);
  }, [query]);

  const focus = (id: string | undefined) => setFocusId(id);

  const focusFromSearch = (id: string) => {
    setQuery("");
    focus(id);
  };

  const focusFromIndex = (id: string) => {
    focus(id);
    requestAnimationFrame(() => {
      document
        .getElementById(isMobile ? "entity-focus" : "entity-map-canvas")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const search = (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && matches[0]) focusFromSearch(matches[0].id);
            if (event.key === "Escape") setQuery("");
          }}
          placeholder="Find an entity…"
          aria-label="Find an entity"
          className="h-9 pl-8"
        />
      </div>
      {matches.length > 0 ? (
        <ul className="max-h-56 overflow-y-auto rounded-lg border bg-popover/95 p-1 shadow-lg backdrop-blur-sm">
          {matches.map((entity) => (
            <li key={entity.id}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => focusFromSearch(entity.id)}
                className="h-auto w-full justify-start gap-2 px-2 py-1.5 text-left text-ui font-normal"
              >
                <GroupDot group={entity.group} colours={colours} />
                <span className="min-w-0 flex-1 truncate">{entity.label}</span>
                <span className="shrink-0 text-2xs text-muted-foreground">{entity.ref ?? entity.id}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );

  const focused = focusId ? entityById(focusId) : undefined;

  return (
    <div className="flex flex-col gap-4">
      {!isMobile && !webgl ? (
        <Card className="grid min-h-56 place-items-center p-6 text-center">
          <div>
            <p className="text-sm font-medium">3D view unavailable</p>
            <p className="mt-1 text-sm text-muted-foreground">
              This browser cannot open a WebGL canvas. The entity index below has every entity and
              relationship.
            </p>
          </div>
        </Card>
      ) : null}

      {!isMobile && webgl ? (
        <Card
          id="entity-map-canvas"
          className="relative min-h-[560px] overflow-hidden rounded-xl border-0 bg-primary"
          style={{
            height: "clamp(560px, calc(100vh - 15rem), 880px)",
            backgroundImage:
              "radial-gradient(80% 70% at 50% 18%, color-mix(in srgb, var(--color-brand) 14%, transparent), transparent 62%)",
          }}
        >
          <EntityForceGraph
            entities={ENTITIES}
            counts={counts}
            colours={colours}
            focusId={focusId}
            onFocus={setFocusId}
          />

          <div className="absolute left-3 top-3 z-10 w-72 max-w-[calc(100%-1.5rem)]">{search}</div>

          <div className="absolute right-3 top-3 z-10 hidden w-44 rounded-lg border bg-popover/95 p-2.5 text-popover-foreground shadow-lg backdrop-blur-sm sm:block">
            <p className="mb-1.5 text-2xs font-medium uppercase tracking-wide text-muted-foreground">Entity groups</p>
            <ul className="flex flex-col gap-1">
              {ENTITY_GROUPS.map((group) => (
                <li key={group.id} className="flex items-center gap-2 text-xs">
                  <GroupDot group={group.id} colours={colours} />
                  <span className="flex-1 truncate">{group.label}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {ENTITIES.filter((entity) => entity.group === group.id).length}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {focused ? (
            <FocusCard
              entity={focused}
              colours={colours}
              onFocus={focus}
              onClear={() => setFocusId(undefined)}
              floating
            />
          ) : (
            <p className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-xs text-xs text-primary-foreground/50">
              Hover to identify · Select to open · Search or use the index to jump.
            </p>
          )}

          <p className="pointer-events-none absolute bottom-3 right-3 z-10 text-2xs text-primary-foreground/45">
            Drag to orbit · Scroll to zoom · Right-drag to pan
          </p>
        </Card>
      ) : null}

      {isMobile ? search : null}

      {isMobile && focused ? (
        <div id="entity-focus">
          <FocusCard
            entity={focused}
            colours={colours}
            onFocus={focus}
            onClear={() => setFocusId(undefined)}
          />
        </div>
      ) : null}

      <details open={isMobile} className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Entity index <span className="tabular-nums text-muted-foreground">({ENTITIES.length})</span>
        </summary>
        <div className="mt-3 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {ENTITY_GROUPS.map((group) => (
            <section key={group.id} aria-label={group.label}>
              <h3 className="mb-1.5 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <GroupDot group={group.id} colours={colours} />
                {group.label}
              </h3>
              <ul className="flex flex-col">
                {ENTITIES.filter((entity) => entity.group === group.id).map((entity) => (
                  <li key={entity.id}>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => focusFromIndex(entity.id)}
                      aria-current={entity.id === focusId ? "true" : undefined}
                      className={cn(
                        "h-auto w-full justify-start gap-2 px-2 py-1.5 text-left text-ui font-normal",
                        entity.id === focusId && "bg-muted font-medium",
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">{entity.label}</span>
                      <span className="shrink-0 text-2xs tabular-nums text-muted-foreground">
                        {entity.ref ?? entity.id}
                      </span>
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </details>

      <p className="text-xs text-muted-foreground">
        Source: the principal conceptual ERD in the domain model. It describes business
        relationships, not physical tables or foreign keys.
      </p>
    </div>
  );
}

function GroupDot({
  group,
  colours,
}: {
  group: EntityGroupId;
  colours: Partial<Record<EntityGroupId, string>>;
}) {
  return (
    <span
      aria-hidden="true"
      className="size-2 shrink-0 rounded-full bg-foreground/30"
      style={colours[group] ? { background: colours[group] } : undefined}
    />
  );
}

function FocusCard({
  entity,
  colours,
  onFocus,
  onClear,
  floating = false,
}: {
  entity: Entity;
  colours: Partial<Record<EntityGroupId, string>>;
  onFocus: (id: string) => void;
  onClear: () => void;
  floating?: boolean;
}) {
  const neighbours = neighboursOf(entity.id);
  return (
    <section
      aria-label={`${entity.label} details`}
      aria-live="polite"
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-popover/95 p-3 text-sm shadow-lg backdrop-blur-sm",
        floating && "absolute bottom-3 left-3 z-10 max-h-[calc(100%-1.5rem)] w-80 overflow-y-auto",
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium leading-tight">{entity.label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {entity.ref ? `${entity.ref} · ` : ""}
            {groupById(entity.group).label}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClear}
          aria-label="Clear focus"
          className="size-7 text-muted-foreground"
        >
          <X />
        </Button>
      </div>
      <div>
        <h3 className="mb-1 text-xs font-medium text-muted-foreground">
          Connected ({neighbours.length})
        </h3>
        <ul className="flex flex-col">
          {neighbours.map(({ entity: other, relationship, outgoing }) => (
            <li key={`${relationship.source}-${relationship.target}-${outgoing}`}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onFocus(other.id)}
                className="h-auto w-full justify-start gap-2 px-2 py-1.5 text-left text-ui font-normal"
                title={`${relationship.label} · ${relationship.cardinality}`}
              >
                <GroupDot group={other.group} colours={colours} />
                <span className="min-w-0 flex-1 truncate">{other.label}</span>
                <span className="max-w-[45%] shrink-0 truncate text-xs text-muted-foreground">
                  {outgoing ? "→ " : "← "}
                  {relationship.label}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
