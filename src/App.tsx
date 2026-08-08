import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Layers3,
  Lightbulb,
  Menu,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Scissors,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { optimizeRoll } from "./lib/rollOptimizer";
import { optimizeSheet } from "./lib/sheetOptimizer";
import { grainLabel } from "./lib/grain";
import {
  getHistory,
  getMachines,
  getMaterials,
  saveHistory,
  saveMachines,
  saveMaterials,
} from "./lib/storage";
import type {
  CalculationHistory,
  GrainDirection,
  MachinePreset,
  MaterialPreset,
  RollInput,
  SheetInput,
  SheetOrientation,
  Unit,
} from "./types";

const money = (value?: number) =>
  value == null
    ? "—"
    : new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
      }).format(value);
const num = (value: number, digits = 2) =>
  new Intl.NumberFormat("es-CO", { maximumFractionDigits: digits }).format(
    value,
  );
const dimensionLabel = (valueMm: number, unit: Unit) =>
  `${num(unit === "cm" ? valueMm / 10 : valueMm, unit === "cm" ? 2 : 1)} ${unit}`;
const id = () => Math.random().toString(36).slice(2, 9);

const defaultSheet: SheetInput = {
  materialName: "Propalcote 300 g",
  sheetWidth: 700,
  sheetHeight: 1000,
  grammage: 300,
  pricePerSheet: 1850,
  finishedWidth: 210,
  finishedHeight: 297,
  quantity: 500,
  bleed: { top: 3, bottom: 3, left: 3, right: 3 },
  gaps: { x: 3, y: 3 },
  margins: { left: 0, right: 0, top: 0, bottom: 0, gripper: 0 },
  orientation: "auto",
  grainDirection: "parallelLong",
  productGrain: "indifferent",
  respectGrain: false,
  wastePercent: 5,
  wasteSheets: 0,
};
const defaultRoll: RollInput = {
  materialName: "Vinilo adhesivo blanco",
  rollWidth: 1370,
  availableLength: 50000,
  costPerLinearMeter: 18500,
  printableWidth: 1350,
  marginLeft: 10,
  marginRight: 10,
  leader: 500,
  trailer: 500,
  itemWidth: 500,
  itemHeight: 700,
  quantity: 24,
  bleed: { top: 3, bottom: 3, left: 3, right: 3 },
  gaps: { x: 5, y: 5 },
  allowRotation: true,
  wastePercent: 5,
};
const defaultMachine: MachinePreset = {
  id: "digital-default",
  name: "Digital producción",
  type: "Digital",
  maxWidth: 720,
  maxHeight: 1020,
  printableWidth: 700,
  printableHeight: 1000,
  gripper: 12,
  sideMargin: 5,
};

function Field({
  label,
  value,
  onChange,
  suffix = "mm",
  step = 1,
  min = 0,
  unit,
  dimension = false,
}: {
  label: string;
  value: number | string;
  onChange: (value: number | string) => void;
  suffix?: string;
  step?: number;
  min?: number;
  unit?: Unit;
  dimension?: boolean;
}) {
  const displayValue =
    dimension && typeof value === "number" && unit
      ? unit === "cm"
        ? value / 10
        : value
      : value;
  const displayStep = dimension && unit === "cm" ? 0.1 : step;
  const [draftValue, setDraftValue] = useState(() =>
    displayValue === "" ? "" : String(displayValue),
  );
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraftValue(displayValue === "" ? "" : String(displayValue));
  }, [displayValue, editing]);
  return (
    <label className="field">
      <span>{label}</span>
      <div className="input-wrap">
        <input
          type="number"
          min={min}
          step={displayStep}
          value={draftValue}
          onFocus={() => setEditing(true)}
          onChange={(event) => {
            const raw = event.target.value;
            setDraftValue(raw);
            if (raw !== "") {
              const next = Number(raw);
              onChange(dimension && unit === "cm" ? next * 10 : next);
            }
          }}
          onBlur={() => {
            setEditing(false);
            if (draftValue === "") {
              if (dimension) {
                setDraftValue("0");
                onChange(0);
              } else {
                onChange("");
              }
            }
          }}
        />
        <small>{dimension && unit ? unit : suffix}</small>
      </div>
    </label>
  );
}

function Section({
  title,
  icon,
  children,
  right,
  collapsible = false,
  defaultOpen = true,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  right?: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="form-section">
      <div className="section-title">
        {collapsible ? (
          <button
            className="section-toggle"
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((current) => !current)}
          >
            {icon}
            <span>{title}</span>
            <ChevronDown size={15} className={open ? "rotated" : ""} />
            <small>Opcional</small>
          </button>
        ) : (
          <div>
            {icon}
            {title}
          </div>
        )}
        {right}
      </div>
      {(!collapsible || open) && children}
    </section>
  );
}

