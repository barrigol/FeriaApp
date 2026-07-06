import { useState, useEffect, useMemo, useRef } from "react";
import {
  ShoppingBasket,
  Plus,
  Trash2,
  Check,
  ChevronDown,
  ChevronRight,
  TrendingUp,
  Loader2,
  X,
  Download,
  User,
  Pencil,
} from "lucide-react";
import * as XLSX from "xlsx";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import { ensureSignedIn } from "./firebase";
import { subscribe, save } from "./storage";

const COMMON_ITEMS = [
  { name: "Papas", unit: "kg" },
  { name: "Tomates", unit: "kg" },
  { name: "Cebolla", unit: "kg" },
  { name: "Palta", unit: "unidad" },
  { name: "Zanahoria", unit: "kg" },
  { name: "Cilantro", unit: "atado" },
  { name: "Limón", unit: "kg" },
  { name: "Ajo", unit: "malla" },
  { name: "Pimentón", unit: "kg" },
  { name: "Choclo", unit: "unidad" },
  { name: "Manzana", unit: "kg" },
  { name: "Plátano", unit: "kg" },
  { name: "Huevos", unit: "bandeja" },
  { name: "Lechuga", unit: "unidad" },
];

const UNITS = ["kg", "unidad", "atado", "bandeja", "malla"];
const SWIPE_THRESHOLD = 90;

const NAVY = "#2A4B5E";
const BRICK = "#A63D2F";
const CREAM_STRIPE = "#F3ECDD";
const MUSTARD = "#D4A017";
const PAPER = "#EFE6D6";
const INK = "#2B2620";

const CLP = (n) =>
  "$" + Math.round(n || 0).toLocaleString("es-CL", { maximumFractionDigits: 0 });

const fmtDate = (iso) => {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });
};

const todayISO = () => new Date().toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 10);

const LOCAL_NAME_KEY = "feria-mi-nombre";

