"use client";

import Link from "next/link";
import { RecipeFolderDiagram } from "@/components/recipes/recipe-folder-diagram";
import { Suspense, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { BookOpen } from "lucide-react";
import { useApi } from "@/lib/demo-mode";
import { useQuery } from "@tanstack/react-query";
import type { RecipeCosting } from "@/lib/api";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import { AwaitingData } from "@/components/states/awaiting-data";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { StatCard } from "@/components/data-display/stat-card";
import { formatCurrency, formatDateTime, formatDay } from "@/lib/format";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { currencyColumn } from "@/components/data-table/columns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { recipeCoverage } from "@/components/recipes/recipe-presentation";
import { AttentionCallout } from "@/components/data-display/attention-callout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { withBasePath } from "@/lib/base-path";

function RecipeCoverage({ recipe }: { recipe: RecipeCosting }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Data coverage for ${recipe.name?.trim() || "unnamed recipe"}`}
          className="h-auto gap-2 p-0"
        >
          <Badge variant="neutral">{recipeCoverage(recipe)}</Badge>
          {recipe.stale ? <Badge variant="conflict">Overdue</Badge> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="space-y-2 text-sm">
        <p className="font-medium">{recipeCoverage(recipe)}</p>
        <p>
          Captured{" "}
          {recipe.capturedAt
            ? formatDateTime(recipe.capturedAt)
            : "at an unknown time"}
          .
        </p>
        <p className="wrap-break-word text-muted-foreground">
          {recipe.costSource ?? "Source details unavailable"}
        </p>
        <p className="text-xs text-muted-foreground">
          Received details do not establish cost accuracy or current menu
          availability.
        </p>
      </PopoverContent>
    </Popover>
  );
}

function RecipesContent() {
  const api = useApi();
  const recipes = useQuery({
    queryKey: ["getRecipes"],
    queryFn: ({ signal }) => api.getRecipes({ signal }),
  });
  const params = useSearchParams();
  const pathname = usePathname();
  const search = params.get("search") ?? "";
  const folder = params.get("folder") ?? "";
  const status = params.get("status") ?? "";
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.replaceState(
      null,
      "",
      withBasePath(`${pathname}${next.size ? `?${next}` : ""}`),
    );
  }
  const [tab, setTab] = useState("catalogue");
  const returnTo = `/recipes${params.size ? `?${params}` : ""}`;
  const columns = useMemo(() => recipeColumns(returnTo), [returnTo]);
  if (recipes.isPending) return <LoadingState rows={5} />;
  if (recipes.isLoadingError)
    return (
      <ErrorState
        title="Couldn't load recipes"
        message={recipes.error.message}
        onRetry={recipes.refetch}
      />
    );
  const rows = recipes.data ?? [];
  const folders = [
    ...new Set(
      rows.map((r) => r.folder?.trim()).filter((v): v is string => !!v),
    ),
  ].sort();
  const filtered = rows.filter(
    (r) =>
      (!search ||
        (r.name ?? "").toLowerCase().includes(search.toLowerCase())) &&
      (!folder || r.folder?.trim() === folder) &&
      (!status || recipeCoverage(r) === status),
  );
  const complete = rows.filter((r) => r.coverage === "COMPLETE").length;
  const overdue = rows.filter((r) => r.stale).length;
  const unpriced = rows.filter((r) => r.priceSource === "NONE").length;
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <PageHeader
        title="Recipes"
        description="What does each dish cost to make, and what does it sell for? Open a recipe for its ingredients and batches."
      />
      {!rows.length ? (
        <AwaitingData
          label="Recipes"
          description="Recipe ingredients and batch costing."
          reason="Awaiting Cooking the Books recipe data."
          icon={BookOpen}
        />
      ) : (
        <>
          {overdue ? (
            <AttentionCallout title={`${overdue} ${overdue === 1 ? "recipe's" : "recipes'"} costing is overdue for a refresh`}
              action={{ href: "/data-health", label: "Check data health" }}>
              Costs for {overdue === 1 ? "this recipe" : "these recipes"} may be out of date until Cooking the Books sends fresh details. They are marked Overdue in the list.
            </AttentionCallout>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Recipes with full costing" value={String(complete)} hint={`Of ${rows.length} recipes from Cooking the Books`} />
            <StatCard label="Costing overdue" value={String(overdue)} hint={overdue ? "Waiting for a refresh from Cooking the Books" : "All up to date"} />
            <StatCard label="No selling price matched" value={String(unpriced)} hint="No till price found for the recipe" />
            <StatCard label="Folders" value={String(folders.length)} hint="As organised in Cooking the Books" />
          </div>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList aria-label="Recipe view">
              <TabsTrigger value="catalogue">All recipes</TabsTrigger>
              <TabsTrigger value="folders">By folder</TabsTrigger>
            </TabsList>
            <TabsContent value="folders">
              <RecipeFolderDiagram recipes={rows} listHref={returnTo}/>
            </TabsContent>
            <TabsContent value="catalogue" className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Input
                aria-label="Search recipes"
                placeholder="Search recipes…"
                value={search}
                onChange={(e) => filter("search", e.target.value)}
                className="h-9 w-full sm:w-64"
              />
              <Select
                value={folder || "all"}
                onValueChange={(value) =>
                  filter("folder", value === "all" ? "" : value)
                }
              >
                <SelectTrigger
                  aria-label="Recipe folder"
                  className="h-9 w-full sm:w-48"
                >
                  <SelectValue placeholder="All folders" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All folders</SelectItem>
                  {folder && !folders.includes(folder) ? (
                    <SelectItem value={folder}>{folder}</SelectItem>
                  ) : null}
                  {folders.map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={status || "all"}
                onValueChange={(value) =>
                  filter("status", value === "all" ? "" : value)
                }
              >
                <SelectTrigger
                  aria-label="Recipe details status"
                  className="h-9 w-full sm:w-48"
                >
                  <SelectValue placeholder="All details statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All details statuses</SelectItem>
                  {["Details received", "Legacy only", "Details missing"].map(
                    (name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
              {search || folder || status ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    window.history.replaceState(null, "", withBasePath(pathname))
                  }
                >
                  Clear filters
                </Button>
              ) : null}
            </div>
            <DataTable
              columns={columns}
              data={filtered}
              stateKey="recipes"
              getRowId={(r) => String(r.recipeId)}
            />
            </TabsContent>
          </Tabs>
          <Section title="About these figures">
            <ul className="list-disc space-y-2 pl-6 text-sm text-text-secondary">
              <li>Cost per portion comes from Cooking the Books. Selling prices are what the till recorded; a price from an item no longer sold keeps its last-sold date.</li>
              <li>A till price does not prove the dish is on the current menu, and received details do not prove the costing is accurate.</li>
            </ul>
          </Section>
        </>
      )}
    </div>
  );
}

export default function RecipesPage() {
  return (
    <Suspense fallback={<LoadingState rows={5} />}>
      <RecipesContent />
    </Suspense>
  );
}

function recipeColumns(returnTo: string): ColumnDef<RecipeCosting>[] {
  return [
    {
      id: "name",
      accessorFn: (r) => r.name?.trim() ?? "",
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Recipe" />
      ),
      cell: ({ row }) => (
        <Link
          className="block max-w-xs truncate font-medium underline underline-offset-4"
          title={row.original.name?.trim() || "Unnamed recipe"}
          href={`/recipes/${row.original.recipeId}?from=${encodeURIComponent(returnTo)}`}
        >
          {row.original.name?.trim() || "Unnamed recipe"}
        </Link>
      ),
      meta: { title: "Recipe" },
    },
    {
      id: "folder",
      accessorFn: (r) => r.folder?.trim() ?? "",
      header: "Folder",
      cell: ({ row }) => (
        <span
          className="block max-w-40 truncate text-muted-foreground"
          title={row.original.folder ?? undefined}
        >
          {row.original.folder?.trim() || "—"}
        </span>
      ),
    },
    {
      accessorKey: "portionSize",
      header: "Yield",
      cell: ({ getValue }) => getValue<string | null>() || "—",
    },
    currencyColumn(
      "costPerPortion",
      "Cost per portion",
      (r) => r.costPerPortion,
    ),
    {
      id: "posPrice",
      accessorFn: (r) =>
        r.priceSource === "HISTORICAL" ? r.lastSoldPrice : r.menuPrice,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title="Selling price" />
      ),
      cell: ({ row }) => {
        const r = row.original;
        return r.priceSource === "NONE" ? (
          <span className="text-muted-foreground">No price matched</span>
        ) : (
          <span className="inline-flex items-center gap-2 tabular-nums">
            {formatCurrency(
              r.priceSource === "HISTORICAL" ? r.lastSoldPrice : r.menuPrice,
            )}
            {r.priceSource === "HISTORICAL" ? (
              <Badge
                variant="neutral"
                title={
                  r.lastSoldDate
                    ? `Last sold ${formatDay(r.lastSoldDate)}`
                    : "Last sold date unavailable"
                }
              >
                Last sold
                {r.lastSoldDate ? ` ${formatDay(r.lastSoldDate)}` : ""}
              </Badge>
            ) : null}
          </span>
        );
      },
      meta: { title: "Selling price", align: "right" },
    },
    {
      id: "coverage",
      accessorFn: recipeCoverage,
      header: "Costing details",
      cell: ({ row }) => <RecipeCoverage recipe={row.original} />,
    },
  ];
}
