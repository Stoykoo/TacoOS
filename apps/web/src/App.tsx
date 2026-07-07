import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, BarChart3, BookOpen, ChefHat, CheckCircle2, Circle, ClipboardList, Clock3, CreditCard, LogIn, LogOut, MapPin, Menu as MenuIcon, Moon, MoreVertical, Pause, Play, Plus, RefreshCw, Save, Search, Send, SlidersHorizontal, Sparkles, Store, Sun, Truck, Utensils, Wifi } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { create } from "zustand";

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:4000";
const queryClient = new QueryClient();
const demoToken = "tacoos.demo";
const demoAuth = { token: demoToken, organizationId: "org-demo-cometa", branchId: "branch-roma-norte" };
const demoCompany = {
  organization: "Taquería La Cometa",
  branch: "Roma Norte",
  manager: "María Solís"
};

type ThemeMode = "light" | "dark";

type ThemeState = {
  theme: ThemeMode;
  toggle: () => void;
};

type AuthState = {
  token: string;
  organizationId: string;
  branchId: string;
  setAuth: (auth: { token: string; organizationId: string; branchId: string }) => void;
  clear: () => void;
};

type KitchenView = "orders" | "tables" | "menu" | "locations" | "delivery" | "stats" | "settings" | "docs";
type StatusFilter = "active" | "new" | "assigned" | "preparing" | "ready" | "delivered" | "paid";

const useTheme = create<ThemeState>((set) => ({
  theme: typeof window !== "undefined" && localStorage.getItem("tacoos.theme") === "dark" ? "dark" : "light",
  toggle: () => set((state) => {
    const next = state.theme === "dark" ? "light" : "dark";
    localStorage.setItem("tacoos.theme", next);
    return { theme: next };
  })
}));

const useAuth = create<AuthState>((set) => ({
  token: typeof window !== "undefined" ? localStorage.getItem("tacoos.token") ?? "" : "",
  organizationId: typeof window !== "undefined" ? localStorage.getItem("tacoos.organizationId") ?? "" : "",
  branchId: typeof window !== "undefined" ? localStorage.getItem("tacoos.branchId") ?? "" : "",
  setAuth: (auth) => {
    localStorage.setItem("tacoos.token", auth.token);
    localStorage.setItem("tacoos.organizationId", auth.organizationId);
    localStorage.setItem("tacoos.branchId", auth.branchId);
    set(auth);
  },
  clear: () => {
    localStorage.removeItem("tacoos.token");
    localStorage.removeItem("tacoos.organizationId");
    localStorage.removeItem("tacoos.branchId");
    set({ token: "", organizationId: "", branchId: "" });
  }
}));

const demoFixtures: Record<string, unknown> = {
  "/api/v1/dashboard": {
    sales_today: "18,420.00",
    active_orders: 5,
    occupied_tables: 6,
    low_inventory: 2
  },
  "/api/v1/tables": [
    { id: "table-1", name: "Mesa 1", seats: 4, status: "occupied" },
    { id: "table-2", name: "Mesa 2", seats: 2, status: "available" },
    { id: "table-3", name: "Terraza 3", seats: 6, status: "reserved" },
    { id: "table-4", name: "Barra", seats: 5, status: "occupied" },
    { id: "table-5", name: "Patio 5", seats: 4, status: "available" },
    { id: "table-6", name: "Mesa 6", seats: 4, status: "occupied" }
  ],
  "/api/v1/products": [
    { id: "prod-1", name: "Taco al pastor", price: "28.00" },
    { id: "prod-2", name: "Taco de arrachera", price: "42.00" },
    { id: "prod-3", name: "Quesadilla de birria", price: "58.00" },
    { id: "prod-4", name: "Agua de jamaica", price: "24.00" },
    { id: "prod-5", name: "Guacamole chico", price: "65.00" }
  ],
  "/api/v1/orders": [
    {
      id: "order-1",
      total: "196.00",
      type: "table",
      status: "sent_to_kitchen",
      items: [
        { id: "item-1", quantity: 4, productName: "Taco al pastor" },
        { id: "item-2", quantity: 2, productName: "Agua de jamaica" }
      ]
    },
    {
      id: "order-2",
      total: "142.00",
      type: "takeaway",
      status: "preparing",
      items: [
        { id: "item-3", quantity: 2, productName: "Quesadilla de birria" },
        { id: "item-4", quantity: 1, productName: "Guacamole chico" }
      ]
    },
    {
      id: "order-3",
      total: "252.00",
      type: "delivery",
      status: "ready",
      items: [
        { id: "item-5", quantity: 6, productName: "Taco de arrachera" }
      ]
    }
  ],
  "/api/v1/inventory/items": [
    { inventory_item_id: "inv-1", name: "Tortilla de maíz", quantity: "18.5", unit: "kg" },
    { inventory_item_id: "inv-2", name: "Pastor marinado", quantity: "7.0", unit: "kg" },
    { inventory_item_id: "inv-3", name: "Cilantro", quantity: "1.5", unit: "kg" },
    { inventory_item_id: "inv-4", name: "Limón", quantity: "4.2", unit: "kg" }
  ]
};

async function api<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  if (token === demoToken) return demoApi<T>(path, options);

  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  if (!response.ok) throw new Error((await response.json()).error ?? "request_failed");
  return response.json();
}

function demoApi<T>(path: string, options: RequestInit): T {
  const method = (options.method ?? "GET").toUpperCase();
  if (method !== "GET") return { ok: true } as T;
  const key = path.split("?")[0];
  return structuredClone((demoFixtures[key] ?? {}) as T);
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeRoot>
        <TacoOS />
      </ThemeRoot>
    </QueryClientProvider>
  );
}

