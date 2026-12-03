import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import type {
  AssignmentRow,
  CategoryNode,
  CategorySuggestion,
  ClassificationRun,
  DendrogramNode,
  ProductPoint,
} from "@/lib/api";
import ProductsPage from "./page";

const state = vi.hoisted(() => {
  const store = {
    taxonomy: null as CategoryNode[] | null,
    assignments: null as AssignmentRow[] | null,
    points: null as ProductPoint[] | null,
    dendrogram: null as DendrogramNode[] | null,
    runs: null as ClassificationRun[] | null,
    suggestions: null as CategorySuggestion[] | null,
    api: {
      renameCategory: vi.fn(async () => {}),
      createCategory: vi.fn(async () => ({ id: "cat-new", name: "New", groupName: null, productCount: 0 })),
      moveProduct: vi.fn(async () => {}),
      clearProductOverride: vi.fn(async () => {}),
      runClassification: vi.fn(async () => {}),
      listClassificationRuns: vi.fn(async () => store.runs ?? []),
      getCategorySuggestions: vi.fn(async () => store.suggestions ?? []),
      updateCategorySuggestion: vi.fn(async () => {}),
      deleteCategorySuggestion: vi.fn(async () => {}),
      addCategorySuggestion: vi.fn(async () => {}),
      applyCategorySuggestions: vi.fn(async () => []),
    },
  };

  return Object.assign(store, {
    readApi: {
      getCategoryTaxonomy: () => store.taxonomy,
      getCategoryAssignments: () => store.assignments,
      getCategoryEmbeddingSpace: () => store.points,
      getCategoryDendrogram: () => store.dendrogram,
      listClassificationRuns: () => store.runs,
      getCategorySuggestions: () => store.suggestions,
    },
  });
});

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-query")>(),
  useQuery: ({ queryFn: fetcher }: { queryFn: (context: unknown) => unknown }) => {

    const data = fetcher(state.readApi);
    return { data, isPending: false, error: null, refetch: async () => {} };
  },
}));

vi.mock("@/lib/demo-mode", () => ({ useApi: () => ({ ...state.api, ...state.readApi }) }));

vi.mock("next/navigation", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/navigation")>(), useRouter: () => ({ push: vi.fn() }) }));

const taxonomy: CategoryNode[] = [
  { id: "cat-beer", name: "Beer", groupName: null, productCount: 24 },
  { id: "cat-mains", name: "Mains", groupName: null, productCount: 41 },
  { id: "cat-red-wine", name: "Red Wine", groupName: "Wine", productCount: 18 },
  { id: "cat-white-wine", name: "White Wine", groupName: "Wine", productCount: 14 },
];

const assignments: AssignmentRow[] = [
  {
    productNameKey: "chicken schnitzel",
    categoryId: "cat-mains",
    categoryName: "Mains",
    groupName: null,
    confidence: 0.9,
    source: "CLUSTERED",
    status: "ASSIGNED",
  },
  {
    productNameKey: "parma",
    categoryId: "cat-mains",
    categoryName: "Mains",
    groupName: null,
    confidence: 0.61,
    source: "CLUSTERED",
    status: "NEEDS_REVIEW",
  },
  {
    productNameKey: "garlic aioli",
    categoryId: null,
    categoryName: null,
    groupName: null,
    confidence: null,
    source: null,
    status: "UNASSIGNED",
  },
];

const dendrogram: DendrogramNode[] = [
  { id: "leaf-1", parentId: "merge-1", isLeaf: true, productNameKey: "pale ale", mergeHeight: 0, size: 1 },
  { id: "leaf-2", parentId: "merge-1", isLeaf: true, productNameKey: "pinot noir", mergeHeight: 0, size: 1 },
  { id: "merge-1", parentId: null, isLeaf: false, productNameKey: null, mergeHeight: 0.42, size: 2 },
];

const points: ProductPoint[] = [
  { productNameKey: "pint carlton draught", x: 0.82, y: 0.11, categoryId: "cat-beer", confidence: 0.94 },
  { productNameKey: "house red", x: 0.71, y: 0.05, categoryId: "cat-red-wine", confidence: 0.88 },
];

const succeededRun: ClassificationRun = {
  id: "cls-1",
  kind: "FULL",
  status: "SUCCEEDED",
  productCount: 3,
  startedAt: "2026-10-13T00:00:00Z",
  finishedAt: "2026-10-13T00:01:00Z",
  errorMessage: null,
};

function seed() {
  state.taxonomy = taxonomy;
  state.assignments = assignments;
  state.points = points;
  state.dendrogram = dendrogram;
  state.runs = [succeededRun];
  state.suggestions = [];
}

function taxonomyTree() {
  return within(screen.getByRole("region", { name: /taxonomy/i }));
}

function nodeX(nodeTitle: HTMLElement): number {
  const node = nodeTitle.closest(".react-flow__node") as HTMLElement;
  const match = /translate\((-?[\d.]+)px,\s*[^)]+\)/.exec(node.style.transform);
  return Number(match?.[1] ?? Number.NaN);
}