export default function FeriaApp() {
  const [tab, setTab] = useState("lista");
  const [loading, setLoading] = useState(true);
  const [list, setList] = useState([]);
  const [productos, setProductos] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [listName, setListName] = useState("Mi lista de compras");
  const [customName, setCustomName] = useState("");
  const [error, setError] = useState("");
  const [miNombre, setMiNombre] = useState("");
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [presupuestos, setPresupuestos] = useState({ feria: 20000, super: 100000 });

  // "Mi nombre" lives only on this device (localStorage), same as before.
  useEffect(() => {
    const stored = localStorage.getItem(LOCAL_NAME_KEY);
    if (stored) setMiNombre(stored);
    else setShowNamePrompt(true);
  }, []);

  // Everything else is shared via Firebase Realtime Database.
  useEffect(() => {
    let unsubs = [];
    (async () => {
      try {
        await ensureSignedIn();

        unsubs.push(subscribe("feria-lista", (v) => setList(v || [])));
        unsubs.push(subscribe("feria-compras", (v) => setPurchases(v || [])));
        unsubs.push(subscribe("feria-lista-nombre", (v) => setListName(v?.nombre || "Mi lista de compras")));
        unsubs.push(subscribe("feria-presupuestos", (v) => setPresupuestos(v || { feria: 20000, super: 100000 })));
        unsubs.push(
          subscribe("feria-productos", (v) => {
            if (v && v.length) {
              setProductos(v);
            } else {
              const seed = COMMON_ITEMS.map((c) => ({ name: c.name, unit: c.unit, count: 0, lastBought: null }));
              setProductos(seed);
              save("feria-productos", seed).catch(() => {});
            }
          })
        );

        setLoading(false);
      } catch (e) {
        setError("No se pudo conectar con la base de datos. Revisa la configuración de Firebase.");
        setLoading(false);
      }
    })();

    return () => unsubs.forEach((u) => u && u());
  }, []);

  function guardarMiNombre(nombre) {
    const clean = nombre.trim();
    if (!clean) return;
    setMiNombre(clean);
    setShowNamePrompt(false);
    localStorage.setItem(LOCAL_NAME_KEY, clean);
  }

  async function saveListName(nombre) {
    setListName(nombre);
    try {
      await save("feria-lista-nombre", { nombre });
    } catch {
      setError("No se pudo guardar el nombre de la lista.");
    }
  }

  async function saveList(next) {
    setList(next);
    try {
      await save("feria-lista", next);
    } catch {
      setError("No se pudo guardar la lista.");
    }
  }

  async function saveProductos(next) {
    setProductos(next);
    try {
      await save("feria-productos", next);
    } catch {
      setError("No se pudo guardar los productos frecuentes.");
    }
  }

  async function savePurchases(next) {
    setPurchases(next);
    try {
      await save("feria-compras", next);
    } catch {
      setError("No se pudo guardar el historial.");
    }
  }

  async function saveBudget(destino, value) {
    const next = { ...presupuestos, [destino]: value };
    setPresupuestos(next);
    try {
      await save("feria-presupuestos", next);
    } catch {
      setError("No se pudo guardar el presupuesto.");
    }
  }

  function classifyItem(id, destino) {
    saveList(list.map((i) => (i.id === id ? { ...i, destino } : i)));
  }

  function guardarBorrador(id, fields) {
    saveList(list.map((i) => (i.id === id ? { ...i, ...fields } : i)));
  }

  async function addItem(name, unit = "kg") {
    const clean = name.trim();
    if (!clean) return;
    if (list.some((i) => i.name.toLowerCase() === clean.toLowerCase())) return;
    await saveList([...list, { id: uid(), name: clean, unit, qty: 1, destino: null, addedBy: miNombre || "Sin nombre" }]);
    const known = productos.find((p) => p.name.toLowerCase() === clean.toLowerCase());
    if (!known) {
      await saveProductos([...productos, { name: clean, unit, count: 0, lastBought: null }]);
    }
  }

  function removeItem(id) {
    saveList(list.filter((i) => i.id !== id));
  }

  function updateItemField(id, field, value) {
    saveList(list.map((i) => (i.id === id ? { ...i, [field]: value } : i)));
  }

  async function confirmarCompra(item, destino, qty, unit, price) {
    const record = {
      id: uid(),
      date: todayISO(),
      name: item.name,
      qty: Number(qty) || 0,
      unit,
      price: Number(price) || 0,
      destino,
      addedBy: miNombre || "Sin nombre",
    };
    await savePurchases([record, ...purchases]);
    const known = productos.find((p) => p.name.toLowerCase() === item.name.toLowerCase());
    const nextProductos = known
      ? productos.map((p) =>
          p.name.toLowerCase() === item.name.toLowerCase()
            ? { ...p, count: (p.count || 0) + 1, lastBought: record.date, unit }
            : p
        )
      : [...productos, { name: item.name, unit, count: 1, lastBought: record.date }];
    await saveProductos(nextProductos);
    await saveList(list.filter((i) => i.id !== item.id));
  }

  async function deshacerUltimaCompra() {
    if (purchases.length === 0) return;
    const last = purchases[0];
    const restoredItem = {
      id: uid(),
      name: last.name,
      unit: last.unit,
      qty: last.qty,
      destino: last.destino,
      addedBy: last.addedBy,
    };
    await saveList([...list, restoredItem]);
    await savePurchases(purchases.slice(1));
    const known = productos.find((p) => p.name.toLowerCase() === last.name.toLowerCase());
    if (known) {
      await saveProductos(
        productos.map((p) =>
          p.name.toLowerCase() === last.name.toLowerCase() ? { ...p, count: Math.max(0, (p.count || 0) - 1) } : p
        )
      );
    }
  }

  function exportExcel() {
    if (purchases.length === 0) return;
    const rows = purchases.map((p) => ({
      Fecha: p.date,
      Producto: p.name,
      Cantidad: p.qty,
      Unidad: p.unit,
      "Precio pagado": p.price,
      Destino: p.destino === "feria" ? "Feria" : "Súper",
      "Registrado por": p.addedBy || "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 12 }, { wch: 16 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 10 }, { wch: 16 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Compras");
    XLSX.writeFile(wb, `feria-historial-${todayISO()}.xlsx`);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: PAPER }}>
        <Loader2 className="animate-spin" style={{ color: NAVY }} size={32} />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: PAPER, fontFamily: "'Work Sans', sans-serif", color: INK }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Work+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap');
        .font-display { font-family: 'Caveat', cursive; }
        .font-mono { font-family: 'JetBrains Mono', monospace; }
        .tag-hole {
          position: absolute; top: -8px; left: 14px; width: 14px; height: 14px;
          border-radius: 999px; background: ${PAPER}; border: 2px solid ${NAVY};
        }
      `}</style>

      {showNamePrompt && <NamePrompt onSave={guardarMiNombre} onSkip={() => setShowNamePrompt(false)} />}

      <div
        className="relative px-5 pt-6 pb-9"
        style={{
          backgroundImage: `repeating-linear-gradient(45deg, ${BRICK}, ${BRICK} 22px, ${CREAM_STRIPE} 22px, ${CREAM_STRIPE} 44px)`,
        }}
      >
        <div className="rounded-xl px-3 py-2 inline-block" style={{ background: "rgba(43,38,32,0.35)", backdropFilter: "blur(2px)" }}>
          <div className="flex items-center gap-2">
            <ShoppingBasket className="text-[#FBF8F2]" size={24} />
            <h1 className="font-display text-3xl text-[#FBF8F2] leading-none">Feria del Sábado</h1>
          </div>
          <p className="text-[#F3ECDD] text-xs mt-1 opacity-90">Lista compartida · lo que llevas cada semana</p>
        </div>
        <button
          onClick={() => setShowNamePrompt(true)}
          className="absolute top-6 right-5 flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-full"
          style={{ background: "rgba(43,38,32,0.35)", color: "#FBF8F2" }}
        >
          <User size={13} />
          {miNombre || "Sin nombre"}
        </button>
      </div>

      {error && (
        <div className="mx-4 mt-3 text-sm bg-[#B23A2E]/10 text-[#B23A2E] px-3 py-2 rounded-lg flex justify-between items-center">
          {error}
          <button onClick={() => setError("")}><X size={16} /></button>
        </div>
      )}

      <div className="flex-1 px-4 pt-4 pb-24 -mt-4">
        {tab === "lista" && (
          <ListaTab
            list={list}
            productos={productos}
            addItem={addItem}
            removeItem={removeItem}
            updateItemField={updateItemField}
            customName={customName}
            setCustomName={setCustomName}
            listName={listName}
            saveListName={saveListName}
            goToComprar={() => setTab("comprar")}
          />
        )}
        {tab === "comprar" && (
          <ComprarTab
            list={list}
            productos={productos}
            purchases={purchases}
            presupuestos={presupuestos}
            saveBudget={saveBudget}
            confirmarCompra={confirmarCompra}
            classifyItem={classifyItem}
            guardarBorrador={guardarBorrador}
            deshacerUltimaCompra={deshacerUltimaCompra}
            goToHistorial={() => setTab("historial")}
          />
        )}
        {tab === "historial" && <HistorialTab purchases={purchases} onExport={exportExcel} />}
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-[#FBF8F2] border-t flex" style={{ borderColor: `${NAVY}26` }}>
        {[
          { id: "lista", label: "Lista", icon: ShoppingBasket },
          { id: "comprar", label: "Comprar", icon: Check },
          { id: "historial", label: "Historial", icon: TrendingUp },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="flex-1 py-3 flex flex-col items-center gap-1"
              style={{ color: active ? NAVY : "#9A9182" }}
            >
              <Icon size={20} strokeWidth={active ? 2.5 : 2} />
              <span className="text-xs font-medium">{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function NamePrompt({ onSave, onSkip }) {
  const [val, setVal] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6" style={{ background: "rgba(43,38,32,0.55)" }}>
      <div className="bg-[#FBF8F2] rounded-2xl p-5 w-full max-w-sm">
        <p className="font-display text-2xl mb-1" style={{ color: NAVY }}>¿Cómo te llamas?</p>
        <p className="text-sm mb-3" style={{ color: `${INK}99` }}>
          Así sabemos quién agregó cada producto o registró cada compra. Solo se guarda en este dispositivo.
        </p>
        <input
          autoFocus
          value={val}
          onChange={(e) => setVal(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onSave(val)}
          placeholder="Ej: Daniel"
          className="w-full px-3 py-2 rounded-lg text-sm outline-none mb-3"
          style={{ background: PAPER }}
        />
        <div className="flex gap-2">
          <button onClick={onSkip} className="flex-1 py-2 rounded-lg text-sm" style={{ color: `${INK}80` }}>Ahora no</button>
          <button onClick={() => onSave(val)} className="flex-1 py-2 rounded-lg text-sm font-semibold text-[#FBF8F2]" style={{ background: NAVY }}>Guardar</button>
        </div>
      </div>
    </div>
  );
}

function ItemTag({ children, className = "", style = {} }) {
  return (
    <div className={`relative bg-[#FBF8F2] rounded-lg border ${className}`} style={{ borderColor: `${NAVY}33`, ...style }}>
      <div className="tag-hole" />
      {children}
    </div>
  );
}