function ThemeRoot({ children }: { children: React.ReactNode }) {
  const theme = useTheme((state) => state.theme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return children;
}

function TacoOS() {
  const auth = useAuth();
  const setAuth = useAuth((state) => state.setAuth);
  const setup = useQuery({
    queryKey: ["setup"],
    queryFn: () => api<{ needsBootstrap: boolean }>("/api/v1/setup/status"),
    enabled: !auth.token
  });

  if (auth.token) return <POS />;
  if (setup.isLoading) return <Fullscreen title="TacoOS" subtitle="Conectando API local" />;
  if (setup.error) {
    return (
      <Fullscreen
        title="TacoOS"
        subtitle="API local no disponible"
        action={<button className="btn btn-primary w-full" onClick={() => setAuth(demoAuth)}><Sparkles size={18} /> Ver demo con datos</button>}
      />
    );
  }
  if (setup.data?.needsBootstrap) return <Bootstrap />;
  return <Login />;
}

function Fullscreen({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <main className="auth-shell">
      <section className="panel w-full max-w-sm p-6 shadow-[var(--shadow)]">
        <div className="brand-lockup">
          <BrandIcon />
          <div>
            <h1 className="text-2xl font-black">{title}</h1>
            <p className="text-sm text-[var(--muted)]">{subtitle}</p>
          </div>
        </div>
        {action ? <div className="mt-5">{action}</div> : null}
      </section>
    </main>
  );
}

function AuthFrame({ mode, children }: { mode: "setup" | "login"; children: React.ReactNode }) {
  return (
    <main className="auth-shell">
      <ThemeToggle />
      <section className="auth-card">
        <aside className="brand-pane">
          <div className="brand-top">
            <div className="brand-mark">
              <BrandIcon />
              <span>TacoOS</span>
            </div>
            <span className="brand-chip">{mode === "setup" ? "Primer arranque" : "Acceso local"}</span>
          </div>

          <TacoHeroArt />

          <div className="brand-stat-grid">
            <div className="brand-stat">
              <span>Edge server</span>
              <strong>Local</strong>
            </div>
            <div className="brand-stat">
              <span>Datos</span>
              <strong>PostgreSQL</strong>
            </div>
            <div className="brand-stat">
              <span>Operación</span>
              <strong>POS</strong>
            </div>
          </div>
        </aside>
        {children}
      </section>
    </main>
  );
}

function Bootstrap() {
  const setAuth = useAuth((state) => state.setAuth);
  const mutation = useMutation({
    mutationFn: (body: unknown) => api<{
      token: string;
      organization: { id: string };
      branch: { id: string };
    }>("/api/v1/auth/bootstrap", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (data) => setAuth({ token: data.token, organizationId: data.organization.id, branchId: data.branch.id })
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    mutation.mutate(Object.fromEntries(form));
  }

  return (
    <AuthFrame mode="setup">
      <form onSubmit={submit} className="auth-form">
        <div>
          <p className="eyebrow">Configuración inicial</p>
          <h1 className="mt-1 text-3xl font-black">Crear operación</h1>
        </div>
        <div className="form-grid">
          <div className="field-group">
            <label>Organización</label>
            <input className="field" name="organizationName" placeholder="Taquería El Norte" required />
          </div>
          <div className="field-group">
            <label>Sucursal</label>
            <input className="field" name="branchName" placeholder="Centro" required />
          </div>
          <div className="field-group">
            <label>Dueño</label>
            <input className="field" name="fullName" placeholder="Nombre completo" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field-group">
              <label>Email</label>
              <input className="field" name="email" placeholder="owner@tacoos.local" type="email" required />
            </div>
            <div className="field-group">
              <label>Contraseña</label>
              <input className="field" name="password" placeholder="Mínimo 10 caracteres" type="password" minLength={10} required />
            </div>
          </div>
        </div>
        <div className="grid gap-2">
          <button className="btn btn-primary w-full" disabled={mutation.isPending}><Save size={18} /> Crear operación</button>
          <button className="btn btn-secondary w-full" type="button" onClick={() => setAuth(demoAuth)}><Sparkles size={18} /> Ver demo con datos</button>
        </div>
        {mutation.error ? <p className="text-sm text-[var(--danger)]">{mutation.error.message}</p> : null}
      </form>
    </AuthFrame>
  );
}

function Login() {
  const setAuth = useAuth((state) => state.setAuth);
  const mutation = useMutation({
    mutationFn: (body: unknown) => api<{
      token: string;
      organizationId: string;
      branchId: string;
    }>("/api/v1/auth/login", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (data) => setAuth({ token: data.token, organizationId: data.organizationId, branchId: data.branchId })
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <AuthFrame mode="login">
      <form onSubmit={submit} className="auth-form">
        <div>
          <p className="eyebrow">Sesión</p>
          <h1 className="mt-1 text-3xl font-black">Entrar a TacoOS</h1>
        </div>
        <div className="form-grid">
          <div className="field-group">
            <label>Email</label>
            <input className="field" name="email" placeholder="owner@tacoos.local" type="email" required />
          </div>
          <div className="field-group">
            <label>Contraseña</label>
            <input className="field" name="password" placeholder="Contraseña" type="password" required />
          </div>
        </div>
        <div className="grid gap-2">
          <button className="btn btn-primary w-full" disabled={mutation.isPending}><LogIn size={18} /> Entrar</button>
          <button className="btn btn-secondary w-full" type="button" onClick={() => setAuth(demoAuth)}><Sparkles size={18} /> Ver demo con datos</button>
        </div>
        {mutation.error ? <p className="text-sm text-[var(--danger)]">{mutation.error.message}</p> : null}
      </form>
    </AuthFrame>
  );
}

function POS() {
  const auth = useAuth();
  const clear = useAuth((state) => state.clear);
  const qc = useQueryClient();
  const isDemo = auth.token === demoToken;
  const [view, setView] = useState<KitchenView>("orders");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [autoAssign, setAutoAssign] = useState(false);
  const [demoLive, setDemoLive] = useState(true);
  const [demoOrders, setDemoOrders] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const headers = useMemo(() => ({ token: auth.token, organizationId: auth.organizationId, branchId: auth.branchId }), [auth]);
  const dashboard = useQuery({ queryKey: ["dashboard", auth.token], queryFn: () => api<Record<string, string | number>>("/api/v1/dashboard", {}, auth.token) });
  const tables = useQuery({ queryKey: ["tables", auth.token], queryFn: () => api<any[]>("/api/v1/tables", {}, auth.token) });
  const products = useQuery({ queryKey: ["products", auth.token], queryFn: () => api<any[]>("/api/v1/products", {}, auth.token) });
  const orders = useQuery({ queryKey: ["orders", auth.token], queryFn: () => api<any[]>("/api/v1/orders", {}, auth.token) });
  const inventory = useQuery({ queryKey: ["inventory", auth.token], queryFn: () => api<any[]>("/api/v1/inventory/items", {}, auth.token) });
  const statusMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: string }) => api(`/api/v1/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: next }) }, auth.token),
    onSuccess: () => qc.invalidateQueries()
  });

  useEffect(() => {
    if (isDemo) return;
    const ws = new WebSocket(`${apiUrl.replace(/^http/, "ws")}/api/v1/events?token=${auth.token}`);
    ws.onmessage = () => {
      qc.invalidateQueries();
    };
    return () => ws.close();
  }, [auth.token, isDemo, qc]);

  useEffect(() => {
    if (!isDemo || !orders.data?.length || demoOrders.length) return;
    setDemoOrders(orders.data.map((order, index) => ({
      ...order,
      status: ["new", "assigned", "preparing"][index] ?? order.status,
      createdAt: Date.now() - (index + 1) * 420000
    })));
  }, [demoOrders.length, isDemo, orders.data]);

  useEffect(() => {
    if (!isDemo || !demoLive) return;
    const timer = window.setInterval(() => {
      setDemoOrders((current) => [makeIncomingOrder(Date.now() + current.length, autoAssign), ...current].slice(0, 18));
    }, 7000);
    return () => window.clearInterval(timer);
  }, [autoAssign, demoLive, isDemo]);

  const sourceOrders = isDemo ? demoOrders : orders.data ?? [];
  const visibleOrders = sourceOrders.filter((order) => order.status !== "cancelled");
  const activeOrders = visibleOrders.filter((order) => order.status !== "paid");
  const filteredOrders = (statusFilter === "paid" ? visibleOrders : activeOrders).filter((order) => {
    if (statusFilter === "active") return true;
    if (statusFilter === "preparing") return ["sent_to_kitchen", "preparing"].includes(order.status);
    return order.status === statusFilter;
  });
  const searchedOrders = filteredOrders.filter((order) => {
    const value = `${order.id} ${order.type} ${order.status} ${order.items?.map((item: any) => item.productName).join(" ")}`.toLowerCase();
    return value.includes(search.toLowerCase());
  });
  const newOrders = searchedOrders.filter((order) => ["new", "assigned"].includes(order.status)).slice(0, 4);
  const inProgressOrders = searchedOrders.filter((order) => ["sent_to_kitchen", "preparing", "ready", "delivered", "paid"].includes(order.status));
  const now = new Date();
  const dateLabel = now.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
  const timeLabel = now.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
  const statusTabs = [
    { label: "Nuevo", filter: "new" as const, value: activeOrders.filter((order) => order.status === "new").length, tone: "dark" },
    { label: "Asignado", filter: "assigned" as const, value: activeOrders.filter((order) => order.status === "assigned").length, tone: "gold" },
    { label: "En cocina", filter: "preparing" as const, value: activeOrders.filter((order) => ["sent_to_kitchen", "preparing"].includes(order.status)).length, tone: "red" },
    { label: "Listo", filter: "ready" as const, value: activeOrders.filter((order) => order.status === "ready").length, tone: "blue" },
    { label: "Completado", filter: "paid" as const, value: visibleOrders.filter((order) => order.status === "paid").length, tone: "plain" }
  ];
  const navItems = [
    { id: "orders" as const, label: "Pedidos", icon: ClipboardList },
    { id: "tables" as const, label: "Mesas", icon: Utensils },
    { id: "menu" as const, label: "Menú", icon: MenuIcon },
    { id: "locations" as const, label: "Sucursales", icon: MapPin },
    { id: "delivery" as const, label: "Reparto", icon: Truck },
    { id: "stats" as const, label: "Estadísticas", icon: BarChart3 },
    { id: "settings" as const, label: "Ajustes", icon: SlidersHorizontal },
    { id: "docs" as const, label: "Documentación", icon: BookOpen }
  ];

  function updateOrderStatus(id: string, next: string) {
    if (isDemo) {
      setDemoOrders((current) => current.map((order) => order.id === id ? { ...order, status: next } : order));
      return;
    }
    statusMutation.mutate({ id, next });
  }

  function addDemoOrder() {
    setDemoOrders((current) => [makeIncomingOrder(Date.now() + current.length, autoAssign), ...current].slice(0, 18));
  }

  function clearCompleted() {
    if (!isDemo) return;
    setDemoOrders((current) => current.filter((order) => order.status !== "paid" && order.status !== "cancelled"));
  }

  return (
    <main className="kitchen-shell">
      <section className="kitchen-frame">
        <aside className="kitchen-sidebar">
          <div>
            <div className="kitchen-logo">
              <BrandIcon />
              <div>
                <h1>TacoOS</h1>
                <p>{isDemo ? demoCompany.organization : "Kitchen"}</p>
              </div>
            </div>
            <div className="kitchen-clock">
              <span>{dateLabel}</span>
              <strong>{timeLabel}</strong>
            </div>
            <nav className="kitchen-nav" aria-label="Principal">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button className={view === item.id ? "active" : ""} type="button" onClick={() => setView(item.id)} key={item.id}>
                    <Icon size={20} /> {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="kitchen-sidebar-footer">
            <div className="operator-chip">
              <span>MS</span>
              <div>
                <strong>{demoCompany.manager}</strong>
                <small>{isDemo ? "Turno demo" : "Caja activa"}</small>
              </div>
            </div>
            <div className="sidebar-actions">
              <ThemeToggle compact />
              <button className="btn icon-btn" onClick={() => qc.invalidateQueries()} title="Actualizar"><RefreshCw size={18} /></button>
              <button className="btn icon-btn" onClick={clear} title="Salir"><LogOut size={18} /></button>
            </div>
          </div>
        </aside>

        <section className="kitchen-main">
          {view === "orders" ? (
            <>
              <header className="kitchen-topbar">
                <button className={statusFilter === "active" ? "status-tab status-tab-dark" : "status-tab"} type="button" onClick={() => setStatusFilter("active")}>
                  <span>{activeOrders.length}</span>
                  <strong>Activos</strong>
                </button>
                {statusTabs.map((tab) => <button className={`status-tab status-tab-${tab.tone} ${statusFilter === tab.filter ? "selected" : ""}`} type="button" onClick={() => setStatusFilter(tab.filter)} key={tab.label}>
                  <span>{tab.value}</span>
                  <strong>{tab.label}</strong>
                </button>)}
              </header>

              <section className="kitchen-section">
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">{isDemo ? "Demo en tiempo real" : "Operación en vivo"}</p>
                    <h2>Pedidos nuevos</h2>
                  </div>
                  <div className="board-actions">
                    <button className="btn btn-secondary" type="button" onClick={() => setDemoLive((value) => !value)} disabled={!isDemo}>
                      {demoLive ? <Pause size={18} /> : <Play size={18} />} {demoLive ? "Pausar demo" : "Reanudar demo"}
                    </button>
                    <button className="btn btn-primary" type="button" onClick={addDemoOrder} disabled={!isDemo}><Plus size={18} /> Pedido demo</button>
                    <label className="auto-switch">
                      <input type="checkbox" checked={autoAssign} onChange={(event) => setAutoAssign(event.target.checked)} />
                      <span />
                      Auto-asignar
                    </label>
                  </div>
                </div>

                <div className="new-order-grid">
                  {newOrders.map((order, index) => <NewOrderCard key={order.id} order={order} index={index} onAdvance={() => updateOrderStatus(order.id, nextOrderStatus(order.status))} />)}
                  {newOrders.length === 0 ? <p className="empty-state">No hay pedidos nuevos con este filtro.</p> : null}
                </div>
              </section>

              <section className="kitchen-section">
                <div className="section-heading">
                  <h2>En progreso</h2>
                  <div className="search-box">
                    <Search size={18} />
                    <input placeholder="Buscar pedidos" value={search} onChange={(event) => setSearch(event.target.value)} />
                  </div>
                </div>
                <div className="progress-grid">
                  {inProgressOrders.map((order, index) => <ProgressOrderCard key={order.id} order={order} index={index} onAdvance={() => updateOrderStatus(order.id, nextOrderStatus(order.status))} onCancel={() => updateOrderStatus(order.id, "cancelled")} />)}
                  {inProgressOrders.length === 0 ? <p className="empty-state">No hay pedidos en progreso.</p> : null}
                </div>
              </section>

              <section className="kitchen-summary">
                <SummaryCard label="Ventas hoy" value={`$${dashboard.data?.sales_today ?? "0.00"}`} />
                <SummaryCard label="Pedidos activos" value={activeOrders.length} />
                <SummaryCard label="Inventario bajo" value={dashboard.data?.low_inventory ?? inventory.data?.length ?? 0} />
                <button className="summary-card summary-button" type="button" onClick={clearCompleted} disabled={!isDemo}>
                  <span>Limpieza demo</span>
                  <strong>Quitar completados</strong>
                </button>
              </section>
            </>
          ) : <KitchenModuleView view={view} tables={tables.data ?? []} products={products.data ?? []} inventory={inventory.data ?? []} orders={visibleOrders} />}
        </section>
      </section>
    </main>
  );
}

function NewOrderCard({ order, index, onAdvance }: { order: any; index: number; onAdvance: () => void }) {
  const meta = orderMeta(order, index);

  return (
    <article className="new-order-card">
      <div className="order-card-head">
        <TimeRing minutes={meta.minutes} tone={index % 2 === 0 ? "green" : "blue"} />
        <div>
          <h3>{meta.customer}</h3>
          <p>{meta.address}</p>
        </div>
        <span className="order-number">#{meta.number}</span>
      </div>
      <div className="order-total">
        <span>Total</span>
        <strong>${order.total}</strong>
      </div>
      <div className="route-options">
        <button className="route-option fastest" type="button" onClick={onAdvance}>
          <span>~{meta.readyAt}</span>
          <b>Más rápido</b>
          <strong>{meta.station}</strong>
          <p>{meta.stationAddress}</p>
        </button>
        <button className="route-option closest" type="button" onClick={onAdvance}>
          <span>~{meta.readyAt}</span>
          <b>Más cercano</b>
          <strong>{meta.runner}</strong>
          <p>{meta.runnerAddress}</p>
        </button>
        <button className="more-btn" title="Más opciones"><MoreVertical size={18} /></button>
      </div>
      <div className="card-actions">
        <button className="btn btn-primary" type="button" onClick={onAdvance}>{nextOrderActionLabel(order.status)}</button>
      </div>
    </article>
  );
}

function ProgressOrderCard({ order, index, onAdvance, onCancel }: { order: any; index: number; onAdvance: () => void; onCancel: () => void }) {
  const meta = orderMeta(order, index + 2);
  const completeItems = ["ready", "delivered", "paid"].includes(order.status) ? order.items?.length : 1;

  return (
    <article className="progress-card">
      <div className="progress-card-head">
        <TimeRing minutes={meta.minutes} tone={order.status === "ready" ? "blue" : "red"} />
        <div>
          <h3>{meta.customer}</h3>
          <p>{meta.address}</p>
        </div>
        <div className="progress-status">
          <span>#{meta.number}</span>
          <b>{orderStatusLabel(order.status)}</b>
        </div>
      </div>
      <ul className="order-lines">
        {order.items?.map((item: any, itemIndex: number) => <li className={itemIndex >= completeItems ? "muted" : ""} key={item.id}>
          {itemIndex < completeItems ? <CheckCircle2 size={16} /> : <Circle size={16} />}
          <span>{item.productName}</span>
          <strong>${linePrice(item.productName)}</strong>
        </li>)}
      </ul>
      <div className="progress-footer">
        <button className="more-btn" title="Más opciones"><MoreVertical size={18} /></button>
        <span>Total</span>
        <strong>${order.total}</strong>
      </div>
      <div className="card-actions">
        {order.status === "paid" ? <span className="status-pill">Completado</span> : <button className="btn btn-primary" type="button" onClick={onAdvance}>{nextOrderActionLabel(order.status)}</button>}
        {order.status === "paid" ? null : <button className="btn" type="button" onClick={onCancel}>Cancelar</button>}
      </div>
    </article>
  );
}

function TimeRing({ minutes, tone }: { minutes: string; tone: "green" | "blue" | "red" }) {
  return (
    <div className={`time-ring time-${tone}`}>
      <Clock3 size={14} />
      <span>{minutes}</span>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="summary-card">
      <span>{label}</span>
      <strong>{String(value)}</strong>
    </div>
  );
}

function KitchenModuleView({ view, tables, products, inventory, orders }: { view: KitchenView; tables: any[]; products: any[]; inventory: any[]; orders: any[] }) {
  if (view === "docs") return <DocumentationView />;

  const titles: Record<KitchenView, { title: string; subtitle: string }> = {
    orders: { title: "Pedidos", subtitle: "Flujo operativo de cocina" },
    tables: { title: "Mesas", subtitle: "Estado de salón y capacidad" },
    menu: { title: "Menú", subtitle: "Productos disponibles para venta" },
    locations: { title: "Sucursales", subtitle: "Operación por punto de venta" },
    delivery: { title: "Reparto", subtitle: "Pedidos listos o en camino" },
    stats: { title: "Estadísticas", subtitle: "Lectura rápida del turno" },
    settings: { title: "Ajustes", subtitle: "Preferencias del tablero" },
    docs: { title: "Documentación", subtitle: "Guía del sistema" }
  };
  const title = titles[view];

  return (
    <section className="module-page">
      <div className="module-hero">
        <p className="eyebrow">{title.subtitle}</p>
        <h2>{title.title}</h2>
      </div>
      {view === "tables" ? <div className="module-grid">{tables.map((table) => <button className="module-card" type="button" key={table.id}><strong>{table.name}</strong><span>{tableStatusLabel(table.status)} · {table.seats} lugares</span></button>)}</div> : null}
      {view === "menu" ? <div className="module-grid">{products.map((product) => <button className="module-card" type="button" key={product.id}><strong>{product.name}</strong><span>${product.price}</span></button>)}</div> : null}
      {view === "locations" ? <div className="module-grid"><button className="module-card active" type="button"><strong>{demoCompany.branch}</strong><span>Abierta · Caja activa · {orders.length} pedidos</span></button><button className="module-card" type="button"><strong>Condesa</strong><span>Preparando apertura</span></button></div> : null}
      {view === "delivery" ? <div className="module-grid">{orders.filter((order) => ["ready", "delivered"].includes(order.status)).map((order) => <button className="module-card" type="button" key={order.id}><strong>#{order.id.slice(-5)}</strong><span>{orderTypeLabel(order.type)} · {orderStatusLabel(order.status)}</span></button>)}</div> : null}
      {view === "stats" ? <div className="module-grid"><SummaryCard label="Tickets" value={orders.length} /><SummaryCard label="Productos" value={products.length} /><SummaryCard label="Mesas" value={tables.length} /><SummaryCard label="Insumos" value={inventory.length} /></div> : null}
      {view === "settings" ? <div className="module-grid"><button className="module-card" type="button"><strong>Auto-asignación</strong><span>Activa el switch en Pedidos para simular asignación automática.</span></button><button className="module-card" type="button"><strong>Tema</strong><span>Usa el botón de luna/sol para alternar claro y oscuro.</span></button></div> : null}
    </section>
  );
}

function DocumentationView() {
  const docs = [
    ["Pedidos", "Recibe órdenes nuevas, asígnalas, mándalas a cocina, márcalas listas, libéralas y complétalas."],
    ["Mesas", "Muestra ocupación, reservaciones y capacidad para que salón y cocina compartan contexto."],
    ["Menú", "Lista productos activos del POS; en el demo alimenta las órdenes simuladas."],
    ["Reparto", "Concentra pedidos listos, liberados o de entrega para evitar perder órdenes."],
    ["Estadísticas", "Resume ventas, pedidos activos, inventario bajo y volumen del turno."],
    ["Demo realtime", "Cada 7 segundos entra un pedido. Puedes pausar, crear pedidos manuales y limpiar completados."]
  ];

  return (
    <section className="module-page">
      <div className="module-hero">
        <p className="eyebrow">Guía interna</p>
        <h2>Documentación del sistema</h2>
        <p>Esta pestaña explica qué hace cada módulo y cómo leer el flujo operativo sin salir del POS.</p>
      </div>
      <div className="docs-grid">
        {docs.map(([title, body]) => <article className="doc-card" key={title}>
          <h3>{title}</h3>
          <p>{body}</p>
        </article>)}
      </div>
    </section>
  );
}

function Tables({ tables, headers }: { tables: any[]; headers: { token: string; organizationId: string; branchId: string } }) {
  const qc = useQueryClient();
  const createTable = useMutation({
    mutationFn: (body: unknown) => api("/api/v1/tables", { method: "POST", body: JSON.stringify(body) }, headers.token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tables"] })
  });
  return (
    <section className="panel module">
      <div className="section-title">
        <h2><Utensils size={18} /> Mesas</h2>
        <span className="section-count">{tables.length}</span>
      </div>
      <form className="mt-3 grid grid-cols-[1fr_80px_44px] gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        createTable.mutate({ ...data, organizationId: headers.organizationId, branchId: headers.branchId });
        event.currentTarget.reset();
      }}>
        <input className="field" name="name" placeholder="Mesa" required />
        <input className="field" name="seats" type="number" min="1" defaultValue="4" />
        <button className="btn btn-primary" title="Crear mesa"><Plus size={18} /></button>
      </form>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {tables.map((table) => <div className="table-tile p-3" key={table.id}>
          <div className="flex items-start justify-between gap-2">
            <p className="font-black">{table.name}</p>
            <span className={tableStatusClass(table.status)}>{tableStatusLabel(table.status)}</span>
          </div>
          <p className="mt-3 text-sm text-[var(--muted)]">{table.seats} lugares</p>
        </div>)}
        {tables.length === 0 ? <p className="empty-state col-span-2">Sin mesas</p> : null}
      </div>
    </section>
  );
}

function Products({ products, headers }: { products: any[]; headers: { token: string; organizationId: string; branchId: string } }) {
  const qc = useQueryClient();
  const createProduct = useMutation({
    mutationFn: (body: unknown) => api("/api/v1/products", { method: "POST", body: JSON.stringify(body) }, headers.token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] })
  });
  return (
    <section className="panel module">
      <div className="section-title">
        <h2><ChefHat size={18} /> Productos</h2>
        <span className="section-count">{products.length}</span>
      </div>
      <form className="mt-3 grid grid-cols-[1fr_96px_44px] gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        createProduct.mutate({ ...data, organizationId: headers.organizationId, branchId: headers.branchId });
        event.currentTarget.reset();
      }}>
        <input className="field" name="name" placeholder="Producto" required />
        <input className="field" name="price" type="number" min="0" step="0.01" placeholder="0.00" required />
        <button className="btn btn-primary" title="Crear producto"><Plus size={18} /></button>
      </form>
      <div className="mt-3 grid gap-2">
        {products.map((product) => <div className="list-row flex justify-between p-3" key={product.id}>
          <span className="font-bold">{product.name}</span>
          <span className="font-black">${product.price}</span>
        </div>)}
        {products.length === 0 ? <p className="empty-state">Sin productos</p> : null}
      </div>
    </section>
  );
}

function Orders({ orders, products, tables, headers }: { orders: any[]; products: any[]; tables: any[]; headers: { token: string; organizationId: string; branchId: string } }) {
  const qc = useQueryClient();
  const createOrder = useMutation({
    mutationFn: (body: unknown) => api("/api/v1/orders", { method: "POST", body: JSON.stringify(body) }, headers.token),
    onSuccess: () => qc.invalidateQueries()
  });
  const status = useMutation({
    mutationFn: ({ id, next }: { id: string; next: string }) => api(`/api/v1/orders/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: next }) }, headers.token),
    onSuccess: () => qc.invalidateQueries()
  });
  return (
    <section className="panel module">
      <div className="section-title">
        <h2><Send size={18} /> Pedidos</h2>
        <span className="section-count">{orders.length}</span>
      </div>
      <form className="mt-3 grid gap-2 sm:grid-cols-[120px_1fr_82px_44px]" onSubmit={(event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        createOrder.mutate({
          organizationId: headers.organizationId,
          branchId: headers.branchId,
          type: data.type,
          tableId: data.tableId || undefined,
          items: [{ productId: data.productId, quantity: Number(data.quantity), modifiers: [] }]
        });
        event.currentTarget.reset();
      }}>
        <select className="field" name="type" defaultValue="table">
          <option value="table">Mesa</option>
          <option value="takeaway">Para llevar</option>
          <option value="delivery">Entrega</option>
        </select>
        <select className="field" name="productId" required>
          <option value="">Producto</option>
          {products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}
        </select>
        <input className="field" name="quantity" type="number" min="1" defaultValue="1" />
        <button className="btn btn-primary" title="Enviar"><Plus size={18} /></button>
        <select className="field sm:col-span-4" name="tableId" defaultValue="">
          <option value="">Sin mesa</option>
          {tables.map((table) => <option key={table.id} value={table.id}>{table.name}</option>)}
        </select>
      </form>
      <div className="mt-4 grid gap-3">
        {orders.map((order) => <article className="order-card p-3" key={order.id}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xl font-black">${order.total}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">{orderTypeLabel(order.type)}</p>
            </div>
            <select className="field" value={order.status} onChange={(event) => status.mutate({ id: order.id, next: event.target.value })}>
              <option value="sent_to_kitchen">En cocina</option>
              <option value="preparing">Preparando</option>
              <option value="ready">Listo</option>
              <option value="delivered">Entregado</option>
              <option value="cancelled">Cancelado</option>
            </select>
          </div>
          <ul className="mt-3 grid gap-1 text-sm">
            {order.items?.map((item: any) => <li key={item.id}>{item.quantity} x {item.productName}</li>)}
          </ul>
        </article>)}
        {orders.length === 0 ? <p className="empty-state">Sin pedidos activos</p> : null}
      </div>
    </section>
  );
}