function Stat({
  label,
  value,
  detail,
  accent = false,
}: {
  label: string;
  value: string;
  detail?: string;
  accent?: boolean;
}) {
  return (
    <div className={`stat ${accent ? "accent" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}

function SheetPreview({
  input,
  result,
  showMeasures,
  unit,
  previewLayout,
}: {
  input: SheetInput;
  result: ReturnType<typeof optimizeSheet>;
  showMeasures: boolean;
  unit: Unit;
  previewLayout?: ReturnType<typeof optimizeSheet>["layout"];
}) {
  const max = 720;
  const scale = Math.min(max / input.sheetWidth, 470 / input.sheetHeight);
  const width = input.sheetWidth * scale;
  const height = input.sheetHeight * scale;
  const layout = previewLayout ?? result.layout;
  return (
    <div className="preview-art sheet-art">
      <svg
        viewBox={`0 0 ${width + 90} ${height + 76}`}
        role="img"
        aria-label="Plano de montaje del pliego"
      >
        <defs>
          <pattern
            id="dots"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1" fill="#7b94a0" opacity=".35" />
          </pattern>
        </defs>
        <rect
          x="45"
          y="34"
          width={width}
          height={height}
          rx="5"
          fill="#f8fbfa"
          stroke="#b8cbd0"
          strokeWidth="2"
        />
        <rect
          x={45 + input.margins.left * scale}
          y={34 + (input.margins.top + input.margins.gripper) * scale}
          width={Math.max(
            0,
            width - (input.margins.left + input.margins.right) * scale,
          )}
          height={Math.max(
            0,
            height -
              (input.margins.top +
                input.margins.bottom +
                input.margins.gripper) *
                scale,
          )}
          fill="url(#dots)"
          stroke="#c8d9d5"
          strokeDasharray="4 4"
        />
        {input.margins.gripper > 0 && (
          <rect
            x="45"
            y="34"
            width={width}
            height={input.margins.gripper * scale}
            fill="#ffdf99"
            opacity=".8"
          />
        )}
        <line x1="45" x2={45 + width} y1="20" y2="20" stroke="#738b90" />
        <line x1="45" x2="45" y1="16" y2="24" stroke="#738b90" />
        <line
          x1={45 + width}
          x2={45 + width}
          y1="16"
          y2="24"
          stroke="#738b90"
        />
        {showMeasures && (
          <text
            x={45 + width / 2}
            y="14"
            textAnchor="middle"
            className="svg-label"
          >
            {dimensionLabel(input.sheetWidth, unit)}
          </text>
        )}
        <line x1="26" x2="26" y1="34" y2={34 + height} stroke="#738b90" />
        <line x1="22" x2="30" y1="34" y2="34" stroke="#738b90" />
        <line
          x1="22"
          x2="30"
          y1={34 + height}
          y2={34 + height}
          stroke="#738b90"
        />
        {showMeasures && (
          <text
            x="18"
            y={34 + height / 2}
            textAnchor="middle"
            transform={`rotate(-90 18 ${34 + height / 2})`}
            className="svg-label"
          >
            {dimensionLabel(input.sheetHeight, unit)}
          </text>
        )}
        {layout.map((piece) => (
          <g key={piece.id}>
            <rect
              x={45 + piece.x * scale}
              y={34 + piece.y * scale}
              width={piece.width * scale}
              height={piece.height * scale}
              fill={piece.rotation === 90 ? "#d7e7ff" : "#d8f2e5"}
              stroke={piece.rotation === 90 ? "#3469a9" : "#2d8062"}
              strokeWidth="1.4"
            />
            <text
              x={45 + (piece.x + piece.width / 2) * scale}
              y={34 + (piece.y + piece.height / 2) * scale + 4}
              textAnchor="middle"
              className="piece-label"
            >
              {piece.id}
            </text>
            {piece.rotation === 90 && (
              <path
                d={`M ${45 + piece.x * scale + 5} ${34 + piece.y * scale + 8} l 6 -4 m -6 4 l 6 4`}
                stroke="#3469a9"
                fill="none"
                strokeWidth="1.3"
              />
            )}
          </g>
        ))}
        {input.grainDirection !== "unknown" && (
          <g className="grain">
            <line
              x1={width + 62}
              x2={width + 62}
              y1={height - 60}
              y2={height - 110}
              stroke="#c5783c"
              strokeWidth="2"
            />
            <path
              d={`M ${width + 62} ${height - 110} l -5 9 h 10 z`}
              fill="#c5783c"
            />
            <text
              x={width + 62}
              y={height - 42}
              textAnchor="middle"
              className="svg-label"
            >
              fibra
            </text>
          </g>
        )}
      </svg>
      <div className="legend">
        <span>
          <i className="swatch green" />
          0°
        </span>
        <span>
          <i className="swatch blue" />
          90°
        </span>
        <span>
          <i className="swatch hatch" />
          sobrante
        </span>
      </div>
    </div>
  );
}

function RollPreview({
  input,
  result,
  unit,
}: {
  input: RollInput;
  result: ReturnType<typeof optimizeRoll>;
  unit: Unit;
}) {
  const width = 270;
  const visualLength = Math.max(1000, result.recommendedLinearMeters * 1000);
  const height = 540;
  const scaleX = width / input.rollWidth;
  const scaleY = height / visualLength;
  const rollX = 35;
  const rollY = 28;
  const printableX = rollX + input.marginLeft * scaleX;
  const printableWidth =
    Math.max(0, input.printableWidth - input.marginLeft - input.marginRight) *
    scaleX;
  const leaderHeight = Math.max(4, input.leader * scaleY);
  const trailerHeight = Math.max(4, input.trailer * scaleY);
  const rowHeights = new Map<number, number>();
  for (const piece of result.layout) {
    rowHeights.set(
      piece.y,
      Math.max(rowHeights.get(piece.y) ?? 0, piece.height),
    );
  }
  const cutLines = [...rowHeights.entries()].map(
    ([y, rowHeight]) => y + rowHeight,
  );
  return (
    <div className="preview-art roll-art">
      <svg
        viewBox={`0 0 ${width + 70} ${height + 86}`}
        role="img"
        aria-label="Plano de montaje del rollo"
      >
        <defs>
          <pattern
            id="roll-dots"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1" fill="#7b94a0" opacity=".35" />
          </pattern>
        </defs>
        <rect
          x={rollX}
          y={rollY}
          width={width}
          height={height}
          rx="12"
          fill="#f7faf9"
          stroke="#b8cbd0"
          strokeWidth="2"
        />
        <rect
          x={printableX}
          y={rollY}
          width={printableWidth}
          height={height}
          fill="url(#roll-dots)"
          stroke="#94b9ad"
          strokeDasharray="5 4"
        />
        <rect
          x={rollX}
          y={rollY}
          width={width}
          height={leaderHeight}
          fill="#ffdf99"
          opacity=".9"
        />
        <rect
          x={rollX}
          y={rollY + height - trailerHeight}
          width={width}
          height={trailerHeight}
          fill="#ffdf99"
          opacity=".9"
        />
        {result.layout.map((piece) => (
          <g key={piece.id}>
            <rect
              x={rollX + piece.x * scaleX}
              y={rollY + piece.y * scaleY}
              width={piece.width * scaleX}
              height={Math.max(2, piece.height * scaleY)}
              fill={piece.rotation === 90 ? "#d7e7ff" : "#d8f2e5"}
              stroke={piece.rotation === 90 ? "#3469a9" : "#2d8062"}
            />
            <text
              x={rollX + (piece.x + piece.width / 2) * scaleX}
              y={rollY + (piece.y + piece.height / 2) * scaleY + 3}
              textAnchor="middle"
              className="piece-label"
            >
              {piece.id}
            </text>
          </g>
        ))}
        {cutLines.slice(0, -1).map((y) => (
          <line
            key={`cut-${y}`}
            x1={printableX}
            x2={printableX + printableWidth}
            y1={rollY + y * scaleY}
            y2={rollY + y * scaleY}
            stroke="#8aaea1"
            strokeDasharray="3 3"
            opacity=".8"
          />
        ))}
        <line
          x1={printableX}
          x2={printableX + printableWidth}
          y1="16"
          y2="16"
          stroke="#738b90"
        />
        <text
          x={printableX + printableWidth / 2}
          y="11"
          textAnchor="middle"
          className="svg-label"
        >
          área imprimible{" "}
          {dimensionLabel(
            input.printableWidth - input.marginLeft - input.marginRight,
            unit,
          )}
        </text>
        <text
          x={rollX - 7}
          y={rollY + leaderHeight / 2 + 3}
          textAnchor="end"
          className="svg-label"
        >
          arranque
        </text>
        <text
          x={rollX - 7}
          y={rollY + height - trailerHeight / 2 + 3}
          textAnchor="end"
          className="svg-label"
        >
          final
        </text>
        <text
          x={rollX + width / 2}
          y={height + 67}
          textAnchor="middle"
          className="svg-label"
        >
          {num(result.recommendedLinearMeters)} m recomendados ·{" "}
          {dimensionLabel(input.rollWidth, unit)} ancho
        </text>
      </svg>
      <div className="legend">
        <span>
          <i className="swatch green" />
          pieza normal
        </span>
        <span>
          <i className="swatch blue" />
          pieza rotada
        </span>
        <span>
          <i className="swatch hatch" />
          área imprimible
        </span>
        <span>
          <i
            className="swatch"
            style={{ background: "#ffdf99", borderColor: "#c89944" }}
          />
          arranque / final
        </span>
      </div>
    </div>
  );
}

function App() {
  const [mode, setMode] = useState<"sheet" | "roll">("sheet");
  const [unit, setUnit] = useState<Unit>("mm");
  const [sheet, setSheet] = useState<SheetInput>(defaultSheet);
  const [roll, setRoll] = useState<RollInput>(defaultRoll);
  const [showMeasures, setShowMeasures] = useState(true);
  const [materials, setMaterials] = useState<MaterialPreset[]>(() =>
    getMaterials(),
  );
  const [machines, setMachines] = useState<MachinePreset[]>(() => {
    const saved = getMachines();
    return saved.length ? saved : [defaultMachine];
  });
  const [selectedMachineId, setSelectedMachineId] = useState(defaultMachine.id);
  const [history, setHistory] = useState<CalculationHistory[]>(() =>
    getHistory(),
  );
  const [showPresets, setShowPresets] = useState(false);
  const [selectedAlternative, setSelectedAlternative] = useState(0);
  const [compareSort, setCompareSort] = useState<
    "cost" | "utilization" | "sheets" | "waste"
  >("cost");
  const [compareFormats, setCompareFormats] = useState([
    [700, 1000],
    [720, 1020],
    [640, 900],
    [610, 910],
  ]);
  const selectedMachine = machines.find(
    (machine) => machine.id === selectedMachineId,
  );
  const sheetResult = useMemo(
    () => optimizeSheet({ ...sheet, machine: selectedMachine }),
    [sheet, selectedMachine],
  );
  const rollResult = useMemo(() => optimizeRoll(roll), [roll]);
  const result = mode === "sheet" ? sheetResult : rollResult;
  const selectedSheetOption =
    sheetResult.alternatives[selectedAlternative] ?? sheetResult;

  useEffect(() => {
    saveMaterials(materials);
  }, [materials]);
  useEffect(() => {
    saveMachines(machines);
  }, [machines]);

  const updateSheet = (patch: Partial<SheetInput>) =>
    setSheet((current) => ({ ...current, ...patch }));
  const updateRoll = (patch: Partial<RollInput>) =>
    setRoll((current) => ({ ...current, ...patch }));
  const updateNestedSheet = (
    key: "bleed" | "gaps" | "margins",
    patch: Record<string, number>,
  ) =>
    setSheet((current) => ({
      ...current,
      [key]: { ...current[key], ...patch },
    }));

  const addHistory = () => {
    const record: CalculationHistory = {
      id: id(),
      name: mode === "sheet" ? sheet.materialName : roll.materialName,
      date: new Date().toLocaleString("es-CO"),
      type: mode,
      material: mode === "sheet" ? sheet.materialName : roll.materialName,
      size:
        mode === "sheet"
          ? `${dimensionLabel(sheet.sheetWidth, unit)} × ${dimensionLabel(sheet.sheetHeight, unit)}`
          : dimensionLabel(roll.rollWidth, unit),
      quantity: mode === "sheet" ? sheet.quantity : roll.quantity,
      headline:
        mode === "sheet"
          ? `${sheetResult.piecesPerSheet} piezas/pliego · ${num(sheetResult.utilizationPercent)}%`
          : `${rollResult.recommendedLinearMeters.toFixed(2)} m · ${num(rollResult.wastePercent)}%`,
      input: mode === "sheet" ? sheet : roll,
    };
    const next = [record, ...history.filter((item) => item.id !== record.id)];
    setHistory(next);
    saveHistory(next);
  };
  const reset = () => {
    setSheet(defaultSheet);
    setRoll(defaultRoll);
  };
  const exportCsv = () => {
    const lines =
      mode === "sheet"
        ? [
            ["Indicador", "Valor"],
            ["Piezas por pliego", String(sheetResult.piecesPerSheet)],
            ["Pliegos matemáticos", String(sheetResult.sheetsRequired)],
            ["Pliegos recomendados", String(sheetResult.recommendedSheets)],
            [
              "Aprovechamiento",
              `${sheetResult.utilizationPercent.toFixed(2)}%`,
            ],
            ["Desperdicio", `${sheetResult.wastePercent.toFixed(2)}%`],
            ["Peso total", `${sheetResult.totalWeightKg.toFixed(4)} kg`],
            ["Costo material", money(sheetResult.materialCost)],
          ]
        : [
            ["Indicador", "Valor"],
            ["Piezas por fila", String(rollResult.piecesPerRow)],
            ["Filas", String(rollResult.rows)],
            ["Metros requeridos", `${rollResult.linearMeters.toFixed(3)} m`],
            [
              "Metros recomendados",
              `${rollResult.recommendedLinearMeters.toFixed(3)} m`,
            ],
            ["Aprovechamiento", `${rollResult.utilizationPercent.toFixed(2)}%`],
            ["Desperdicio", `${rollResult.wastePercent.toFixed(2)}%`],
            ["Costo material", money(rollResult.materialCost)],
          ];
    const blob = new Blob([lines.map((line) => line.join(";")).join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `huellas-${mode}-resultado.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const comparison = useMemo(
    () =>
      compareFormats
        .map(([width, height]) => {
          const r = optimizeSheet({
            ...sheet,
            sheetWidth: width,
            sheetHeight: height,
          });
          return { width, height, result: r };
        })
        .sort((a, b) =>
          compareSort === "cost"
            ? (a.result.materialCost ?? Infinity) -
              (b.result.materialCost ?? Infinity)
            : compareSort === "utilization"
              ? b.result.utilizationPercent - a.result.utilizationPercent
              : compareSort === "sheets"
                ? a.result.sheetsRequired - b.result.sheetsRequired
                : a.result.wastePercent - b.result.wastePercent,
        ),
    [compareFormats, sheet, compareSort],
  );

  const saveMaterialPreset = () => {
    const preset: MaterialPreset = {
      id: id(),
      name: sheet.materialName,
      category: "Otro",
      width: sheet.sheetWidth,
      height: sheet.sheetHeight,
      grammage: sheet.grammage,
      grainDirection: sheet.grainDirection,
      cost: sheet.pricePerSheet,
    };
    setMaterials((items) => [
      ...items.filter((item) => item.name !== preset.name),
      preset,
    ]);
    setShowPresets(true);
  };
  const duplicateMaterial = (preset: MaterialPreset) =>
    setMaterials((items) => [
      ...items,
      { ...preset, id: id(), name: `${preset.name} copia` },
    ]);
  const deleteMaterial = (presetId: string) =>
    setMaterials((items) => items.filter((item) => item.id !== presetId));
  const loadHistory = (item: CalculationHistory) => {
    if (item.type === "sheet") {
      setMode("sheet");
      setSheet(item.input as SheetInput);
    } else {
      setMode("roll");
      setRoll(item.input as RollInput);
    }
  };

  return (
    <div className="app-shell">
      <style>{`.mixed-tag { font-size: 0; } .mixed-tag::after { content: 'Montaje mixto'; font: 9px 'DM Mono', monospace; }`}</style>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Layers3 size={22} />
          </div>
          <div>
            <strong>HUELLAS</strong>
            <span>material optimizer</span>
          </div>
        </div>
        <div className="workspace-label">ESPACIO DE TRABAJO</div>
        <button className="nav-item active">
          <Sparkles size={17} /> Calculadora
        </button>
        <button className="nav-item" onClick={() => setShowPresets(true)}>
          <Settings2 size={17} /> Presets
        </button>
        <button
          className="nav-item"
          onClick={() =>
            document
              .getElementById("history")
              ?.scrollIntoView({ behavior: "smooth" })
          }
        >
          <RotateCcw size={17} /> Cálculos recientes
        </button>
        <div className="sidebar-footer">
          <div className="status-dot" />
          <span>Modo local · sin backend</span>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div>
            <span className="eyebrow">OPTIMIZADOR DE MATERIALES</span>
            <h1>Calcula mejor. Produce con precisión.</h1>
          </div>
          <div className="top-actions">
            <button className="icon-button mobile-menu">
              <Menu size={19} />
            </button>
            <button className="ghost-button" onClick={reset}>
              <RotateCcw size={16} /> Limpiar
            </button>
            <button className="dark-button" onClick={() => window.print()}>
              <Printer size={16} /> Generar reporte
            </button>
          </div>
        </header>
        <div className="mode-switch">
          <button
            className={mode === "sheet" ? "selected" : ""}
            onClick={() => setMode("sheet")}
          >
            <Scissors size={17} /> Pliegos y rígidos
          </button>
          <button
            className={mode === "roll" ? "selected" : ""}
            onClick={() => setMode("roll")}
          >
            <ArrowDown size={17} /> Rollos y vinilo
          </button>
        </div>
        <div className="unit-toolbar" aria-label="Unidad de medida">
          <span>Medidas de trabajo</span>
          <div className="unit-switch">
            <button
              className={unit === "mm" ? "selected" : ""}
              onClick={() => setUnit("mm")}
            >
              mm
            </button>
            <button
              className={unit === "cm" ? "selected" : ""}
              onClick={() => setUnit("cm")}
            >
              cm
            </button>
          </div>
          <small>El motor calcula internamente en milímetros.</small>
        </div>
        <div className="workspace">
          <div className="form-column">
            {mode === "sheet" ? (
              <>
                <Section
                  title="Material"
                  icon={<Layers3 size={16} />}
                  right={
                    <button
                      className="text-button"
                      onClick={() => setShowPresets(true)}
                    >
                      Ver presets <ChevronDown size={14} />
                    </button>
                  }
                >
                  <div className="form-grid">
                    <label className="field full">
                      <span>Nombre del material</span>
                      <input
                        value={sheet.materialName}
                        onChange={(e) =>
                          updateSheet({ materialName: e.target.value })
                        }
                      />
                    </label>
                    <Field
                      label="Ancho del pliego"
                      value={sheet.sheetWidth}
                      onChange={(v) => updateSheet({ sheetWidth: Number(v) })}
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Largo del pliego"
                      value={sheet.sheetHeight}
                      onChange={(v) => updateSheet({ sheetHeight: Number(v) })}
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Gramaje"
                      value={sheet.grammage}
                      onChange={(v) => updateSheet({ grammage: Number(v) })}
                      suffix="g/m²"
                      step={0.1}
                    />
                    <Field
                      label="Precio por pliego"
                      value={sheet.pricePerSheet ?? ""}
                      onChange={(v) =>
                        updateSheet({
                          pricePerSheet: v === "" ? undefined : Number(v),
                        })
                      }
                      suffix="COP"
                      step={50}
                    />
                    <button
                      className="outline-button full"
                      onClick={saveMaterialPreset}
                    >
                      <Save size={15} /> Guardar como preset
                    </button>
                  </div>
                </Section>
                <Section
                  title="Producto terminado"
                  icon={<Scissors size={16} />}
                >
                  <div className="form-grid">
                    <Field
                      label="Ancho final"
                      value={sheet.finishedWidth}
                      onChange={(v) =>
                        updateSheet({ finishedWidth: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Alto final"
                      value={sheet.finishedHeight}
                      onChange={(v) =>
                        updateSheet({ finishedHeight: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Cantidad requerida"
                      value={sheet.quantity}
                      onChange={(v) =>
                        updateSheet({ quantity: Math.round(Number(v)) })
                      }
                      suffix="unid."
                    />
                    <label className="field">
                      <span>Dirección de fibra</span>
                      <select
                        value={sheet.grainDirection}
                        onChange={(e) =>
                          updateSheet({
                            grainDirection: e.target.value as GrainDirection,
                          })
                        }
                      >
                        <option value="unknown">Desconocida</option>
                        <option value="parallelLong">
                          Paralela al lado largo
                        </option>
                        <option value="parallelShort">
                          Paralela al lado corto
                        </option>
                        <option value="parallelWidth">Paralela al ancho</option>
                        <option value="parallelHeight">Paralela al alto</option>
                      </select>
                    </label>
                  </div>
                </Section>
                <Section
                  title="Preprensa"
                  icon={<Plus size={16} />}
                  collapsible
                  defaultOpen={false}
                  right={
                    <button
                      className="text-button"
                      onClick={() => updateNestedSheet("gaps", { x: 3, y: 3 })}
                    >
                      Usar separación uniforme
                    </button>
                  }
                >
                  <div className="mini-label">Sangrado</div>
                  <div className="form-grid four">
                    <Field
                      label="Superior"
                      value={sheet.bleed.top}
                      onChange={(v) =>
                        updateNestedSheet("bleed", { top: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Inferior"
                      value={sheet.bleed.bottom}
                      onChange={(v) =>
                        updateNestedSheet("bleed", { bottom: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Izquierdo"
                      value={sheet.bleed.left}
                      onChange={(v) =>
                        updateNestedSheet("bleed", { left: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Derecho"
                      value={sheet.bleed.right}
                      onChange={(v) =>
                        updateNestedSheet("bleed", { right: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                  </div>
                  <div className="mini-label gap-label">
                    Separación entre piezas
                  </div>
                  <div className="form-grid">
                    <Field
                      label="Horizontal"
                      value={sheet.gaps.x}
                      onChange={(v) =>
                        updateNestedSheet("gaps", { x: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Vertical"
                      value={sheet.gaps.y}
                      onChange={(v) =>
                        updateNestedSheet("gaps", { y: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                  </div>
                </Section>
                <Section
                  title="Márgenes y orientación"
                  icon={<ArrowUp size={16} />}
                  collapsible
                  defaultOpen={false}
                  right={
                    <button
                      className="text-button"
                      onClick={() =>
                        updateSheet({
                          margins: {
                            left: 0,
                            right: 0,
                            top: 0,
                            bottom: 0,
                            gripper: 0,
                          },
                        })
                      }
                    >
                      Sin márgenes
                    </button>
                  }
                >
                  <div className="form-grid four">
                    <Field
                      label="Izquierdo"
                      value={sheet.margins.left}
                      onChange={(v) =>
                        updateNestedSheet("margins", { left: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Derecho"
                      value={sheet.margins.right}
                      onChange={(v) =>
                        updateNestedSheet("margins", { right: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Superior"
                      value={sheet.margins.top}
                      onChange={(v) =>
                        updateNestedSheet("margins", { top: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Inferior"
                      value={sheet.margins.bottom}
                      onChange={(v) =>
                        updateNestedSheet("margins", { bottom: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                  </div>
                  <div className="form-grid">
                    <Field
                      label="Pinza de impresión"
                      value={sheet.margins.gripper}
                      onChange={(v) =>
                        updateNestedSheet("margins", { gripper: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <label className="field">
                      <span>Optimización</span>
                      <select
                        value={sheet.orientation}
                        onChange={(e) =>
                          updateSheet({
                            orientation: e.target.value as SheetOrientation,
                          })
                        }
                      >
                        <option value="auto">Optimizar automáticamente</option>
                        <option value="no-rotate">Sin rotar</option>
                        <option value="allow-rotation">
                          Permitir rotación 90°
                        </option>
                        <option value="grain">Al hilo / respetar fibra</option>
                      </select>
                    </label>
                  </div>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={sheet.respectGrain}
                      onChange={(e) =>
                        updateSheet({ respectGrain: e.target.checked })
                      }
                    />
                    <span>Respetar fibra requerida en el producto</span>
                  </label>
                  <label className="field">
                    <span>Fibra requerida en el producto</span>
                    <select
                      value={sheet.productGrain}
                      onChange={(e) =>
                        updateSheet({
                          productGrain: e.target
                            .value as SheetInput["productGrain"],
                        })
                      }
                    >
                      <option value="indifferent">Indiferente</option>
                      <option value="parallelWidth">Paralela al ancho</option>
                      <option value="parallelHeight">Paralela al alto</option>
                      <option value="parallelSpine">
                        Paralela al lomo / doblez
                      </option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Máquina seleccionada</span>
                    <select
                      value={selectedMachineId}
                      onChange={(e) => setSelectedMachineId(e.target.value)}
                    >
                      {machines.map((machine) => (
                        <option key={machine.id} value={machine.id}>
                          {machine.name} · {dimensionLabel(machine.maxWidth, unit)} ×{" "}
                          {dimensionLabel(machine.maxWidth, unit)} × {dimensionLabel(machine.maxHeight, unit)}
                        </option>
                      ))}
                    </select>
                  </label>
                </Section>
                <Section
                  title="Merma adicional"
                  icon={<AlertTriangle size={16} />}
                  collapsible
                  defaultOpen={false}
                >
                  <div className="form-grid">
                    <Field
                      label="Porcentaje"
                      value={sheet.wastePercent}
                      onChange={(v) => updateSheet({ wastePercent: Number(v) })}
                      suffix="%"
                      step={0.5}
                    />
                    <Field
                      label="Pliegos fijos"
                      value={sheet.wasteSheets}
                      onChange={(v) =>
                        updateSheet({ wasteSheets: Math.round(Number(v)) })
                      }
                      suffix="pliegos"
                    />
                  </div>
                </Section>
              </>
            ) : (
              <>
                <Section title="Material en rollo" icon={<Layers3 size={16} />}>
                  <div className="form-grid">
                    <label className="field full">
                      <span>Nombre del material</span>
                      <input
                        value={roll.materialName}
                        onChange={(e) =>
                          updateRoll({ materialName: e.target.value })
                        }
                      />
                    </label>
                    <Field
                      label="Ancho del rollo"
                      value={roll.rollWidth}
                      onChange={(v) => updateRoll({ rollWidth: Number(v) })}
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Largo disponible"
                      value={roll.availableLength}
                      onChange={(v) =>
                        updateRoll({ availableLength: Number(v) })
                      }
                      suffix="mm"
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Costo por metro lineal"
                      value={roll.costPerLinearMeter ?? ""}
                      onChange={(v) =>
                        updateRoll({
                          costPerLinearMeter: v === "" ? undefined : Number(v),
                        })
                      }
                      suffix="COP/m"
                      step={100}
                    />
                    <Field
                      label="Costo por m²"
                      value={roll.costPerSquareMeter ?? ""}
                      onChange={(v) =>
                        updateRoll({
                          costPerSquareMeter: v === "" ? undefined : Number(v),
                        })
                      }
                      suffix="COP/m²"
                      step={100}
                    />
                  </div>
                </Section>
                <Section
                  title="Máquina y trabajo"
                  icon={<Settings2 size={16} />}
                >
                  <div className="form-grid">
                    <Field
                      label="Ancho imprimible"
                      value={roll.printableWidth}
                      onChange={(v) =>
                        updateRoll({ printableWidth: Number(v) })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Margen izquierdo"
                      value={roll.marginLeft}
                      onChange={(v) => updateRoll({ marginLeft: Number(v) })}
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Margen derecho"
                      value={roll.marginRight}
                      onChange={(v) => updateRoll({ marginRight: Number(v) })}
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Material de arranque"
                      value={roll.leader}
                      onChange={(v) => updateRoll({ leader: Number(v) })}
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Material final"
                      value={roll.trailer}
                      onChange={(v) => updateRoll({ trailer: Number(v) })}
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Ancho de pieza"
                      value={roll.itemWidth}
                      onChange={(v) => updateRoll({ itemWidth: Number(v) })}
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Alto de pieza"
                      value={roll.itemHeight}
                      onChange={(v) => updateRoll({ itemHeight: Number(v) })}
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Cantidad"
                      value={roll.quantity}
                      onChange={(v) =>
                        updateRoll({ quantity: Math.round(Number(v)) })
                      }
                      suffix="unid."
                    />
                  </div>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={roll.allowRotation}
                      onChange={(e) =>
                        updateRoll({ allowRotation: e.target.checked })
                      }
                    />
                    <span>Permitir rotación 90°</span>
                  </label>
                </Section>
                <Section
                  title="Sangrado y separación"
                  icon={<Plus size={16} />}
                  collapsible
                  defaultOpen={false}
                  right={
                    <button
                      className="text-button"
                      onClick={() => updateRoll({ gaps: { x: 5, y: 5 } })}
                    >
                      Usar separación uniforme
                    </button>
                  }
                >
                  <div className="form-grid four">
                    <Field
                      label="Sangrado sup."
                      value={roll.bleed.top}
                      onChange={(v) =>
                        updateRoll({ bleed: { ...roll.bleed, top: Number(v) } })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Sangrado inf."
                      value={roll.bleed.bottom}
                      onChange={(v) =>
                        updateRoll({
                          bleed: { ...roll.bleed, bottom: Number(v) },
                        })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Sangrado izq."
                      value={roll.bleed.left}
                      onChange={(v) =>
                        updateRoll({
                          bleed: { ...roll.bleed, left: Number(v) },
                        })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Sangrado der."
                      value={roll.bleed.right}
                      onChange={(v) =>
                        updateRoll({
                          bleed: { ...roll.bleed, right: Number(v) },
                        })
                      }
                      unit={unit}
                      dimension
                    />
                  </div>
                  <div className="form-grid">
                    <Field
                      label="Separación X"
                      value={roll.gaps.x}
                      onChange={(v) =>
                        updateRoll({ gaps: { ...roll.gaps, x: Number(v) } })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Separación Y"
                      value={roll.gaps.y}
                      onChange={(v) =>
                        updateRoll({ gaps: { ...roll.gaps, y: Number(v) } })
                      }
                      unit={unit}
                      dimension
                    />
                    <Field
                      label="Merma adicional"
                      value={roll.wastePercent}
                      onChange={(v) => updateRoll({ wastePercent: Number(v) })}
                      suffix="%"
                      step={0.5}
                    />
                  </div>
                </Section>
              </>
            )}
            <div className="form-actions">
              <button className="primary-button" onClick={addHistory}>
                <Sparkles size={16} /> Calcular y guardar
              </button>
              <button className="outline-button" onClick={exportCsv}>
                <Download size={16} /> CSV
              </button>
            </div>
          </div>
          <div className="preview-column">
            <div className="column-heading">
              <div>
                <span className="eyebrow">VISTA PREVIA</span>
                <h2>Mejor montaje encontrado</h2>
              </div>
              <label className="toggle">
                <input
                  type="checkbox"
                  checked={showMeasures}
                  onChange={(e) => setShowMeasures(e.target.checked)}
                />
                <span>Mostrar medidas</span>
              </label>
            </div>
            <div className="preview-card">
              {mode === "sheet" ? (
                <SheetPreview
                  input={sheet}
                  result={sheetResult}
                  showMeasures={showMeasures}
                  unit={unit}
                  previewLayout={selectedSheetOption.layout}
                />
              ) : (
                <RollPreview input={roll} result={rollResult} unit={unit} />
              )}
            </div>
            {mode === "sheet" && sheetResult.alternatives.length > 1 && (
              <div className="layout-options" aria-label="Alternativas de corte">
                <div className="layout-options-heading">
                  <strong>Opciones de corte</strong>
                  <span>Selecciona una para ver su montaje</span>
                </div>
                <div className="layout-options-list">
                  {sheetResult.alternatives.map((option, index) => (
                    <button
                      key={`${option.strategy}-${option.piecesPerSheet}-${index}`}
                      className={selectedAlternative === index ? "selected" : ""}
                      onClick={() => setSelectedAlternative(index)}
                    >
                      <span>Opción {index + 1}</span>
                      <strong>{option.piecesPerSheet} piezas</strong>
                      <small>
                        {option.orientation0Count} a 0° · {option.orientation90Count} a 90° · {num(option.utilizationPercent)}%
                      </small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="preview-note">
              <Lightbulb size={16} />
              <span>
                Motor determinista por bandas. El montaje combina orientaciones
                cuando encuentra un mejor aprovechamiento.
              </span>
            </div>
            {result.warnings.length > 0 && (
              <div className="warnings">
                {result.warnings.map((warning) => (
                  <div key={warning}>
                    <AlertTriangle size={16} />
                    <span>{warning}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <aside className="results-column">
            <div className="results-head">
              <span className="eyebrow">RESULTADOS</span>
              <span className="live-dot">● actualizado</span>
            </div>
            {mode === "sheet" ? (
              <>
                <div className="stats-grid">
                  <Stat
                    label="PIEZAS / PLIEGO"
                    value={String(sheetResult.piecesPerSheet)}
                    accent
                  />
                  <Stat
                    label="PLIEGOS"
                    value={String(sheetResult.sheetsRequired)}
                    detail={`${sheetResult.recommendedSheets} recomendados`}
                  />
                  <Stat
                    label="APROVECHAMIENTO"
                    value={`${num(sheetResult.utilizationPercent)}%`}
                  />
                  <Stat
                    label="DESPERDICIO"
                    value={`${num(sheetResult.wastePercent)}%`}
                  />
                </div>
                <div className="result-card">
                  <div className="result-card-title">
                    <span>Producción</span>
                    <span className="tag">{sheetResult.strategy}</span>
                  </div>
                  <ResultRow
                    label="Orientación 0°"
                    value={`${sheetResult.orientation0Count} piezas`}
                  />
                  <ResultRow
                    label="Orientación 90°"
                    value={`${sheetResult.orientation90Count} piezas`}
                  />
                  <ResultRow
                    label="Capacidad total"
                    value={`${sheetResult.productionCapacity} piezas`}
                  />
                  <ResultRow
                    label="Sobrantes"
                    value={`${sheetResult.overrun} piezas`}
                  />
                  <ResultRow
                    label="Solicitadas"
                    value={`${sheet.quantity} piezas`}
                  />
                </div>
                <div className="result-card">
                  <div className="result-card-title">
                    <span>Material y peso</span>
                  </div>
                  <ResultRow
                    label="Área del pliego"
                    value={`${num(sheetResult.sheetArea / 1e6, 3)} m²`}
                  />
                  <ResultRow
                    label="Área utilizada"
                    value={`${num(sheetResult.usedArea / 1e6, 3)} m²`}
                  />
                  <ResultRow
                    label="Peso por pliego"
                    value={`${num(sheetResult.weightPerSheetKg, 4)} kg`}
                  />
                  <ResultRow
                    label="Peso total comprado"
                    value={`${num(sheetResult.totalWeightKg, 4)} kg`}
                  />
                  <ResultRow
                    label="Peso teórico producto"
                    value={`${num(sheetResult.finishedWeightKg, 4)} kg`}
                  />
                </div>
                <div className="cost-card">
                  <div>
                    <span>Costo material</span>
                    <strong>{money(sheetResult.materialCost)}</strong>
                  </div>
                  <small>
                    {sheetResult.materialCost
                      ? `${money(sheetResult.costPerFinishedUnit)} por unidad terminada`
                      : "Añade precio por pliego para estimar costos"}
                  </small>
                </div>
              </>
            ) : (
              <>
                <div className="stats-grid">
                  <Stat
                    label="PIEZAS / FILA"
                    value={String(rollResult.piecesPerRow)}
                    accent
                  />
                  <Stat label="FILAS" value={String(rollResult.rows)} />
                  <Stat
                    label="METROS"
                    value={`${num(rollResult.recommendedLinearMeters, 2)} m`}
                  />
                  <Stat
                    label="DESPERDICIO"
                    value={`${num(rollResult.wastePercent)}%`}
                  />
                </div>
                <div className="result-card">
                  <div className="result-card-title">
                    <span>Consumo del rollo</span>
                    <span
                      className={`tag ${rollResult.mixedOrientation ? "mixed-tag" : ""}`}
                    >
                      {rollResult.rotation === 90
                        ? "Rotado 90°"
                        : "Orientación normal"}
                    </span>
                  </div>
                  <ResultRow
                    label="Metros requeridos"
                    value={`${num(rollResult.linearMeters, 3)} m`}
                  />
                  <ResultRow
                    label="Metros recomendados"
                    value={`${num(rollResult.recommendedLinearMeters, 3)} m`}
                  />
                  <ResultRow
                    label="Área utilizada"
                    value={`${num(rollResult.materialArea, 3)} m²`}
                  />
                  <ResultRow
                    label="Área impresa"
                    value={`${num(rollResult.printedArea, 3)} m²`}
                  />
                  <ResultRow
                    label="Metros restantes"
                    value={`${num(rollResult.remainingLength, 2)} m`}
                  />
                  <ResultRow
                    label="Patrón de filas"
                    value={rollResult.rowPattern
                      .slice(0, 3)
                      .map((row) => `${row.normal} normal + ${row.rotated} rotada`)
                      .join(" · ")}
                  />
                </div>
                <div className="result-card">
                  <div className="result-card-title">
                    <span>Costos</span>
                  </div>
                  <ResultRow
                    label="Material"
                    value={money(rollResult.materialCost)}
                  />
                  <ResultRow
                    label="Costo por pieza"
                    value={money(rollResult.costPerPiece)}
                  />
                  <ResultRow
                    label="Aprovechamiento"
                    value={`${num(rollResult.utilizationPercent)}%`}
                  />
                </div>
              </>
            )}
          </aside>
        </div>
        {mode === "sheet" && (
          <section className="comparison-section">
            <div className="column-heading">
              <div>
                <span className="eyebrow">COMPARADOR DE FORMATOS</span>
                <h2>Encuentra la alternativa más conveniente</h2>
              </div>
              <select
                value={compareSort}
                onChange={(e) =>
                  setCompareSort(e.target.value as typeof compareSort)
                }
              >
                <option value="cost">Mejor costo total</option>
                <option value="utilization">Mayor aprovechamiento</option>
                <option value="sheets">Menos pliegos</option>
                <option value="waste">Menor desperdicio</option>
              </select>
            </div>
            <div className="comparison-card">
              <table>
                <thead>
                  <tr>
                    <th>Formato</th>
                    <th>Piezas/pliego</th>
                    <th>Pliegos</th>
                    <th>Aprovechamiento</th>
                    <th>Desperdicio</th>
                    <th>Costo</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.map(({ width, height, result: r }, index) => (
                    <tr
                      key={`${width}-${height}`}
                      className={index === 0 ? "best-row" : ""}
                    >
                      <td>
                        <strong>
                          {dimensionLabel(width, unit)} × {dimensionLabel(height, unit)}
                        </strong>
                        {index === 0 && <span className="best-tag">MEJOR</span>}
                      </td>
                      <td>{r.piecesPerSheet}</td>
                      <td>{r.sheetsRequired}</td>
                      <td>{num(r.utilizationPercent)}%</td>
                      <td>{num(r.wastePercent)}%</td>
                      <td>{money(r.materialCost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button
                className="text-button add-format"
                onClick={() =>
                  setCompareFormats((formats) => [...formats, [500, 700]])
                }
              >
                <Plus size={14} /> Añadir formato de prueba
              </button>
            </div>
          </section>
        )}
        <section id="history" className="history-section">
          <div className="column-heading">
            <div>
              <span className="eyebrow">MEMORIA LOCAL</span>
              <h2>Cálculos recientes</h2>
            </div>
            <span className="muted">Guardados solo en este navegador</span>
          </div>
          {history.length === 0 ? (
            <div className="empty-state">
              Todavía no hay cálculos guardados. Usa “Calcular y guardar” para
              crear tu primer registro.
            </div>
          ) : (
            <div className="history-list">
              {history.slice(0, 5).map((item) => (
                <div className="history-item" key={item.id}>
                  <div className="history-icon">
                    {item.type === "sheet" ? (
                      <Scissors size={17} />
                    ) : (
                      <ArrowDown size={17} />
                    )}
                  </div>
                  <div className="history-main">
                    <strong>{item.name}</strong>
                    <span>
                      {item.size} · {item.quantity} unidades · {item.date}
                    </span>
                  </div>
                  <b>{item.headline}</b>
                  <button
                    className="icon-button"
                    title="Cargar cálculo"
                    onClick={() => loadHistory(item)}
                  >
                    <ArrowUp size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
      {showPresets && (
        <div className="modal-backdrop" onClick={() => setShowPresets(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="eyebrow">BIBLIOTECA LOCAL</span>
                <h2>Presets de materiales</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setShowPresets(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="preset-list">
              {materials.length === 0 ? (
                <div className="empty-state">
                  Guarda un material para verlo aquí.
                </div>
              ) : (
                materials.map((preset) => (
                  <div className="preset-item" key={preset.id}>
                    <div>
                      <strong>{preset.name}</strong>
                      <span>
                        {preset.category} · {dimensionLabel(preset.width, unit)} × {dimensionLabel(preset.height, unit)}
                        · {preset.grammage} g/m² ·{" "}
                        {grainLabel(preset.grainDirection)}
                      </span>
                    </div>
                    <div className="preset-actions">
                      <button
                        className="icon-button"
                        onClick={() => {
                          updateSheet({
                            materialName: preset.name,
                            sheetWidth: preset.width,
                            sheetHeight: preset.height,
                            grammage: preset.grammage,
                            grainDirection: preset.grainDirection,
                            pricePerSheet: preset.cost,
                          });
                          setMode("sheet");
                          setShowPresets(false);
                        }}
                      >
                        <Download size={15} />
                      </button>
                      <button
                        className="icon-button"
                        onClick={() => duplicateMaterial(preset)}
                      >
                        <Copy size={15} />
                      </button>
                      <button
                        className="icon-button danger"
                        onClick={() => deleteMaterial(preset.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <button
              className="outline-button full"
              onClick={saveMaterialPreset}
            >
              <Plus size={15} /> Guardar configuración actual
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ResultRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="result-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default App;
