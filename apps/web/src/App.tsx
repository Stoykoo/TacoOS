import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, ChefHat, CreditCard, LogIn, Plus, RefreshCw, Save, Send, Store, Utensils, Wifi } from "lucide-react";
import { FormEvent, useEffect, useMemo } from "react";
import { create } from "zustand";

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:4000";
const queryClient = new QueryClient();

type AuthState = {
  token: string;
  organizationId: string;
  branchId: string;
  setAuth: (auth: { token: string; organizationId: string; branchId: string }) => void;
  clear: () => void;
};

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

async function api<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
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

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TacoOS />
    </QueryClientProvider>
  );
}

function TacoOS() {
  const auth = useAuth();
  const setup = useQuery({ queryKey: ["setup"], queryFn: () => api<{ needsBootstrap: boolean }>("/api/v1/setup/status") });

  if (setup.isLoading) return <Fullscreen title="TacoOS" subtitle="Conectando API local" />;
  if (setup.error) return <Fullscreen title="TacoOS" subtitle="API local no disponible" />;
  if (!auth.token && setup.data?.needsBootstrap) return <Bootstrap />;
  if (!auth.token) return <Login />;
  return <POS />;
}

function Fullscreen({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <main className="auth-shell">
      <section className="panel w-full max-w-sm p-6 shadow-[var(--shadow)]">
        <div className="brand-lockup">
          <div className="brand-icon">T</div>
          <div>
            <h1 className="text-2xl font-black">{title}</h1>
            <p className="text-sm text-[var(--muted)]">{subtitle}</p>
          </div>
        </div>
      </section>
    </main>
  );
}

function AuthFrame({ mode, children }: { mode: "setup" | "login"; children: React.ReactNode }) {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <aside className="brand-pane">
          <div className="grid gap-6">
            <div className="brand-mark">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-black/25 text-[var(--maiz)]">T</span>
              <span>TacoOS</span>
            </div>
            <span className="brand-chip">{mode === "setup" ? "Primer arranque" : "Acceso local"}</span>
          </div>
          <div className="brand-stat-grid">
            <div className="brand-stat">
              <span>Edge Server</span>
              <strong>Local</strong>
            </div>
            <div className="brand-stat">
              <span>Datos</span>
              <strong>PostgreSQL</strong>
            </div>
            <div className="brand-stat">
              <span>Operacion</span>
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
          <p className="eyebrow">Configuracion inicial</p>
          <h1 className="mt-1 text-3xl font-black">Crear operacion</h1>
        </div>
        <div className="form-grid">
          <div className="field-group">
            <label>Organizacion</label>
            <input className="field" name="organizationName" placeholder="Taqueria El Norte" required />
          </div>
          <div className="field-group">
            <label>Sucursal</label>
            <input className="field" name="branchName" placeholder="Centro" required />
          </div>
          <div className="field-group">
            <label>Owner</label>
            <input className="field" name="fullName" placeholder="Nombre completo" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field-group">
              <label>Email</label>
              <input className="field" name="email" placeholder="owner@tacoos.local" type="email" required />
            </div>
            <div className="field-group">
              <label>Password</label>
              <input className="field" name="password" placeholder="Minimo 10 caracteres" type="password" minLength={10} required />
            </div>
          </div>
        </div>
        <button className="btn btn-primary w-full" disabled={mutation.isPending}><Save size={18} /> Crear</button>
        {mutation.error ? <p className="text-sm text-[var(--accent-2)]">{mutation.error.message}</p> : null}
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
          <p className="eyebrow">Sesion</p>
          <h1 className="mt-1 text-3xl font-black">Entrar a TacoOS</h1>
        </div>
        <div className="form-grid">
          <div className="field-group">
            <label>Email</label>
            <input className="field" name="email" placeholder="owner@tacoos.local" type="email" required />
          </div>
          <div className="field-group">
            <label>Password</label>
            <input className="field" name="password" placeholder="Password" type="password" required />
          </div>
        </div>
        <button className="btn btn-primary w-full" disabled={mutation.isPending}><LogIn size={18} /> Entrar</button>
        {mutation.error ? <p className="text-sm text-[var(--accent-2)]">{mutation.error.message}</p> : null}
      </form>
    </AuthFrame>
  );
}

function POS() {
  const auth = useAuth();
  const qc = useQueryClient();
  const headers = useMemo(() => ({ token: auth.token, organizationId: auth.organizationId, branchId: auth.branchId }), [auth]);
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Record<string, string | number>>("/api/v1/dashboard", {}, auth.token) });
  const tables = useQuery({ queryKey: ["tables"], queryFn: () => api<any[]>("/api/v1/tables", {}, auth.token) });
  const products = useQuery({ queryKey: ["products"], queryFn: () => api<any[]>("/api/v1/products", {}, auth.token) });
  const orders = useQuery({ queryKey: ["orders"], queryFn: () => api<any[]>("/api/v1/orders", {}, auth.token) });
  const inventory = useQuery({ queryKey: ["inventory"], queryFn: () => api<any[]>("/api/v1/inventory/items", {}, auth.token) });

  useEffect(() => {
    const ws = new WebSocket(`${apiUrl.replace(/^http/, "ws")}/api/v1/events?token=${auth.token}`);
    ws.onmessage = () => {
      qc.invalidateQueries();
    };
    return () => ws.close();
  }, [auth.token, qc]);

  const activeOrders = (orders.data ?? []).filter((order) => order.status !== "paid" && order.status !== "cancelled");

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="app-bar">
          <div className="brand-lockup">
            <div className="brand-icon">T</div>
            <div>
              <h1 className="text-xl font-black leading-none">TacoOS</h1>
              <p className="mt-1 text-xs font-bold uppercase text-[var(--muted)]">Local Edge POS</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="status-pill"><Wifi size={14} /> Local</span>
            <button className="btn" onClick={() => qc.invalidateQueries()}><RefreshCw size={18} /> Actualizar</button>
          </div>
        </div>
      </header>

      <div className="content-shell">
        <section className="grid gap-3 sm:grid-cols-4">
          <Metric label="Ventas hoy" value={`$${dashboard.data?.sales_today ?? "0.00"}`} />
          <Metric label="Pedidos" value={dashboard.data?.active_orders ?? 0} />
          <Metric label="Mesas ocupadas" value={dashboard.data?.occupied_tables ?? 0} />
          <Metric label="Inventario bajo" value={dashboard.data?.low_inventory ?? 0} />
        </section>

        <section className="grid gap-4 lg:grid-cols-[1fr_1.3fr_1fr]">
          <div className="grid gap-4">
            <Tables tables={tables.data ?? []} headers={headers} />
            <Products products={products.data ?? []} headers={headers} />
          </div>
          <Orders orders={activeOrders} products={products.data ?? []} tables={tables.data ?? []} headers={headers} />
          <div className="grid gap-4">
            <Payments orders={activeOrders} headers={headers} />
            <Inventory rows={inventory.data ?? []} headers={headers} />
          </div>
        </section>
      </div>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="metric-card">
      <p className="metric-label">{label}</p>
      <p className="metric-value">{String(value)}</p>
    </div>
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
            <span className={table.status === "occupied" ? "status-pill danger" : table.status === "reserved" ? "status-pill warn" : "status-pill"}>{table.status}</span>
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
          <option value="takeaway">Llevar</option>
          <option value="delivery">Delivery</option>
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
              <p className="mt-1 text-sm text-[var(--muted)]">{order.type}</p>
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
          {orders.map((order) => <option key={order.id} value={order.id}>${order.total} · {order.status}</option>)}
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