function Payments({ orders, headers }: { orders: any[]; headers: { token: string; organizationId: string; branchId: string } }) {
  const qc = useQueryClient();
  const pay = useMutation({
    mutationFn: (body: unknown) => api("/api/v1/payments", { method: "POST", body: JSON.stringify(body) }, headers.token),
    onSuccess: () => qc.invalidateQueries()
  });
  return (
    <section className="panel module">
      <div className="section-title">
        <h2><CreditCard size={18} /> Pagos</h2>
        <span className="section-count">{orders.length}</span>
      </div>
      <form className="mt-3 grid gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        pay.mutate({ ...data, organizationId: headers.organizationId, branchId: headers.branchId });
        event.currentTarget.reset();
      }}>
        <select className="field" name="orderId" required>
          <option value="">Pedido</option>
          {orders.map((order) => <option key={order.id} value={order.id}>${order.total} · {orderStatusLabel(order.status)}</option>)}
        </select>
        <div className="grid grid-cols-[1fr_120px] gap-2">
          <input className="field" name="amount" type="number" min="0.01" step="0.01" placeholder="Monto" required />
          <select className="field" name="method" defaultValue="cash">
            <option value="cash">Efectivo</option>
            <option value="card">Tarjeta</option>
            <option value="transfer">Transferencia</option>
            <option value="terminal">Terminal</option>
            <option value="other">Otro</option>
          </select>
        </div>
        <button className="btn btn-primary"><Banknote size={18} /> Cobrar</button>
      </form>
    </section>
  );
}