function ListaTab({ list, productos, addItem, removeItem, updateItemField, customName, setCustomName, listName, saveListName, goToComprar }) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(listName);

  useEffect(() => setNameDraft(listName), [listName]);

  const suggestions = useMemo(() => {
    const inListLower = new Set(list.map((i) => i.name.toLowerCase()));
    return productos
      .filter((p) => !inListLower.has(p.name.toLowerCase()))
      .slice()
      .sort(
        (a, b) =>
          (b.count || 0) - (a.count || 0) ||
          (b.lastBought || "").localeCompare(a.lastBought || "") ||
          a.name.localeCompare(b.name)
      );
  }, [productos, list]);

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        {editingName ? (
          <input
            autoFocus
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={() => {
              saveListName(nameDraft.trim() || "Mi lista de compras");
              setEditingName(false);
            }}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            className="font-display text-2xl bg-transparent outline-none border-b flex-1"
            style={{ color: NAVY, borderColor: NAVY }}
          />
        ) : (
          <button onClick={() => setEditingName(true)} className="font-display text-2xl flex items-center gap-2" style={{ color: NAVY }}>
            {listName}
            <Pencil size={14} className="opacity-50" />
          </button>
        )}
      </div>

      <div className="bg-[#FBF8F2] rounded-xl p-3 shadow-sm mb-4">
        <p className="text-xs font-semibold mb-2 uppercase tracking-wide" style={{ color: NAVY }}>Agregar rápido</p>
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {suggestions.map((c) => (
            <button
              key={c.name}
              onClick={() => addItem(c.name, c.unit)}
              className="shrink-0 px-3 py-1.5 rounded-full text-sm font-medium whitespace-nowrap"
              style={{ background: `${NAVY}1A`, color: NAVY }}
            >
              + {c.name}
            </button>
          ))}
        </div>
        <div className="flex gap-2 mt-3">
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                addItem(customName);
                setCustomName("");
              }
            }}
            placeholder="Otro producto..."
            className="flex-1 px-3 py-2 rounded-lg text-sm outline-none"
            style={{ background: PAPER }}
          />
          <button
            onClick={() => { addItem(customName); setCustomName(""); }}
            className="px-3 rounded-lg text-[#FBF8F2]"
            style={{ background: NAVY }}
          >
            <Plus size={18} />
          </button>
        </div>
      </div>

      <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: `${NAVY}B3` }}>Tu lista ({list.length})</p>

      {list.length === 0 ? (
        <p className="text-sm py-6 text-center" style={{ color: `${INK}99` }}>
          Aún no hay nada en la lista. Agrega productos arriba para empezar.
        </p>
      ) : (
        <div className="space-y-2 mt-3">
          {list.map((item) => (
            <ItemTag key={item.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{item.name}</p>
                <p className="text-xs" style={{ color: `${INK}80` }}>
                  {item.addedBy ? `agregado por ${item.addedBy}` : ""}
                </p>
              </div>
              <input
                type="number"
                inputMode="decimal"
                value={item.qty ?? ""}
                onChange={(e) => updateItemField(item.id, "qty", e.target.value)}
                className="w-14 px-2 py-1.5 rounded-lg text-sm outline-none text-center"
                style={{ background: PAPER }}
              />
              <select
                value={item.unit}
                onChange={(e) => updateItemField(item.id, "unit", e.target.value)}
                className="px-1.5 py-1.5 rounded-lg text-sm outline-none"
                style={{ background: PAPER }}
              >
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              <button onClick={() => removeItem(item.id)} className="text-[#B23A2E]/70 p-1 shrink-0">
                <Trash2 size={16} />
              </button>
            </ItemTag>
          ))}
        </div>
      )}

      {list.length > 0 && (
        <button onClick={goToComprar} className="w-full mt-6 py-3 rounded-xl font-semibold shadow-sm" style={{ background: MUSTARD, color: INK }}>
          Ir a comprar ({list.length} pendiente{list.length === 1 ? "" : "s"})
        </button>
      )}
    </div>
  );
}

