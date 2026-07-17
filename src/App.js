import { useState, useEffect } from "react";

const SHEET_ID = "1i284tOXzDmzrgHEeHBh-9xESg-m2xPr6cNqFYgHro7w";

const PURPLE = "#4B28E0";
const LIME = "#C4FF00";
const LIGHT_BG = "#F5F3FF";
const CARD_BG = "#FFFFFF";
const BORDER = "#EDE9FF";
const TEXT = "#1A0050";
const TEXT2 = "#9985CC";
const TEXT3 = "#CCC";

const CIUDADES_CONFIG = {
  medellin:     { nombre: "Medellín AMVA",    hoja: "Demanda Medellín" },
  bogota:       { nombre: "Bogotá GVA",        hoja: "Demanda Bogotá" },
  barranquilla: { nombre: "Barranquilla AMB",  hoja: "Demanda Barranquilla" },
  cali:         { nombre: "Cali",              hoja: "Demanda Cali" },
  pereira:      { nombre: "Pereira AMCO",      hoja: "Demanda Pereira" },
  manizales:    { nombre: "Manizales",         hoja: "Demanda Manizales" },
};

const TIPOS = [
  { id: "adc", nombre: "A · DC", desc: "rápida",      col: 2 },
  { id: "aac", nombre: "A · AC", desc: "semi-rápida", col: 3 },
  { id: "bdc", nombre: "B · DC", desc: "rápida",      col: 4 },
  { id: "bac", nombre: "B · AC", desc: "semi-rápida", col: 5 },
  { id: "cdc", nombre: "C · DC", desc: "rápida",      col: 6 },
  { id: "cac", nombre: "C · AC", desc: "semi-rápida", col: 7 },
];

const FB_CATALOGO = {
  adc: { kwh: 25, ses_dia: 10, carg: 2 },
  aac: { kwh: 20, ses_dia: 5,  carg: 2 },
  bdc: { kwh: 20, ses_dia: 14, carg: 2 },
  bac: { kwh: 20, ses_dia: 14, carg: 2 },
  cdc: { kwh: 20, ses_dia: 16, carg: 2 },
  cac: { kwh: 20, ses_dia: 16, carg: 2 },
};

const FB_SUPUESTOS = {
  ipc: 0.051, util_base: 0.30, util_techo: 0.70,
  tarifas: { medellin:1800, bogota:1800, barranquilla:1800, cali:1800, pereira:1800, manizales:1800 },
};

const FB_DEMAND = {
  medellin: { m_esp: 208000, stocks: {
    pes: [17000,27714,43771,65903,92618,119010,138793,149523,153874,155344,155802],
    esp: [17000,31241,55311,92006,138299,180079,201863,207229,207921,207992,207999],
    opt: [17000,34842,68370,124087,195643,249009,260604,260604,260604,260604,260604],
  }},
  bogota: { m_esp: 502000, stocks: {
    pes: [40220,69295,114835,178945,254258,320422,358659,372273,375621,376323,376465],
    esp: [40220,77818,144124,247336,373140,469090,499885,501994,502000,502000,502000],
    opt: [40220,82566,162310,295414,467918,599071,628972,628972,628972,628972,628972],
  }},
  barranquilla: { m_esp: 36421, stocks: {
    pes: [2035,3832,6968,11906,18291,24035,26778,27279,27314,27316,27316],
    esp: [2035,4262,8605,16177,26528,34819,36581,36581,36581,36581,36581],
    opt: [2035,4597,10002,20177,34803,45468,45544,45544,45544,45544,45544],
  }},
  cali: { m_esp: 120000, stocks: {
    pes: [6950,10592,15746,22776,31871,42790,54636,65931,75189,81678,85636],
    esp: [6950,12640,22117,36940,57728,81942,102885,114693,118772,119749,119950],
    opt: [6950,14823,29927,56399,94876,132807,149333,150053,150053,150053,150053],
  }},
  pereira: { m_esp: 27738.6, stocks: {
    pes: [2072,3057,4427,6253,8539,11166,13864,16274,18121,19338,20048],
    esp: [2072,3631,6180,10045,15188,20698,24908,26944,27562,27703,27731],
    opt: [2072,4215,8251,15073,24298,32163,34681,34681,34681,34681,34681],
  }},
  manizales: { m_esp: 32900, stocks: {
    pes: [1715,2598,3842,5541,7760,10482,13549,16645,19383,21481,22883],
    esp: [1715,3091,5367,8936,14044,20317,26351,30416,32194,32729,32861],
    opt: [1715,3621,7243,13619,23230,33832,40108,41145,41145,41145,41145],
  }},
};