function Inventory({ rows, headers }: { rows: any[]; headers: { token: string; organizationId: string; branchId: string } }) {
  const qc = useQueryClient();
  const createItem = useMutation({
    mutationFn: (body: unknown) => api("/api/v1/inventory/items", { method: "POST", body: JSON.stringify(body) }, headers.token),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["inventory"] })
  });
  return (
    <section className="panel module">
      <div className="section-title">
        <h2><Store size={18} /> Inventario</h2>
        <span className="section-count">{rows.length}</span>
      </div>
      <form className="mt-3 grid grid-cols-[1fr_72px_44px] gap-2" onSubmit={(event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        createItem.mutate({ ...data, organizationId: headers.organizationId, branchId: headers.branchId });
        event.currentTarget.reset();
      }}>
        <input className="field" name="name" placeholder="Insumo" required />
        <input className="field" name="unit" placeholder="kg" required />
        <button className="btn btn-primary" title="Crear insumo"><Plus size={18} /></button>
      </form>
      <div className="mt-3 grid gap-2">
        {rows.map((row) => <div className="list-row flex justify-between p-3" key={row.inventory_item_id}>
          <span className="font-bold">{row.name}</span>
          <span className="font-black">{row.quantity} {row.unit}</span>
        </div>)}
        {rows.length === 0 ? <p className="empty-state">Sin inventario</p> : null}
      </div>
    </section>
  );
}