function SwipeCard({ item, vecesComprado, onChoose }) {
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef(0);

  function handlePointerDown(e) {
    setDragging(true);
    startXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function handlePointerMove(e) {
    if (!dragging) return;
    setDx(e.clientX - startXRef.current);
  }
  function handlePointerUp() {
    if (!dragging) return;
    setDragging(false);
    if (dx > SWIPE_THRESHOLD) onChoose("feria");
    else if (dx < -SWIPE_THRESHOLD) onChoose("super");
    setDx(0);
  }

  const rotate = dx / 18;
  const feriaOpacity = Math.max(0, Math.min(1, dx / 100));
  const superOpacity = Math.max(0, Math.min(1, -dx / 100));

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="relative bg-[#FBF8F2] rounded-2xl p-6 select-none"
      style={{
        transform: `translateX(${dx}px) rotate(${rotate}deg)`,
        transition: dragging ? "none" : "transform 0.25s ease",
        boxShadow: "0 8px 20px rgba(43,38,32,0.12)",
        cursor: dragging ? "grabbing" : "grab",
        touchAction: "pan-y",
      }}
    >
      <div className="tag-hole" />
      <div className="absolute top-4 right-4 px-2 py-1 rounded text-xs font-bold" style={{ background: BRICK, color: "#FBF8F2", opacity: feriaOpacity }}>
        FERIA
      </div>
      <div className="absolute top-4 left-4 px-2 py-1 rounded text-xs font-bold" style={{ background: NAVY, color: "#FBF8F2", opacity: superOpacity }}>
        SÚPER
      </div>
      <p className="font-display text-4xl text-center mt-4" style={{ color: INK }}>{item.name}</p>
      <p className="text-center text-sm mt-1" style={{ color: `${INK}80` }}>
        {item.unit} · {vecesComprado ? `comprado ${vecesComprado}x antes` : "producto nuevo"}
      </p>
    </div>
  );
}

