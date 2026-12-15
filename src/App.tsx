import { useEffect, useState, type ReactNode } from "react";
import { AgGridReact } from "ag-grid-react";
import {
  AllCommunityModule,
  ModuleRegistry,
  themeQuartz,
  type ColDef,
} from "ag-grid-community";
import { ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

ModuleRegistry.registerModules([AllCommunityModule]);

type Health = {
  status: "ok" | "degraded";
  checks: Record<string, string>;
};

const gridColumns: ColDef[] = [
  { field: "component", headerName: "Component", flex: 1 },
  { field: "library", headerName: "Library", flex: 1 },
  { field: "purpose", headerName: "Purpose", flex: 2 },
];

const gridRows = [
  { component: "UI", library: "shadcn/ui + Watermelon", purpose: "Buttons, forms, dialogs, page blocks" },
  { component: "Spreadsheet", library: "AG Grid", purpose: "Tables with sorting, filtering and editing" },
  { component: "Flow", library: "ReactFlow", purpose: "Node-based editors and diagrams" },
  { component: "Icons", library: "Icons8", purpose: "Icons fetched by the agent through MCP" },
];

const flowNodes: Node[] = [
  { id: "browser", position: { x: 0, y: 80 }, data: { label: "Browser" } },
  { id: "vite", position: { x: 220, y: 80 }, data: { label: "Vite dev server" } },
  { id: "api", position: { x: 440, y: 80 }, data: { label: "Hono API" } },
  { id: "postgres", position: { x: 660, y: 80 }, data: { label: "Postgres" } },
];

const flowEdges: Edge[] = [
  { id: "e1", source: "browser", target: "vite" },
  { id: "e2", source: "vite", target: "api", label: "/api" },
  { id: "e3", source: "api", target: "postgres" },
];

function Card({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section
      className={cn("space-y-3 rounded-xl border bg-card p-4 text-card-foreground shadow-xs", className)}
    >
      <h2 className="text-sm font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Check({ label, value }: { label: string; value: string }) {
  const failed = value === "unreachable";
  return (
    <li className="flex items-center justify-between border-b py-2 last:border-b-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn("text-sm font-medium", failed && "text-destructive")}>{value}</span>
    </li>
  );
}

export default function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [clicks, setClicks] = useState(0);
  const { data: session, isPending } = useSession();

  useEffect(() => {
    fetch("/api/health")
      .then((response) => response.json() as Promise<Health>)
      .then(setHealth)
      .catch(() => setHealth({ status: "degraded", checks: { api: "unreachable" } }));
  }, []);

  const sessionText = isPending
    ? "checking"
    : session
      ? `signed in as ${session.user.email}`
      : "not signed in";

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-8">
      <header className="space-y-1">
        <p className="text-sm text-muted-foreground">Vibe Code Boilerplate</p>
        <h1 className="text-2xl font-semibold tracking-tight">Smoke test</h1>
        <p className="text-muted-foreground">
          Each block proves one part of the stack is installed and running.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="shadcn/ui button">
          <p className="text-sm text-muted-foreground">
            Clicked {clicks} {clicks === 1 ? "time" : "times"}.
          </p>
          <Button onClick={() => setClicks((count) => count + 1)}>Click me</Button>
        </Card>

        <Card title="Services">
          <ul>
            {health ? (
              Object.entries(health.checks).map(([label, value]) => (
                <Check key={label} label={label} value={value} />
              ))
            ) : (
              <Check label="api" value="checking" />
            )}
            <Check label="session" value={session ? "ok" : "not signed in"} />
          </ul>
          <p className="text-xs text-muted-foreground">{sessionText}</p>
        </Card>

        <Card title="AG Grid" className="md:col-span-2">
          <div className="h-56 w-full">
            <AgGridReact
              theme={themeQuartz}
              rowData={gridRows}
              columnDefs={gridColumns}
              defaultColDef={{ resizable: true }}
            />
          </div>
        </Card>

        <Card title="ReactFlow" className="md:col-span-2">
          {/* The "light" container keeps the canvas light when the system uses dark mode. */}
          <div className="light h-56 w-full">
            <ReactFlow nodes={flowNodes} edges={flowEdges} fitView />
          </div>
        </Card>
      </div>
    </main>
  );
}
