"use client";

import { useMemo } from "react";
import { Folder, Tag } from "lucide-react";
import { FlowCanvas } from "@/components/flow/flow-canvas";
import { layoutTree, NODE_HEIGHT, type TreeNode } from "@/components/flow/layout";
import { EmptyState } from "@/components/states/empty-state";
import type { CategoryNode } from "@/lib/api";

interface TaxonomyTreeProps {
  categories: CategoryNode[];

  onDrill?: (categoryId: string) => void;
  height?: number;
}

function categoryNode(category: CategoryNode, grouped: boolean): TreeNode {
  const count = category.productCount;
  return {
    id: category.id,
    data: {
      title: category.name,
      subtitle: count === 1 ? "1 product" : `${count} products`,
      icon: Tag,

      tone: count === 0 ? "missing" : grouped ? "ok" : "neutral",
      drill: category.id,
    },
  };
}

function groupNode(groupName: string, children: CategoryNode[]): TreeNode {
  const products = children.reduce((sum, child) => sum + child.productCount, 0);
  return {
    id: `group:${groupName}`,
    data: {
      title: groupName,
      subtitle: `${children.length} categories · ${products} products`,
      icon: Folder,
      tone: "neutral",

      emphasis: true,
    },
    children: children.map((child) => categoryNode(child, true)),
  };
}

export function buildTaxonomyTree(categories: CategoryNode[]): TreeNode[] {
  const grouped = new Map<string, CategoryNode[]>();
  for (const category of categories) {
    if (category.groupName == null) continue;
    const bucket = grouped.get(category.groupName) ?? [];
    bucket.push(category);
    grouped.set(category.groupName, bucket);
  }

  const roots: TreeNode[] = [];
  const placed = new Set<string>();
  for (const category of categories) {
    if (category.groupName == null) {
      roots.push(categoryNode(category, false));
      continue;
    }
    if (placed.has(category.groupName)) continue;
    placed.add(category.groupName);
    roots.push(groupNode(category.groupName, grouped.get(category.groupName) ?? []));
  }
  return roots;
}

export function TaxonomyTree({ categories, onDrill, height }: TaxonomyTreeProps) {
  const laid = useMemo(() => layoutTree(buildTaxonomyTree(categories), { direction: "horizontal", rootGap: 0 }), [categories]);

  if (categories.length === 0) {
    return (
      <EmptyState
        title="No categories yet"
        description="Curation turns clusters into categories in the Clusters tab; they land here."
      />
    );
  }

  return (
    <FlowCanvas
      laidOut={laid}
      ariaLabel="Product taxonomy: groups and categories, with product counts"
      onDrill={onDrill}
      height={height ?? Math.max(420, Math.min(720, Math.max(...laid.nodes.map(node => node.position.y + NODE_HEIGHT)) + 96))}
    />
  );
}