describe("ProductsPage", () => {
  it("renders the taxonomy with grouped categories and flat (null-group) categories at the top level", () => {
    seed();
    render(<ProductsPage />);

    const tree = taxonomyTree();
    expect(screen.getByRole("heading", { name: "Products" })).toBeInTheDocument();

    expect(tree.getByText("Beer")).toBeInTheDocument();
    expect(tree.getByText("Wine")).toBeInTheDocument();
    expect(tree.getByText("Red Wine")).toBeInTheDocument();

    expect(nodeX(tree.getByText("Beer"))).toBe(nodeX(tree.getByText("Wine")));
    expect(nodeX(tree.getByText("Red Wine"))).toBeGreaterThan(nodeX(tree.getByText("Wine")));
  });

  it("renders a NEEDS_REVIEW assignment with the warn (status-conflict) treatment", () => {
    seed();
    render(<ProductsPage />);

    expect(screen.getByText("parma")).toBeInTheDocument();

    expect(within(screen.getByRole("table")).getByText("Needs review")).toHaveClass("text-status-conflict");
    expect(within(screen.getByRole("table")).getByText("Unassigned")).toHaveClass("text-status-missing");
  });

  it("renders the taxonomy empty state when there are no categories yet", () => {

    state.taxonomy = [];
    state.assignments = assignments;
    state.points = points;
    state.dendrogram = dendrogram;
    render(<ProductsPage />);

    expect(screen.getByText("No categories yet")).toBeInTheDocument();

    expect(screen.getByText("parma")).toBeInTheDocument();
  });

  it("renders the three tabs with their visualisation views", () => {
    seed();
    render(<ProductsPage />);

    expect(screen.getByRole("tab", { name: "Categories" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Clusters" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Pipeline" })).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Clusters" }));

    expect(screen.getByRole("region", { name: /dendrogram/i })).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Pipeline" }));
    expect(screen.getByRole("region", { name: /pipeline/i })).toBeInTheDocument();
  });

  it("moves a product to another category from the assignment queue", async () => {
    seed();
    render(<ProductsPage />);

    fireEvent.click(screen.getByLabelText("Move parma to a category"));
    fireEvent.click(await screen.findByRole("option", { name: "Beer" }));
    expect(state.api.moveProduct).toHaveBeenCalledWith("parma", "cat-beer");
  });

  it("drills into a category from the taxonomy tree and renames it", () => {
    seed();
    render(<ProductsPage />);

    fireEvent.click(taxonomyTree().getByText("Beer"));
    expect(screen.getByRole("heading", { name: "Beer" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Category name"), { target: { value: "Ales & Lagers" } });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(state.api.renameCategory).toHaveBeenCalledWith("cat-beer", { name: "Ales & Lagers" });
  });

  it("shows a Run classification button that submits a FULL run", async () => {
    seed();
    render(<ProductsPage />);

    const button = screen.getByRole("button", { name: "Run classification" });
    expect(button).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(button);
    });

    expect(state.api.runClassification).toHaveBeenCalledWith("FULL");
  });

  it("keeps the Run classification button visible in the empty state", () => {
    state.taxonomy = [];
    state.assignments = [];
    state.points = [];
    state.dendrogram = [];
    state.runs = [];
    render(<ProductsPage />);

    expect(screen.getByRole("button", { name: "Run classification" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Products: incomplete/ })).toBeInTheDocument();
  });

  it("shows the latest run status without opening the Pipeline tab", () => {
    seed();
    render(<ProductsPage />);

    const status = within(screen.getByTestId("latest-run-status"));
    expect(status.getByText("SUCCEEDED")).toBeInTheDocument();
    expect(status.getByText(/3 products/)).toBeInTheDocument();
  });

  it("shows a failed run's error message regardless of tab", () => {
    seed();
    state.runs = [
      {
        id: "cls-2",
        kind: "FULL",
        status: "FAILED",
        productCount: null,
        startedAt: "2026-10-13T00:00:00Z",
        finishedAt: "2026-10-13T00:01:00Z",
        errorMessage: "Product embedding classification is disabled",
      },
    ];
    render(<ProductsPage />);

    expect(screen.getByText("Product embedding classification is disabled")).toBeInTheDocument();
  });

  it("shows Running… and disables the trigger while a run is in flight", () => {
    seed();
    state.runs = [
      {
        id: "cls-3",
        kind: "FULL",
        status: "RUNNING",
        productCount: null,
        startedAt: "2026-10-13T00:00:00Z",
        finishedAt: null,
        errorMessage: null,
      },
    ];
    render(<ProductsPage />);

    expect(screen.getByRole("button", { name: "Running…" })).toBeDisabled();
    expect(screen.getByText("Running — this can take a moment.")).toBeInTheDocument();
  });

  it("renders the Suggestions tab with the draft and applies it", async () => {
    seed();
    state.suggestions = [
      { id: "sg-1", runId: null, name: "Beer", groupName: "Drinks", displayOrder: 0, hint: null },
    ];
    render(<ProductsPage />);

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Suggestions" }));
    expect(screen.getByDisplayValue("Beer")).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Apply taxonomy" }));
    });
    expect(state.api.applyCategorySuggestions).toHaveBeenCalled();
  });

  it("shows the empty state when there are no suggestions", () => {
    seed();
    state.suggestions = [];
    render(<ProductsPage />);

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Suggestions" }));
    expect(screen.getByText(/Run classification to generate suggestions/)).toBeInTheDocument();
  });
});