function BrandIcon() {
  return (
    <span className="brand-icon" aria-hidden="true">
      <svg viewBox="0 0 64 64" role="img">
        <path className="taco-shell" d="M9 39c3-17 13-27 24-27 12 0 21 10 24 27H9Z" />
        <path className="taco-fill-red" d="M21 34c3-5 7-8 12-8 6 0 10 3 12 8H21Z" />
        <path className="taco-fill-green" d="M16 36c4-8 9-12 17-12 8 0 13 4 16 12" />
        <path className="taco-line" d="M12 39h40M20 34l4 5m9-8 1 8m10-6-5 6" />
      </svg>
    </span>
  );
}

function TacoHeroArt({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "taco-art taco-art-compact" : "taco-art"} aria-hidden="true">
      <svg viewBox="0 0 420 260">
        <path className="plate" d="M59 198c42 28 257 31 304 2 28-17 15-43-32-52-58-12-190-11-247 1-44 10-53 31-25 49Z" />
        <path className="shell-large" d="M75 164c21-78 73-121 139-121 68 0 118 43 139 121H75Z" />
        <path className="filling-red" d="M114 150c14-38 51-63 100-63 50 0 86 24 100 63H114Z" />
        <path className="filling-green" d="M96 152c24-47 63-73 118-73 55 0 94 26 119 73" />
        <path className="filling-cheese" d="M135 129h158" />
        <path className="taco-detail" d="M121 164h188M156 124l17 40m43-58 4 58m55-43-31 43" />
        <circle className="lime" cx="334" cy="84" r="22" />
        <path className="lime-line" d="M334 62v44m-16-7 32-30m-38 14 44 3" />
        <path className="pepper" d="M80 82c24 0 43 13 55 38-31 7-54-3-69-29" />
        <circle className="tomato" cx="105" cy="118" r="10" />
        <circle className="tomato" cx="310" cy="132" r="8" />
      </svg>
    </div>
  );
}

