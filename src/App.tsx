import { useEffect, useMemo, useRef, useState } from "react";
import { geoMercator, geoPath } from "d3-geo";

type Place = { type: "Feature"; id: string; properties: { name: string; country?: string; countryName?: string; partOf?: string }; geometry: any };
type Collection = { features: Place[] };
type Selection = { kind: "country" | "region"; id: string } | null;
type Topic = { id: string; title: string; kind: "pie" | "bar" | "figures"; universe: string; items: string[]; extra?: string[] };
type Demographics = { year: number; labels: Record<string, string>; topics: Topic[]; regions: Record<string, Record<string, number>>; notice: string };
type HistoryManifest = { snapshots: { year: number; label: string; file: string; features: number }[] };
const WIDTH = 1200, HEIGHT = 620;
const projection = geoMercator().scale(190).translate([WIDTH / 2, HEIGHT / 2 + 5]);
const geo = geoPath(projection);
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const number = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const fill = (id: string) => { let hash = 0; for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0; return `hsl(${Math.abs(hash) % 360} 24% 47%)`; };
const label = (path: string) => path.split("!!").at(-1)?.replace(/:$/, "") ?? path;

function Flag({ url, name }: { url?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  if (!url?.startsWith("https://flagcdn.io/") || failed) return null;
  return <img className={`flag ${loaded ? "ready" : ""}`} src={url} alt={`${name} flag`} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />;
}
function TopicChart({ topic, values, labels }: { topic: Topic; values: Record<string, number>; labels: Record<string, string> }) {
  const entries = topic.items.filter((id) => Number.isFinite(values[id])).map((id) => ({ id, value: values[id], label: label(labels[id] ?? id) }));
  if (!entries.length) return null;
  const sum = entries.reduce((total, entry) => total + entry.value, 0);
  const max = Math.max(...entries.map((entry) => entry.value), 1);
  let cursor = 0;
  const colors = ["#ddbd7a", "#82b8a9", "#9aa9d3", "#d58b87", "#b8a0c4", "#9fc073", "#d7a664", "#84a6bb", "#a8b5a1"];
  const slices = entries.map((entry, index) => { const start = cursor; cursor += entry.value / sum * 100; return `${colors[index % colors.length]} ${start}% ${cursor}%`; });
  return <details className="topic" open={undefined}><summary>{topic.title}</summary><div className="topic-body"><p className="topic-note">{topic.universe} · 2025 ACS 1-year estimates</p>
    {topic.kind === "pie" && sum > 0 && <div className="pie" role="img" aria-label={`${topic.title} chart`} style={{ background: `conic-gradient(${slices.join(",")})` }} />}
    <div className="chart-values">{entries.map((entry, index) => <div className="chart-row" key={entry.id}><span className="chart-label">{topic.kind !== "figures" && <i style={{ background: colors[index % colors.length] }} />}{entry.label}</span><strong>{number(entry.value)}{entry.id === "B01002_001E" ? " years" : entry.id === "B19013_001E" || entry.id === "B25077_001E" || entry.id === "B25064_001E" ? " USD" : ""}</strong>{topic.kind === "bar" && <div className="bar-track"><div style={{ width: `${entry.value / max * 100}%`, background: colors[index % colors.length] }} /></div>}</div>)}</div>
    {topic.extra?.some((id) => Number.isFinite(values[id])) && <div className="extra-values">{topic.extra.filter((id) => Number.isFinite(values[id])).map((id) => <div key={id}><span>{label(labels[id] ?? id)}</span><strong>{number(values[id])}{id === "B25077_001E" || id === "B25064_001E" ? " USD" : id === "B01002_001E" ? " years" : ""}</strong></div>)}</div>}
    {[...new Set([...topic.items, ...(topic.extra ?? [])].map((id) => id.startsWith("AGE_") ? "B01001" : id.split("_")[0]))].map((table) => <a key={table} className="source-link" href={`https://www2.census.gov/programs-surveys/acs/summary_file/2025/table-based-SF/data/1YRData/acsdt1y2025-${table.toLowerCase()}.dat`} target="_blank" rel="noreferrer">{table} source ↗</a>)}
  </div></details>;
}

export default function App() {
  const [current, setCurrent] = useState<Collection | null>(null);
  const [currentStates, setCurrentStates] = useState<Place[]>([]);
  const [manifest, setManifest] = useState<HistoryManifest | null>(null);
  const [flags, setFlags] = useState<Record<string, string>>({});
  const [demographics, setDemographics] = useState<Demographics | null>(null);
  const [countries, setCountries] = useState<Place[]>([]);
  const [states, setStates] = useState<Place[]>([]);
  const [year, setYear] = useState(2026), [displayYear, setDisplayYear] = useState<number | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [selection, setSelection] = useState<Selection>(null), [panelOpen, setPanelOpen] = useState(true);
  const [zoom, setZoom] = useState(1), [pan, setPan] = useState({ x: 0, y: 0 });
  const [query, setQuery] = useState(""), [showStates, setShowStates] = useState(true);
  const pointer = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const cache = useRef(new Map<number, Collection>());

  useEffect(() => {
    const base = import.meta.env.BASE_URL + "data/";
    Promise.all([
      fetch(base + "world.json").then((r) => { if (!r.ok) throw Error("Contemporary map unavailable"); return r.json(); }),
      fetch(base + "states.json?v=f4c5b9a9").then((r) => { if (!r.ok) throw Error("State map unavailable"); return r.json(); }),
      fetch(base + "history/manifest.json").then((r) => { if (!r.ok) throw Error("Historical index unavailable"); return r.json(); }),
      fetch(base + "flags-2026.json").then((r) => r.json()),
      fetch(base + "demographics-2025.json").then((r) => r.json()),
    ]).then(([world, regions, index, flagMap, census]) => { setCurrent(world); setCurrentStates(regions.features); setManifest(index); setFlags(flagMap); setDemographics(census); }).catch((cause) => { setError(String(cause)); setLoading(false); });
  }, []);

  const available = useMemo(() => [...(manifest?.snapshots.map((s) => s.year) ?? []), 2026].sort((a, b) => a - b), [manifest]);
  const targetYear = available.filter((candidate) => candidate <= year).at(-1) ?? null;
  useEffect(() => {
    if (!current || !manifest || targetYear === null) return;
    let cancelled = false;
    setLoading(true); setError("");
    const load = async () => {
      const map = targetYear === 2026 ? current : cache.current.get(targetYear) ?? await (async () => {
        const response = await fetch(`${import.meta.env.BASE_URL}data/history/${targetYear}.json`);
        if (!response.ok) throw Error(`Historical map ${targetYear} unavailable`);
        const snapshot = await response.json() as Collection;
        cache.current.set(targetYear, snapshot);
        return snapshot;
      })();
      if (cancelled) return;
      setCountries(map.features); setStates(targetYear === 2026 ? currentStates : []); setDisplayYear(targetYear);
      setSelection((old) => old && (old.kind === "country" ? map.features.some((f) => f.id === old.id) : targetYear === 2026 && currentStates.some((f) => f.id === old.id)) ? old : null);
      setLoading(false);
    };
    load().catch((cause) => { if (!cancelled) { setError(String(cause)); setLoading(false); } });
    return () => { cancelled = true; };
  }, [current, currentStates, manifest, targetYear]);

  const byCountry = useMemo(() => new Map(countries.map((f) => [f.id, f])), [countries]);
  const byState = useMemo(() => new Map(states.map((f) => [f.id, f])), [states]);
  const selectedRegion = selection?.kind === "region" ? byState.get(selection.id) : null;
  const selectedCountry = selection?.kind === "country" ? byCountry.get(selection.id) : selectedRegion ? byCountry.get(selectedRegion.properties.country ?? "") : null;
  const ownerName = selectedCountry?.properties.name ?? selectedRegion?.properties.countryName ?? "Unknown country";
  const owned = useMemo(() => states.filter((f) => f.properties.country === selectedCountry?.id), [states, selectedCountry]);
  const census = displayYear === 2026 && selectedRegion ? demographics?.regions[selectedRegion.id] : undefined;
  const topics = demographics?.topics.filter((topic) => census && (topic.kind === "pie" ? topic.items.every((id) => Number.isFinite(census[id])) : topic.items.some((id) => Number.isFinite(census[id])))) ?? [];
  const flagUrl = displayYear === 2026 && selectedCountry ? flags[selectedCountry.id] : undefined;
  const countryShapes = useMemo(() => countries.map((feature) => <path key={feature.id} d={geo(feature as any) ?? ""} fill={fill(feature.id)} className={`country ${selectedCountry?.id === feature.id ? "selected" : ""}`} onClick={() => { if (!pointer.current?.moved) { setSelection({ kind: "country", id: feature.id }); setPanelOpen(true); } }}><title>{feature.properties.name}</title></path>), [countries, selectedCountry?.id]);
  const stateShapes = useMemo(() => states.map((feature) => <path key={feature.id} d={geo(feature as any) ?? ""} fill={fill(feature.properties.country ?? "")} className={`state ${selectedRegion?.id === feature.id ? "selected" : ""}`} onClick={() => { if (!pointer.current?.moved) { setSelection({ kind: "region", id: feature.id }); setPanelOpen(true); } }}><title>{feature.properties.name} — {feature.properties.countryName}</title></path>), [states, selectedRegion?.id]);
  const results = useMemo(() => { const term = query.trim().toLowerCase(); if (term.length < 2) return []; return [...countries.filter((f) => f.properties.name.toLowerCase().includes(term)).map((f) => ({ kind: "country" as const, f })), ...states.filter((f) => `${f.properties.name} ${f.properties.countryName}`.toLowerCase().includes(term)).map((f) => ({ kind: "region" as const, f }))].slice(0, 12); }, [query, countries, states]);
  const select = (kind: "country" | "region", id: string) => { setSelection({ kind, id }); setPanelOpen(true); setQuery(""); };
  const focus = (feature: Place) => { const [[x0, y0], [x1, y1]] = geo.bounds(feature as any); if (![x0, y0, x1, y1].every(Number.isFinite)) return; const next = clamp(Math.min(WIDTH * .78 / Math.max(x1 - x0, 1), HEIGHT * .78 / Math.max(y1 - y0, 1)), 1, 12); setZoom(next); setPan({ x: WIDTH / 2 - (x0 + x1) / 2 * next, y: HEIGHT / 2 - (y0 + y1) / 2 * next }); };
  const changeZoom = (next: number, x = WIDTH / 2, y = HEIGHT / 2) => { const value = clamp(next, 1, 12), ratio = value / zoom; setPan((old) => ({ x: x - (x - old.x) * ratio, y: y - (y - old.y) * ratio })); setZoom(value); };
  const onWheel = (event: React.WheelEvent<SVGSVGElement>) => { event.preventDefault(); const rect = event.currentTarget.getBoundingClientRect(); changeZoom(zoom * (event.deltaY < 0 ? 1.18 : 1 / 1.18), (event.clientX - rect.left) / rect.width * WIDTH, (event.clientY - rect.top) / rect.height * HEIGHT); };
  const actualLabel = displayYear === 2026 ? "2026 contemporary atlas · boundaries retrieved 2026-10-16" : manifest?.snapshots.find((s) => s.year === displayYear)?.label;

  return <main className="atlas"><header className="topbar"><div><span className="eyebrow">WORLD ATLAS</span><h1>Explore the world</h1></div><div className="topnote">Countries, territories and subdivisions through time</div></header>
    <div className="timeline"><label htmlFor="year">Selected year <strong>{year}</strong></label><input id="year" type="range" min="1900" max="2026" value={year} onChange={(event) => setYear(+event.target.value)} /><div className="snapshot-label" role="status">Showing: {loading ? "Loading snapshot…" : targetYear === null ? "No earlier snapshot available" : `${actualLabel}${displayYear !== year ? ` · latest available at or before ${year}` : ""}`}</div></div>
    <div className="workspace"><aside className={`sidebar ${panelOpen ? "open" : "closed"}`}><div className="panel-head"><label htmlFor="place-search">Find a place</label><button className="close-panel" onClick={() => setPanelOpen(false)} aria-label="Close details">×</button></div><input id="place-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Country or province…" />
      {query.trim().length >= 2 && <div className="results" aria-label="Search results">{results.length ? results.map(({kind,f}) => <button key={`${kind}-${f.id}`} onClick={() => select(kind, f.id)}><strong>{f.properties.name}</strong><small>{kind === "region" ? f.properties.countryName : "Country or territory"}</small></button>) : <p>No matching places in this snapshot</p>}</div>}
      <div className="divider" />
      {selection && (selectedCountry || selectedRegion) ? <section className="selection"><span className="eyebrow">{selectedRegion ? "PROVINCE / STATE" : "COUNTRY / TERRITORY"} · {displayYear}</span><div className="identity">{selectedCountry && <Flag key={flagUrl ?? "none"} url={flagUrl} name={ownerName} />}<h2>{selectedRegion?.properties.name ?? selectedCountry?.properties.name}</h2></div>
        {selectedRegion ? <><p className="parent">Country: <button onClick={() => selectedCountry && select("country", selectedCountry.id)}>{ownerName}</button></p>{census && Object.keys(census).length ? <><div className="key-figures">{[["Population", "B01003_001E"], ["Median age", "B01002_001E"], ["Households", "B11001_001E"], ["Median household income", "B19013_001E"]].filter(([,id]) => Number.isFinite(census[id])).map(([title,id]) => <div key={id}><small>{title}</small><strong>{number(census[id])}{id === "B19013_001E" ? " USD" : id === "B01002_001E" ? " years" : ""}</strong></div>)}</div><p className="data-date">2025 ACS 1-year estimate · U.S. state geography</p>{topics.map((topic) => <TopicChart key={topic.id} topic={topic} values={census} labels={demographics!.labels} />)}<p className="census-notice">{demographics?.notice}</p></> : <p className="unavailable">Demographic data unavailable for this province and snapshot.</p>}</> : <><p>{selectedCountry?.properties.partOf && selectedCountry.properties.partOf !== selectedCountry.properties.name ? `Part of ${selectedCountry.properties.partOf}` : `${owned.length} mapped subdivisions`}</p><button className="primary" onClick={() => selectedCountry && focus(selectedCountry)}>Zoom to country</button>{owned.length > 0 && <><h3>Subdivisions</h3><div className="region-list">{owned.map((f) => <button key={f.id} onClick={() => select("region", f.id)}>{f.properties.name}</button>)}</div></>}</>}
      </section> : <section className="selection empty"><span className="eyebrow">GET STARTED</span><h2>Choose a place</h2><p>Click a country or search this snapshot. Zoom in to inspect available subdivisions.</p></section>}
      <div className="source">Historical boundaries: <a href="https://github.com/aourednik/historical-basemaps" target="_blank" rel="noreferrer">historical-basemaps</a> (GPL-3.0). Contemporary boundaries: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> (public domain). Historical years are approximate source snapshots; gaps and disputed boundaries remain.</div>
    </aside><div className="map-area">{selection && !panelOpen && <button className="reopen" onClick={() => setPanelOpen(true)}>Show details</button>}{error ? <div className="map-message" role="alert">{error}</div> : !countries.length ? <div className="map-message" role="status">Loading world map…</div> : <svg className="map-svg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`Interactive world map showing ${actualLabel}`} onWheel={onWheel} onPointerDown={(event) => { pointer.current = { x: event.clientX, y: event.clientY, px: pan.x, py: pan.y, moved: false }; }} onPointerMove={(event) => { if (!pointer.current) return; const rect = event.currentTarget.getBoundingClientRect(); const dx = (event.clientX - pointer.current.x) / rect.width * WIDTH, dy = (event.clientY - pointer.current.y) / rect.height * HEIGHT; if (Math.abs(dx) + Math.abs(dy) > 3) pointer.current.moved = true; setPan({ x: pointer.current.px + dx, y: pointer.current.py + dy }); }} onPointerUp={() => { setTimeout(() => { pointer.current = null; }, 0); }} onPointerLeave={() => { pointer.current = null; }}><rect width={WIDTH} height={HEIGHT} className="ocean" /><g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>{countryShapes}{showStates && zoom >= 1.8 && stateShapes}</g></svg>}
      <div className="map-controls"><button aria-label="Zoom in" onClick={() => changeZoom(zoom * 1.5)}>+</button><button aria-label="Zoom out" onClick={() => changeZoom(zoom / 1.5)}>−</button><button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>Reset view</button></div><label className="layer-toggle"><input type="checkbox" checked={showStates} disabled={!states.length} onChange={(event) => setShowStates(event.target.checked)} /> Subdivision borders</label><div className="map-hint">Drag to pan · Scroll to zoom · Select a place</div>
    </div></div></main>;
}