function parseCSV(text) {
  return text.split("\n").map(line => {
    const result = []; let cur = ""; let inQ = false;
    for (const ch of line) {
      if (ch === '"') inQ = !inQ;
      else if (ch === "," && !inQ) { result.push(cur.trim()); cur = ""; }
      else cur += ch;
    }
    result.push(cur.trim());
    return result;
  });
}

function toNum(v) {
  if (!v || v === "" || v === "-") return null;
  const isPct = v.includes("%");
  const n = parseFloat(v.replace(/%/g, "").replace(/,/g, ""));
  if (isNaN(n)) return null;
  return isPct ? n / 100 : n;
}

function findRow(rows, label) {
  return rows.find(r => r[1] && r[1].includes(label));
}

async function fetchHoja(nombreHoja) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(nombreHoja)}`;
  const r = await fetch(url);
  return parseCSV(await r.text());
}

async function fetchCatalogo() {
  try {
    const rows = await fetchHoja("Catálogo Estaciones");
    const kwhRow  = findRow(rows, "kWh promedio por sesión");
    const sesRow  = findRow(rows, "Sesiones máx/día");
    const cargRow = findRow(rows, "Manguera por cargador");
    if (!kwhRow || !sesRow) return FB_CATALOGO;
    const cat = {};
    for (const t of TIPOS) {
      cat[t.id] = {
        kwh:     toNum(kwhRow[t.col])  ?? FB_CATALOGO[t.id].kwh,
        ses_dia: toNum(sesRow[t.col])  ?? FB_CATALOGO[t.id].ses_dia,
        carg:    toNum(cargRow?.[t.col]) ?? 2,
      };
    }
    return cat;
  } catch { return FB_CATALOGO; }
}

async function fetchSupuestos() {
  try {
    const rows = await fetchHoja("Supuestos Generales");
    const ipc        = toNum(findRow(rows, "IPC anual")?.[2]);
    const util_base  = toNum(findRow(rows, "Utilización base")?.[2]);
    const util_techo = toNum(findRow(rows, "Utilización techo")?.[2]);
    const ciudadKeys = {
      "Medellín":"medellin","Bogotá":"bogota","Barranquilla":"barranquilla",
      "Cali":"cali","Pereira":"pereira","Manizales":"manizales"
    };
    const tarifas = {};
    for (const [nombre, key] of Object.entries(ciudadKeys)) {
      const row = rows.find(r => r[1] && r[1].trim().startsWith(nombre));
      if (row) tarifas[key] = toNum(row[3]) || 1800;
    }
    return {
      ipc:        ipc        ?? FB_SUPUESTOS.ipc,
      util_base:  util_base  ?? FB_SUPUESTOS.util_base,
      util_techo: util_techo ?? FB_SUPUESTOS.util_techo,
      tarifas: Object.keys(tarifas).length > 0 ? tarifas : FB_SUPUESTOS.tarifas,
    };
  } catch { return FB_SUPUESTOS; }
}

async function fetchDemand(cityKey) {
  const fb = FB_DEMAND[cityKey];
  try {
    const rows = await fetchHoja(CIUDADES_CONFIG[cityKey].hoja);
    const mPotRow = findRow(rows, "mercado potencial");
    const m_esp   = mPotRow ? toNum(mPotRow[3]) : null;
    function extractStocks(label) {
      const row = findRow(rows, label);
      if (!row) return null;
      const arr = [];
      for (let i = 4; i <= 14; i++) arr.push(toNum(row[i]) || 0);
      return arr;
    }
    const sp = extractStocks("Stock PESIMISTA");
    const se = extractStocks("Stock ESPERADO");
    const so = extractStocks("Stock OPTIMISTA");
    return {
      m_esp: (m_esp > 0) ? m_esp : fb.m_esp,
      stocks: {
        pes: (sp?.[1] > 0) ? sp : fb.stocks.pes,
        esp: (se?.[1] > 0) ? se : fb.stocks.esp,
        opt: (so?.[1] > 0) ? so : fb.stocks.opt,
      },
      fromSheet: (se?.[1] > 0),
    };
  } catch {
    return { ...fb, fromSheet: false };
  }
}

const YEARS = 10;

// Réplica EXACTA de las fórmulas del Mix de Estaciones (Sheet, cols K-L-M):
// cap_max = Σ(n×mang×ses×30×0.85) / Σ(n×mang)   ← ponderada por mangueras
// kwh     = Σ(n×kwh) / Σ(n)                      ← promedio por estaciones
function mixPonderado(mix, catalogo) {
  let sumMang = 0, sumCapPond = 0, sumKwh = 0, totalEst = 0;
  for (const t of TIPOS) {
    const n = mix[t.id] || 0;
    if (n === 0) continue;
    const c = catalogo[t.id];
    const mang = c.carg || 2;
    sumMang    += n * mang;
    sumCapPond += n * mang * c.ses_dia * 30 * 0.85;
    sumKwh     += n * c.kwh;
    totalEst   += n;
  }
  if (totalEst === 0) return { cap_max: 0, kwh: 0, totalEst: 0, totalCarg: 0 };
  return {
    cap_max: sumCapPond / sumMang,
    kwh: sumKwh / totalEst,
    totalEst,
    totalCarg: sumMang,
  };
}

function calcProjection(demanda, supuestos, tarifa, mixInfo, escenario, esquema, valorAcuerdo) {
  const { stocks, m_esp } = demanda;
  const { ipc, util_base, util_techo } = supuestos;
  const { cap_max, kwh, totalEst, totalCarg } = mixInfo;
  return Array.from({ length: YEARS }, (_, i) => {
    const n = i + 1;
    const stock = stocks[escenario][n];
    const recargas = cap_max * (util_base + (util_techo - util_base) * stock / m_esp);
    const tarifa_n = tarifa * Math.pow(1 + ipc, n - 1);
    if (esquema === "pct") return recargas * totalCarg * kwh * tarifa_n * (valorAcuerdo / 100);
    return valorAcuerdo * totalEst * Math.pow(1 + ipc, n - 1);
  });
}

function fmtCOP(n) {
  return "$" + Math.round(n).toLocaleString("es-CO");
}

// ─────────────────────────────────────────────────────────────
// CURVA BASS INTERACTIVA — 3 escenarios, scrubber con unidades
// Lee los mismos stocks del Sheet que usa el cálculo de ingresos
// ─────────────────────────────────────────────────────────────
function CurvaBass({ demanda, escenario, ciudadNombre }) {
  const [hover, setHover] = useState(null);

  const CW = 640, CH = 250;
  const padL = 14, padR = 14, padT = 40, padB = 30;
  const plotW = CW - padL - padR, plotH = CH - padT - padB;

  const { stocks, m_esp } = demanda;
  const N = 11; // 2026 (hoy) + 10 años
  const yearBase = 2026;

  const allVals = [...stocks.pes, ...stocks.esp, ...stocks.opt, m_esp];
  const yMax = Math.max(...allVals) * 1.06;

  const X = i => padL + (i / (N - 1)) * plotW;
  const Y = v => padT + plotH - (v / yMax) * plotH;

  function smoothPath(arr) {
    let d = `M ${X(0)} ${Y(arr[0])}`;
    for (let i = 0; i < N - 1; i++) {
      const x0 = X(i), y0 = Y(arr[i]);
      const x1 = X(i + 1), y1 = Y(arr[i + 1]);
      const cx = (x0 + x1) / 2;
      d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
    }
    return d;
  }

  function fmtEV(n) {
    if (n >= 1000000) return (n / 1000000).toLocaleString("es-CO", { maximumFractionDigits: 2 }) + " M";
    if (n >= 1000) return Math.round(n / 1000).toLocaleString("es-CO") + " mil";
    return Math.round(n).toLocaleString("es-CO");
  }

  function handleMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const xSvg = ((clientX - rect.left) / rect.width) * CW;
    const i = Math.round(((xSvg - padL) / plotW) * (N - 1));
    setHover(Math.max(0, Math.min(N - 1, i)));
  }

  const ESC_STYLE = {
    pes: { color: "#B0A8CC", nombre: "Pesimista" },
    esp: { color: PURPLE,    nombre: "Esperado" },
    opt: { color: "#6B9500", nombre: "Optimista" },
  };
  const orden = ["pes", "esp", "opt"];
  const hoverX = hover !== null ? X(hover) : null;
  const tooltipW = 148;
  const tooltipX = hover !== null ? Math.min(Math.max(hoverX - tooltipW / 2, padL), CW - padR - tooltipW) : 0;

  return (
    <svg width="100%" viewBox={`0 0 ${CW} ${CH}`} style={{ display: "block", cursor: "crosshair", touchAction: "none" }}
      onMouseMove={handleMove} onMouseLeave={() => setHover(null)}
      onTouchStart={handleMove} onTouchMove={handleMove} onTouchEnd={() => setHover(null)}>

      {[0.25, 0.5, 0.75].map(f => (
        <line key={f} x1={padL} x2={CW - padR} y1={padT + plotH - f * plotH} y2={padT + plotH - f * plotH} stroke="#F0ECFA" strokeWidth="1" />
      ))}
      <line x1={padL} x2={CW - padR} y1={padT + plotH} y2={padT + plotH} stroke="#DDD6EE" strokeWidth="1" />

      <line x1={padL} x2={CW - padR} y1={Y(m_esp)} y2={Y(m_esp)} stroke="#C4B8F0" strokeWidth="1.5" strokeDasharray="6 4" />
      <text x={CW - padR} y={Y(m_esp) - 7} fontSize="10" fill="#9985CC" textAnchor="end" fontWeight="600" fontFamily="inherit">
        Mercado potencial: {fmtEV(m_esp)} EVs
      </text>

      {orden.filter(k => k !== escenario).map(k => (
        <path key={k} d={smoothPath(stocks[k])} fill="none" stroke={ESC_STYLE[k].color} strokeWidth="2" strokeDasharray="5 4" opacity="0.55" />
      ))}
      <path d={smoothPath(stocks[escenario])} fill="none" stroke={ESC_STYLE[escenario].color} strokeWidth="3.2" strokeLinecap="round" />

      <circle cx={X(0)} cy={Y(stocks[escenario][0])} r="6" fill={LIME} stroke={PURPLE} strokeWidth="2.5" />
      <text x={X(0) + 10} y={Y(stocks[escenario][0]) - 10} fontSize="10.5" fill={TEXT} fontWeight="700" fontFamily="inherit">
        HOY · {fmtEV(stocks[escenario][0])}
      </text>

      {[0, 2, 4, 6, 8, 10].map(i => (
        <text key={i} x={X(i)} y={padT + plotH + 19} fontSize="10" fill="#9C93BE" textAnchor="middle" fontFamily="inherit">
          {yearBase + i}
        </text>
      ))}

      {hover !== null && (
        <g>
          <line x1={hoverX} x2={hoverX} y1={padT - 4} y2={padT + plotH} stroke={PURPLE} strokeWidth="1" strokeDasharray="3 3" opacity="0.4" />
          {orden.map(k => (
            <circle key={k} cx={hoverX} cy={Y(stocks[k][hover])} r={k === escenario ? 5.5 : 3.5}
              fill={k === escenario ? LIME : "#FFFFFF"} stroke={ESC_STYLE[k].color} strokeWidth="2" />
          ))}
          <rect x={tooltipX} y={2} width={tooltipW} height={62} rx="8" fill="#1A0050" opacity="0.96" />
          <text x={tooltipX + 12} y={18} fontSize="11" fill={LIME} fontWeight="700" fontFamily="inherit">
            {yearBase + hover}
          </text>
          {orden.map((k, j) => (
            <text key={k} x={tooltipX + 12} y={32 + j * 13} fontSize="10" fontFamily="inherit"
              fill={k === escenario ? "#FFFFFF" : "rgba(255,255,255,0.55)"}
              fontWeight={k === escenario ? "700" : "400"}>
              {ESC_STYLE[k].nombre}: {fmtEV(stocks[k][hover])} EVs
            </text>
          ))}
        </g>
      )}
    </svg>
  );
}

export default function App() {
  const [ciudad,       setCiudad]       = useState("medellin");
  const [mix,          setMix]          = useState({ adc: 1, aac: 1 });
  const [esquema,      setEsquema]      = useState("pct");
  const [escenario,    setEscenario]    = useState("esp");
  const [valorAcuerdo, setValorAcuerdo] = useState(8);
  const [demanda,      setDemanda]      = useState({ ...FB_DEMAND["medellin"], fromSheet: false });
  const [supuestos,    setSupuestos]    = useState(FB_SUPUESTOS);
  const [catalogo,     setCatalogo]     = useState(FB_CATALOGO);
  const [cargando,     setCargando]     = useState(false);

  useEffect(() => {
    fetchSupuestos().then(setSupuestos);
    fetchCatalogo().then(setCatalogo);
  }, []);

  useEffect(() => {
    setCargando(true);
    fetchDemand(ciudad).then(setDemanda).finally(() => setCargando(false));
  }, [ciudad]);

  const mixInfo = mixPonderado(mix, catalogo);
  const tarifa  = supuestos.tarifas[ciudad] || 1800;
  const vals    = mixInfo.totalEst > 0
    ? calcProjection(demanda, supuestos, tarifa, mixInfo, escenario, esquema, valorAcuerdo)
    : Array(YEARS).fill(0);
  const maxVal  = Math.max(...vals, 1);

  function setMixTipo(id, delta) {
    setMix(m => {
      const next = { ...m, [id]: Math.max(0, (m[id] || 0) + delta) };
      if (next[id] === 0) delete next[id];
      return next;
    });
  }

  function fmtAbrev(n) {
    if (n >= 1000000) return "$" + (n / 1000000).toLocaleString("es-CO", { maximumFractionDigits: 1 }) + " M";
    if (n >= 1000) return "$" + Math.round(n / 1000).toLocaleString("es-CO") + " mil";
    return fmtCOP(n);
  }

  const acumulado10 = vals.reduce((a, v) => a + v * 12, 0);

  const card = {
    background: CARD_BG,
    borderRadius: 14,
    border: `1px solid ${BORDER}`,
    padding: "20px 22px",
    marginBottom: 14,
    boxShadow: "0 1px 3px rgba(26,0,80,0.04)",
  };

  const lbl = {
    fontSize: 11,
    fontWeight: 700,
    color: TEXT2,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    marginBottom: 12,
  };

  // ── Gráfica SVG profesional ──
  const CW = 640, CH = 240;
  const padL = 16, padR = 16, padT = 34, padB = 28;
  const plotW = CW - padL - padR, plotH = CH - padT - padB;
  const bw = plotW / YEARS * 0.62;
  const gap = plotW / YEARS;

  return (
    <div style={{ fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif", background: LIGHT_BG, minHeight: "100vh", color: TEXT }}>

      {/* HEADER */}
      <div style={{ background: CARD_BG, borderBottom: `1px solid ${BORDER}`, padding: "14px 28px", display: "flex", alignItems: "center", gap: 14, position: "relative", overflow: "hidden" }}>
        <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
          <defs>
            <pattern id="pinesHeader" width="110" height="75" patternUnits="userSpaceOnUse">
              <g opacity="0.08">
                <path d="M25 15 C 18 15, 13 20, 13 27 C 13 35, 25 47, 25 47 C 25 47, 37 35, 37 27 C 37 20, 32 15, 25 15 Z" fill={PURPLE} />
                <path d="M26 21 L21 29 L24.5 29 L23 36 L29 27 L25.5 27 L27.5 21 Z" fill="#fff" />
              </g>
              <g opacity="0.065" transform="translate(65, 35)">
                <path d="M15 5 C 8 5, 3 10, 3 17 C 3 25, 15 37, 15 37 C 15 37, 27 25, 27 17 C 27 10, 22 5, 15 5 Z" fill={PURPLE} />
                <path d="M16 11 L11 19 L14.5 19 L13 26 L19 17 L15.5 17 L17.5 11 Z" fill="#fff" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#pinesHeader)" />
        </svg>
        <img src="/logo.png" alt="Quoia Go" style={{ height: 38, position: "relative", zIndex: 2 }} />
        <div style={{ borderLeft: `1px solid ${BORDER}`, paddingLeft: 14, fontSize: 13, color: TEXT2, fontWeight: 500, position: "relative", zIndex: 2 }}>
          Calculadora de ingresos para propietarios
        </div>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, position: "relative", zIndex: 2 }}>
          {cargando && <span style={{ fontSize: 11, color: TEXT2 }}>Actualizando…</span>}
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600, color: "#3D7A00" }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#5BC236", display: "inline-block" }} />
            Datos en vivo
          </div>
        </div>
      </div>

      {/* LAYOUT */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "26px 20px 8px" }}>
        <style>{`
          @media (min-width: 820px) {
            .layout-grid { grid-template-columns: 385px 1fr !important; gap: 22px !important; align-items: start; }
          }
          input[type=number]::-webkit-inner-spin-button { opacity: 1; }
        `}</style>
        <div className="layout-grid" style={{ display: "grid", gridTemplateColumns: "1fr", gap: 0 }}>

          {/* COLUMNA IZQUIERDA — CONFIGURACIÓN */}
          <div>

            <div style={card}>
              <div style={lbl}>Ciudad</div>
              <select value={ciudad} onChange={e => setCiudad(e.target.value)}
                style={{ width: "100%", background: CARD_BG, border: `1.5px solid ${BORDER}`, borderRadius: 10, color: TEXT, fontSize: 15, fontWeight: 600, padding: "12px 14px", fontFamily: "inherit", cursor: "pointer" }}>
                {Object.entries(CIUDADES_CONFIG).map(([k, v]) => (
                  <option key={k} value={k}>{v.nombre}</option>
                ))}
              </select>
            </div>

            <div style={card}>
              <div style={lbl}>Estaciones a instalar</div>
              {TIPOS.map(t => {
                const n   = mix[t.id] || 0;
                const cat = catalogo[t.id];
                const activo = n > 0;
                return (
                  <div key={t.id} style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    borderBottom: `1px solid ${BORDER}`,
                    padding: "11px 2px",
                  }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: activo ? TEXT : "#B0A8CC" }}>
                        {t.nombre}
                        <span style={{ fontWeight: 400, fontSize: 12, color: TEXT2, marginLeft: 6 }}>{t.desc}</span>
                      </div>
                      <div style={{ fontSize: 11, color: activo ? TEXT2 : "#CFC8E8", marginTop: 2 }}>
                        {cat.kwh} kWh por sesión · {cat.ses_dia} sesiones/día · {cat.carg} cargadores
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <button onClick={() => setMixTipo(t.id, -1)}
                        style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${BORDER}`, background: CARD_BG, cursor: "pointer", fontSize: 17, fontWeight: 600, color: n > 0 ? PURPLE : "#D5CEEE", lineHeight: 1 }}>−</button>
                      <span style={{ fontSize: 16, fontWeight: 700, minWidth: 24, textAlign: "center", color: activo ? TEXT : "#D5CEEE", fontVariantNumeric: "tabular-nums" }}>{n}</span>
                      <button onClick={() => setMixTipo(t.id, +1)}
                        style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${BORDER}`, background: CARD_BG, cursor: "pointer", fontSize: 17, fontWeight: 600, color: PURPLE, lineHeight: 1 }}>+</button>
                    </div>
                  </div>
                );
              })}
              <div style={{ fontSize: 12, color: TEXT2, marginTop: 12, fontWeight: 600 }}>
                {mixInfo.totalEst > 0
                  ? `${mixInfo.totalEst} estación${mixInfo.totalEst > 1 ? "es" : ""} · ${mixInfo.totalCarg} cargadores — instalación sin costo para usted`
                  : "Agregue al menos una estación"}
              </div>
            </div>

            <div style={card}>
              <div style={lbl}>Acuerdo comercial</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
                {[["pct", "% sobre ingresos"], ["fijo", "Monto fijo mensual"]].map(([id, label]) => (
                  <button key={id}
                    onClick={() => { setEsquema(id); setValorAcuerdo(id === "pct" ? 8 : 800000); }}
                    style={{
                      background: esquema === id ? PURPLE : CARD_BG,
                      border: `1.5px solid ${esquema === id ? PURPLE : BORDER}`,
                      borderRadius: 10, padding: "13px 8px", cursor: "pointer", textAlign: "center",
                      fontSize: 13, fontWeight: 600, color: esquema === id ? "#FFFFFF" : TEXT2,
                      fontFamily: "inherit", transition: "all 0.12s",
                    }}>
                    {label}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, border: `1.5px solid ${BORDER}`, borderRadius: 10, padding: "12px 16px", overflow: "hidden" }}>
                <span style={{ fontSize: 13, color: TEXT2, flexShrink: 0, whiteSpace: "nowrap", fontWeight: 500 }}>
                  {esquema === "pct" ? "Porcentaje" : "Por estación/mes"}
                </span>
                <input type="number"
                  min={esquema === "pct" ? 1 : 100000}
                  step={esquema === "pct" ? 0.5 : 50000}
                  value={valorAcuerdo}
                  onChange={e => setValorAcuerdo(Number(e.target.value))}
                  style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontSize: 19, fontWeight: 700, color: TEXT, textAlign: "right", fontFamily: "inherit", minWidth: 0, width: "100%", fontVariantNumeric: "tabular-nums" }} />
                <span style={{ fontSize: 13, color: TEXT2, flexShrink: 0, fontWeight: 500 }}>{esquema === "pct" ? "%" : "COP"}</span>
              </div>
            </div>

            {esquema === "pct" && (
              <div style={card}>
                <div style={lbl}>Escenario de adopción EV</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                  {[["pes", "Pesimista"], ["esp", "Esperado"], ["opt", "Optimista"]].map(([id, label]) => (
                    <button key={id} onClick={() => setEscenario(id)}
                      style={{
                        background: escenario === id ? PURPLE : CARD_BG,
                        border: `1.5px solid ${escenario === id ? PURPLE : BORDER}`,
                        borderRadius: 10, padding: "12px 4px", cursor: "pointer", textAlign: "center",
                        fontSize: 13, fontWeight: 600, color: escenario === id ? "#FFFFFF" : TEXT2,
                        fontFamily: "inherit", transition: "all 0.12s",
                      }}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* COLUMNA DERECHA — RESULTADOS */}
          <div>

            <div style={{ background: PURPLE, borderRadius: 16, padding: "30px 30px 26px", marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.55)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
                Su ingreso mensual estimado — año 1
              </div>
              <div style={{ fontSize: "clamp(38px,5.5vw,54px)", fontWeight: 800, color: LIME, letterSpacing: "-1.5px", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
                {fmtCOP(vals[0])}
              </div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.55)", marginTop: 10 }}>
                {CIUDADES_CONFIG[ciudad].nombre} · Tarifa {fmtCOP(tarifa)} por kWh · sin inversión de su parte
              </div>
              <div style={{ borderTop: "1px solid rgba(255,255,255,0.14)", marginTop: 20, paddingTop: 16, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", marginBottom: 3 }}>Acumulado en 10 años</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: "#FFFFFF", fontVariantNumeric: "tabular-nums" }}>{fmtCOP(acumulado10)}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", marginBottom: 3 }}>Ingreso mensual año 10</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: "#FFFFFF", fontVariantNumeric: "tabular-nums" }}>{fmtCOP(vals[9])}</div>
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10, marginBottom: 14 }}>
              {[[0, "Año 1"], [4, "Año 5"], [9, "Año 10"]].map(([i, lbl2]) => (
                <div key={lbl2} style={{ background: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 12, padding: "16px 12px", boxShadow: "0 1px 3px rgba(26,0,80,0.04)" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: TEXT2, marginBottom: 6, letterSpacing: "0.06em", textTransform: "uppercase" }}>{lbl2}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: TEXT, fontVariantNumeric: "tabular-nums" }}>{fmtCOP(vals[i])}</div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: i === 0 ? TEXT2 : "#00954B", marginTop: 4 }}>
                    {i === 0 ? "mensual" : vals[0] > 0 ? `+${Math.round((vals[i] / vals[0] - 1) * 100)}% vs año 1` : "—"}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ ...card, paddingBottom: 14 }}>
              <div style={{ ...lbl, marginBottom: 6 }}>Proyección de ingreso mensual — 10 años</div>
              <svg width="100%" viewBox={`0 0 ${CW} ${CH}`} style={{ display: "block" }}>
                {[0.25, 0.5, 0.75, 1].map(f => (
                  <line key={f}
                    x1={padL} x2={CW - padR}
                    y1={padT + plotH - f * plotH} y2={padT + plotH - f * plotH}
                    stroke="#F0ECFA" strokeWidth="1" />
                ))}
                <line x1={padL} x2={CW - padR} y1={padT + plotH} y2={padT + plotH} stroke="#DDD6EE" strokeWidth="1" />
                {vals.map((v, i) => {
                  const x = padL + i * gap + (gap - bw) / 2;
                  const h = Math.max((v / maxVal) * plotH, 3);
                  const y = padT + plotH - h;
                  return (
                    <g key={i}>
                      <rect x={x} y={y} width={bw} height={h} rx="3" fill={PURPLE} opacity={0.55 + 0.45 * (i / (YEARS - 1))} />
                      <text x={x + bw / 2} y={y - 7} fontSize="10.5" fill={TEXT} textAnchor="middle" fontWeight="600" fontFamily="inherit">
                        {fmtAbrev(v)}
                      </text>
                      <text x={x + bw / 2} y={padT + plotH + 17} fontSize="10" fill="#9C93BE" textAnchor="middle" fontFamily="inherit">
                        {2027 + i}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div style={{ ...card, paddingBottom: 12 }}>
              <div style={{ ...lbl, marginBottom: 2 }}>Crecimiento de vehículos eléctricos — {CIUDADES_CONFIG[ciudad].nombre}</div>
              <div style={{ fontSize: 12, color: "#B0A8CC", marginBottom: 10 }}>
                Modelo de difusión de Bass · deslice sobre la curva para ver las unidades por año
              </div>
              <CurvaBass demanda={demanda} escenario={escenario} ciudadNombre={CIUDADES_CONFIG[ciudad].nombre} />
            </div>

            <div style={{ background: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 12, padding: "12px 18px", fontSize: 12, color: TEXT2, lineHeight: 1.7, boxShadow: "0 1px 3px rgba(26,0,80,0.04)" }}>
              <strong style={{ color: TEXT, fontWeight: 600 }}>Metodología:</strong> proyección de demanda basada en el modelo de difusión de Bass, calibrado con datos oficiales de matrículas (RUNT, FENALCO-ANDI) por ciudad. Parámetros sincronizados en tiempo real con el modelo financiero de Quoia Go. Tarifas indexadas al IPC ({(supuestos.ipc * 100).toFixed(1).replace(".", ",")}% anual).
            </div>

          </div>
        </div>
      </div>

      {/* ALIADO INPEL */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "8px 20px 16px" }}>
        <div style={{ background: CARD_BG, border: `1px solid ${BORDER}`, borderRadius: 14, padding: "28px 26px", textAlign: "center", boxShadow: "0 1px 3px rgba(26,0,80,0.04)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, flexWrap: "wrap" }}>
            <span style={{ fontSize: 17, fontWeight: 600, color: TEXT }}>
              Infraestructura eléctrica respaldada por
            </span>
            <img src="/inpel.png" alt="Inpel" style={{ height: 42 }} />
          </div>
          <div style={{ fontSize: 13, color: TEXT2, marginTop: 10 }}>
            Más de 30 años en infraestructura eléctrica en Colombia
          </div>
        </div>
      </div>

      {/* BANNER INFERIOR */}
      <div style={{ background: CARD_BG, borderTop: `1px solid ${BORDER}`, padding: "30px 20px", textAlign: "center", marginTop: 10 }}>
        <p style={{ fontSize: 21, fontWeight: 700, color: TEXT, margin: 0, letterSpacing: "-0.3px" }}>
          Expande la movilidad eléctrica junto a{" "}
          <img src="/logo.png" alt="Quoia Go" style={{ height: 30, verticalAlign: "middle", marginLeft: 2 }} />
        </p>
      </div>

    </div>
  );
}