function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const theme = useTheme((state) => state.theme);
  const toggle = useTheme((state) => state.toggle);
  const label = theme === "dark" ? "Modo claro" : "Modo oscuro";

  return (
    <button className={compact ? "btn icon-btn" : "btn theme-toggle"} type="button" onClick={toggle} title={label}>
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
      {compact ? null : <span>{label}</span>}
    </button>
  );
}

function orderMeta(order: any, index: number) {
  const demos = [
    {
      customer: "Tomás Molina",
      address: "Mesa 1 · 4 personas",
      number: "93875",
      minutes: "0:18",
      readyAt: "12:45",
      station: "Cocina pastor",
      stationAddress: "Plancha 2",
      runner: "Barra fría",
      runnerAddress: "Salsas y bebidas"
    },
    {
      customer: "Stephanie May",
      address: "Pedido para llevar",
      number: "93876",
      minutes: "0:06",
      readyAt: "12:45",
      station: "Cocina comal",
      stationAddress: "Línea 1",
      runner: "Empaque",
      runnerAddress: "Mostrador"
    },
    {
      customer: "Lucas Pineda",
      address: "Terraza 3",
      number: "93877",
      minutes: "10:35",
      readyAt: "12:58",
      station: "Cocina caliente",
      stationAddress: "Línea 2",
      runner: "Mesero Leo",
      runnerAddress: "Patio"
    },
    {
      customer: "Tamara Juárez",
      address: "Entrega · Roma Norte",
      number: "93878",
      minutes: "12:15",
      readyAt: "13:05",
      station: "Revisión final",
      stationAddress: "Expo",
      runner: "Reparto moto",
      runnerAddress: "Puerta principal"
    }
  ];
  const meta = demos[index % demos.length] ?? demos[0];
  return {
    ...meta,
    customer: order.customer ?? meta.customer,
    address: order.type === "table" ? meta.address : orderTypeLabel(order.type),
    number: order.id?.replace(/\D/g, "").slice(-5).padStart(5, "0") ?? meta.number
  };
}