function DividirLista({ item, productos, restantes, onChoose }) {
  const info = productos.find((p) => p.name.toLowerCase() === item.name.toLowerCase());
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide mb-3 text-center" style={{ color: `${NAVY}B3` }}>
        Dividiendo la lista · quedan {restantes}
      </p>
      <SwipeCard item={item} vecesComprado={info?.count || 0} onChoose={onChoose} />
      <p className="text-center text-xs mt-2" style={{ color: `${INK}66` }}>
        ¿Es de Feria o de Súper? Desliza la tarjeta o usa los botones
      </p>
      <div className="flex gap-3 mt-4">
        <button onClick={() => onChoose("super")} className="flex-1 py-3 rounded-xl font-semibold text-sm" style={{ background: `${NAVY}1A`, color: NAVY }}>
          ⬅ Súper
        </button>
        <button onClick={() => onChoose("feria")} className="flex-1 py-3 rounded-xl font-semibold text-sm" style={{ background: `${BRICK}1A`, color: BRICK }}>
          Feria ➡
        </button>
      </div>
    </div>
  );
}

function DestinoLista({ vista, items, productos, purchases, presupuesto, saveBudget, confirmarCompra, onReclasificar, guardarBorrador }) {
  const [selectedId, setSelectedId] = useState(null);
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState("kg");
  const [price, setPrice] = useState("");
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(presupuesto);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => setBudgetDraft(presupuesto), [presupuesto]);

  const current = items.find((i) => i.id === selectedId) || null;

  useEffect(() => {
    if (current) {
      setQty(current.qty ?? "");
      setUnit(current.unit || "kg");
      setPrice(current.precioBorrador ?? "");
    }
    setGuardado(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    if (selectedId && !items.some((i) => i.id === selectedId)) setSelectedId(null);
  }, [items, selectedId]);

  const color = vista === "feria" ? BRICK : NAVY;
  const label = vista === "feria" ? "Presupuesto Feria" : "Presupuesto Súper";
  const today = todayISO();
  const gastadoHoy = purchases.filter((p) => p.date === today && p.destino === vista).reduce((s, p) => s + p.price, 0);
  const restante = presupuesto - gastadoHoy;
  const pasado = restante < 0;

  async function confirmar() {
    if (!current || Number(price) <= 0) return;
    await confirmarCompra(current, vista, qty, unit, price);
    setSelectedId(null);
  }

  function guardarTemporal() {
    if (!current) return;
    guardarBorrador(current.id, { qty, unit, precioBorrador: price === "" ? null : Number(price) });
    setGuardado(true);
    setTimeout(() => setGuardado(false), 1200);
  }

  return (
    <div>
      <div className="bg-[#FBF8F2] rounded-xl p-4 mb-4">
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide" style={{ color }}>{label}</span>
          {editingBudget ? (
            <input
              type="number"
              autoFocus
              value={budgetDraft}
              onChange={(e) => setBudgetDraft(e.target.value)}
              onBlur={() => { saveBudget(vista, Number(budgetDraft) || 0); setEditingBudget(false); }}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
              className="w-24 text-right font-mono text-xs px-1.5 py-1 rounded outline-none"
              style={{ background: PAPER }}
            />
          ) : (
            <button onClick={() => setEditingBudget(true)} className="font-mono text-xs flex items-center gap-1" style={{ color: `${INK}80` }}>
              {CLP(gastadoHoy)} / {CLP(presupuesto)}
              <Pencil size={10} className="opacity-50" />
            </button>
          )}
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: `${color}22` }}>
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${presupuesto > 0 ? Math.min(100, (gastadoHoy / presupuesto) * 100) : 0}%`, background: pasado ? BRICK : color }}
          />
        </div>
        <p className="text-sm font-mono mt-1.5" style={{ color: pasado ? BRICK : color }}>
          {pasado ? `Te pasaste por ${CLP(-restante)}` : `Te quedan ${CLP(restante)}`}
        </p>
      </div>

      {items.length === 0 ? (
        <p className="text-sm py-8 text-center" style={{ color: `${INK}99` }}>No quedan productos pendientes acá.</p>
      ) : !current ? (
        <div className="space-y-2">
          {items.map((item) => {
            const info = productos.find((p) => p.name.toLowerCase() === item.name.toLowerCase());
            return (
              <div key={item.id} onClick={() => setSelectedId(item.id)} className="cursor-pointer">
                <ItemTag className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{item.name}</p>
                    <p className="text-xs" style={{ color: `${INK}80` }}>
                      {item.qty ? `${item.qty} ` : ""}{item.unit}{info?.count ? ` · comprado ${info.count}x antes` : ""}
                      {item.precioBorrador ? ` · tentativo ${CLP(item.precioBorrador)}` : ""}
                    </p>
                  </div>
                  <ChevronRight size={18} style={{ color }} />
                </ItemTag>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#FBF8F2] rounded-2xl p-5">
          <button onClick={() => setSelectedId(null)} className="text-sm mb-1 flex items-center gap-1" style={{ color }}>
            <ChevronRight size={16} style={{ transform: "rotate(180deg)" }} />
            Elegir otro producto
          </button>
          <button
            onClick={() => onReclasificar(current.id, vista === "feria" ? "super" : "feria")}
            className="text-xs mb-3 block"
            style={{ color: `${INK}66` }}
          >
            Mover a {vista === "feria" ? "Súper" : "Feria"}
          </button>
          <p className="font-medium mb-3">{current.name}</p>
          <div className="flex gap-2 mb-3">
            <input type="number" inputMode="decimal" placeholder="Cant." value={qty} onChange={(e) => setQty(e.target.value)}
              className="w-16 px-2 py-2 rounded-lg text-sm outline-none" style={{ background: PAPER }} />
            <select value={unit} onChange={(e) => setUnit(e.target.value)} className="px-2 py-2 rounded-lg text-sm outline-none" style={{ background: PAPER }}>
              {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
            <input type="number" inputMode="numeric" placeholder="Precio $" value={price} onChange={(e) => setPrice(e.target.value)}
              className="flex-1 px-2 py-2 rounded-lg text-sm outline-none font-mono" style={{ background: PAPER }} />
          </div>
          <button onClick={confirmar} disabled={Number(price) <= 0} className="w-full py-2.5 rounded-lg text-sm font-semibold disabled:opacity-40" style={{ background: color, color: "#FBF8F2" }}>
            Confirmar
          </button>
          <button onClick={guardarTemporal} className="w-full mt-2 py-2 rounded-lg text-sm font-medium" style={{ color: `${INK}80` }}>
            {guardado ? "Guardado ✓" : "Guardar temporal (sin cerrar la compra)"}
          </button>
        </div>
      )}
    </div>
  );
}

function UltimaCompraBanner({ last, onUndo }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!last) return null;
  return (
    <div className="flex items-center justify-between gap-2 bg-[#FBF8F2] rounded-xl px-4 py-2.5 mb-4">
      <p className="text-xs" style={{ color: `${INK}80` }}>
        Última compra: <span className="font-medium" style={{ color: INK }}>{last.name}</span> · {CLP(last.price)} ·{" "}
        {last.destino === "feria" ? "Feria" : "Súper"}
      </p>
      {confirmando ? (
        <div className="flex items-center gap-1 shrink-0">
          <button onClick={() => { onUndo(); setConfirmando(false); }} className="text-xs font-semibold px-2 py-1 rounded" style={{ background: BRICK, color: "#FBF8F2" }}>
            Sí, deshacer
          </button>
          <button onClick={() => setConfirmando(false)} className="text-xs px-2 py-1" style={{ color: `${INK}66` }}>
            No
          </button>
        </div>
      ) : (
        <button onClick={() => setConfirmando(true)} className="text-xs font-semibold px-2 py-1 rounded shrink-0" style={{ color: BRICK }}>
          Deshacer
        </button>
      )}
    </div>
  );
}

function ComprarTab({ list, productos, purchases, presupuestos, saveBudget, confirmarCompra, classifyItem, guardarBorrador, deshacerUltimaCompra, goToHistorial }) {
  const [vista, setVista] = useState("feria");
  const sinClasificar = list.filter((i) => !i.destino);
  const feriaItems = list.filter((i) => i.destino === "feria");
  const superItems = list.filter((i) => i.destino === "super");
  const ultimaCompra = purchases[0] || null;

  if (list.length === 0) {
    return (
      <div>
        <UltimaCompraBanner last={ultimaCompra} onUndo={deshacerUltimaCompra} />
        <div className="text-center py-10">
          <p className="font-display text-3xl mb-2" style={{ color: NAVY }}>¡Todo listo!</p>
          <p className="text-sm" style={{ color: `${INK}99` }}>No quedan productos pendientes en la lista.</p>
          <button onClick={goToHistorial} className="mt-5 px-5 py-2.5 rounded-xl text-sm font-semibold" style={{ background: NAVY, color: "#FBF8F2" }}>
            Ver historial
          </button>
        </div>
      </div>
    );
  }

  if (sinClasificar.length > 0) {
    return (
      <div>
        <UltimaCompraBanner last={ultimaCompra} onUndo={deshacerUltimaCompra} />
        <DividirLista
          item={sinClasificar[0]}
          productos={productos}
          restantes={sinClasificar.length}
          onChoose={(destino) => classifyItem(sinClasificar[0].id, destino)}
        />
      </div>
    );
  }

  return (
    <div>
      <UltimaCompraBanner last={ultimaCompra} onUndo={deshacerUltimaCompra} />
      <div className="flex gap-2 mb-4">
        <button
          onClick={() => setVista("feria")}
          className="flex-1 py-2 rounded-lg text-sm font-semibold"
          style={{ background: vista === "feria" ? BRICK : `${NAVY}14`, color: vista === "feria" ? "#FBF8F2" : NAVY }}
        >
          Feria ({feriaItems.length})
        </button>
        <button
          onClick={() => setVista("super")}
          className="flex-1 py-2 rounded-lg text-sm font-semibold"
          style={{ background: vista === "super" ? NAVY : `${NAVY}14`, color: vista === "super" ? "#FBF8F2" : NAVY }}
        >
          Súper ({superItems.length})
        </button>
      </div>
      <DestinoLista
        vista={vista}
        items={vista === "feria" ? feriaItems : superItems}
        productos={productos}
        purchases={purchases}
        presupuesto={vista === "feria" ? presupuestos.feria : presupuestos.super}
        saveBudget={saveBudget}
        confirmarCompra={confirmarCompra}
        onReclasificar={classifyItem}
        guardarBorrador={guardarBorrador}
      />
    </div>
  );
}

function HistorialTab({ purchases, onExport }) {
  const [expanded, setExpanded] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [filtro, setFiltro] = useState("todos");

  const filtered = useMemo(
    () => (filtro === "todos" ? purchases : purchases.filter((p) => p.destino === filtro)),
    [purchases, filtro]
  );

  const byDate = useMemo(() => {
    const map = {};
    filtered.forEach((p) => {
      if (!map[p.date]) map[p.date] = [];
      map[p.date].push(p);
    });
    return Object.entries(map)
      .map(([date, items]) => ({ date, items, total: items.reduce((s, i) => s + i.price, 0) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [filtered]);

  const weekly = useMemo(
    () => byDate.slice().sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ label: fmtDate(d.date).replace(/ de \d+$/, ""), total: d.total })),
    [byDate]
  );

  const itemNames = useMemo(() => {
    const set = new Set();
    filtered.forEach((p) => set.add(p.name));
    return Array.from(set).sort();
  }, [filtered]);

  const itemTrend = useMemo(() => {
    if (!selectedItem) return [];
    return filtered
      .filter((p) => p.name === selectedItem)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((p) => ({ label: fmtDate(p.date).replace(/ de \d+$/, ""), price: p.price }));
  }, [filtered, selectedItem]);

  const monthTotal = useMemo(() => {
    const thisMonth = new Date().toISOString().slice(0, 7);
    return filtered.filter((p) => p.date.startsWith(thisMonth)).reduce((s, p) => s + p.price, 0);
  }, [filtered]);

  const avgVisit = byDate.length ? byDate.reduce((s, d) => s + d.total, 0) / byDate.length : 0;

  if (purchases.length === 0) {
    return (
      <p className="text-sm py-10 text-center" style={{ color: `${INK}99` }}>
        Todavía no hay compras registradas. Cuando confirmes una compra aparecerá acá.
      </p>
    );
  }

  return (
    <div>
      <button onClick={onExport} className="w-full mb-4 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2" style={{ background: `${NAVY}1A`, color: NAVY }}>
        <Download size={16} />
        Descargar historial en Excel
      </button>

      <div className="flex gap-2 mb-5">
        {[
          { id: "todos", label: "Todos", color: INK },
          { id: "feria", label: "Feria", color: BRICK },
          { id: "super", label: "Súper", color: NAVY },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            className="flex-1 py-2 rounded-lg text-sm font-medium"
            style={{
              background: filtro === f.id ? f.color : `${NAVY}14`,
              color: filtro === f.id ? "#FBF8F2" : NAVY,
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="bg-[#FBF8F2] rounded-xl p-3">
          <p className="text-xs" style={{ color: `${INK}99` }}>Este mes</p>
          <p className="font-mono text-lg font-semibold" style={{ color: NAVY }}>{CLP(monthTotal)}</p>
        </div>
        <div className="bg-[#FBF8F2] rounded-xl p-3">
          <p className="text-xs" style={{ color: `${INK}99` }}>Promedio por visita</p>
          <p className="font-mono text-lg font-semibold" style={{ color: NAVY }}>{CLP(avgVisit)}</p>
        </div>
      </div>

      {weekly.length > 0 && (
        <div className="bg-[#FBF8F2] rounded-xl p-3 mb-5">
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: NAVY }}>Gasto por visita</p>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={weekly}>
              <XAxis dataKey="label" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} width={40} />
              <Tooltip formatter={(v) => CLP(v)} />
              <Bar dataKey="total" fill={NAVY} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {itemNames.length > 0 && (
        <div className="bg-[#FBF8F2] rounded-xl p-3 mb-5">
          <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: NAVY }}>Comparar precio de un producto</p>
          <select value={selectedItem || ""} onChange={(e) => setSelectedItem(e.target.value || null)} className="w-full px-2 py-2 rounded-lg text-sm outline-none mb-2" style={{ background: PAPER }}>
            <option value="">Elige un producto...</option>
            {itemNames.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          {selectedItem && (
            <ResponsiveContainer width="100%" height={140}>
              <LineChart data={itemTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke={NAVY} opacity={0.1} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} width={40} />
                <Tooltip formatter={(v) => CLP(v)} />
                <Line type="monotone" dataKey="price" stroke={MUSTARD} strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      )}

      <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: `${NAVY}B3` }}>Compras registradas</p>
      <div className="space-y-2">
        {byDate.map((d) => (
          <div key={d.date} className="bg-[#FBF8F2] rounded-xl overflow-hidden">
            <button onClick={() => setExpanded(expanded === d.date ? null : d.date)} className="w-full flex items-center justify-between px-4 py-3">
              <div className="text-left">
                <p className="font-medium">{fmtDate(d.date)}</p>
                <p className="text-xs" style={{ color: `${INK}80` }}>{d.items.length} producto{d.items.length === 1 ? "" : "s"}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold" style={{ color: NAVY }}>{CLP(d.total)}</span>
                {expanded === d.date ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
              </div>
            </button>
            {expanded === d.date && (
              <div className="px-4 pb-3 space-y-1.5 border-t pt-2" style={{ borderColor: `${NAVY}1A` }}>
                {d.items.map((i) => (
                  <div key={i.id} className="flex justify-between items-center text-sm">
                    <span>
                      {i.name} {i.qty ? `· ${i.qty} ${i.unit}` : ""}
                      <span
                        className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded font-semibold"
                        style={{
                          background: i.destino === "feria" ? `${BRICK}1A` : `${NAVY}1A`,
                          color: i.destino === "feria" ? BRICK : NAVY,
                        }}
                      >
                        {i.destino === "feria" ? "Feria" : "Súper"}
                      </span>
                      {i.addedBy && <span className="text-[10px]" style={{ color: `${INK}66` }}> · {i.addedBy}</span>}
                    </span>
                    <span className="font-mono">{CLP(i.price)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
