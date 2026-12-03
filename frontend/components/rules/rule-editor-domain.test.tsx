import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { RuleEditor } from "./rule-editor";

// Exercise domain state and submitted payload independently of nested Radix focus scopes in jsdom.
vi.mock("@/components/ui/select", () => ({
  Select: ({value, onValueChange, children}: {value:string;onValueChange:(value:string)=>void;children:ReactNode}) =>
    <select value={value} onChange={event => onValueChange(event.target.value)}>{children}</select>,
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({children}: {children:ReactNode}) => <>{children}</>,
  SelectItem: ({value, children}: {value:string;children:ReactNode}) => <option value={value}>{children}</option>,
}));

it("omits daily-only tolerance after changing an existing daily rule to product sales", () => {
  const onSave = vi.fn();
  render(<RuleEditor open onCancel={() => {}} onSave={onSave}
    entities={["daily_sales", "product_sales"]}
    fieldsByEntity={{daily_sales:["daily_sales"], product_sales:["*"]}}
    initial={{id:"daily",entityType:"daily_sales",fieldKey:"daily_sales",strategy:"priority",
      sourcePriority:["CTB","LIGHTSPEED"],agreementTolerance:0.02,updatedAt:"2026-12-03",updatedBy:"Owner"}} />);
  fireEvent.change(screen.getAllByRole("combobox")[0], {target:{value:"product_sales"}});
  fireEvent.click(screen.getByRole("button", {name:/save rule/i}));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
    entityType:"product_sales",fieldKey:"*",agreementTolerance:undefined,
  }));
});