function linePrice(productName: string) {
  if (productName.includes("arrachera")) return "42.00";
  if (productName.includes("Quesadilla")) return "58.00";
  if (productName.includes("Guacamole")) return "65.00";
  if (productName.includes("jamaica")) return "24.00";
  return "28.00";
}

function makeIncomingOrder(seed: number, autoAssign: boolean) {
  const customers = ["Ana Robles", "Diego Santos", "Paola Cruz", "Iván Herrera", "Nadia León", "Marco Villa"];
  const combos = [
    [{ id: `item-${seed}-1`, quantity: 3, productName: "Taco al pastor" }, { id: `item-${seed}-2`, quantity: 1, productName: "Agua de jamaica" }],
    [{ id: `item-${seed}-1`, quantity: 2, productName: "Taco de arrachera" }],
    [{ id: `item-${seed}-1`, quantity: 1, productName: "Quesadilla de birria" }, { id: `item-${seed}-2`, quantity: 1, productName: "Guacamole chico" }]
  ];
  const items = combos[seed % combos.length];
  const total = items.reduce((sum, item) => sum + Number(linePrice(item.productName)) * item.quantity, 0).toFixed(2);

  return {
    id: `demo-${seed}`,
    total,
    type: seed % 3 === 0 ? "delivery" : seed % 2 === 0 ? "takeaway" : "table",
    status: autoAssign ? "assigned" : "new",
    createdAt: Date.now(),
    customer: customers[seed % customers.length],
    items
  };
}

function nextOrderStatus(status: string) {
  if (status === "new") return "assigned";
  if (status === "assigned") return "preparing";
  if (status === "sent_to_kitchen") return "preparing";
  if (status === "preparing") return "ready";
  if (status === "ready") return "delivered";
  if (status === "delivered") return "paid";
  return "paid";
}

function nextOrderActionLabel(status: string) {
  if (status === "new") return "Asignar";
  if (status === "assigned") return "Enviar a cocina";
  if (status === "sent_to_kitchen") return "Preparar";
  if (status === "preparing") return "Marcar listo";
  if (status === "ready") return "Liberar";
  if (status === "delivered") return "Completar";
  return "Completar";
}

function tableStatusLabel(status: string) {
  if (status === "occupied") return "Ocupada";
  if (status === "reserved") return "Reservada";
  return "Libre";
}

function tableStatusClass(status: string) {
  if (status === "occupied") return "status-pill danger";
  if (status === "reserved") return "status-pill warn";
  return "status-pill";
}

function orderTypeLabel(type: string) {
  if (type === "takeaway") return "Para llevar";
  if (type === "delivery") return "Entrega";
  return "Mesa";
}

function orderStatusLabel(status: string) {
  if (status === "new") return "Nuevo";
  if (status === "assigned") return "Asignado";
  if (status === "sent_to_kitchen") return "En cocina";
  if (status === "preparing") return "Preparando";
  if (status === "ready") return "Listo";
  if (status === "delivered") return "Entregado";
  if (status === "paid") return "Completado";
  if (status === "cancelled") return "Cancelado";
  return status;
}
