"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { v4 as uuidv4 } from "uuid";
import type {
  AppData,
  AppMeta,
  Area,
  PrivacySettings,
  Radio,
  Station,
  TestRecord,
  Thresholds,
} from "./types";
import { DEFAULT_THRESHOLDS, evaluateTest } from "./evaluation";
import { sanitizeAppData } from "./validate";

const DEFAULT_META: AppMeta = {
  companyName: "ALDAK Tecnologia",
  clientName: "",
  projectName: "Verificacao de Cobertura TETRA (Drive Test)",
};

const DEFAULT_PRIVACY: PrivacySettings = { maskOperators: true };

/**
 * Topologia da operacao (ERBs, areas, radios, operadores) e DADO DO CLIENTE.
 *
 * Por isso ela NAO vem pre-preenchida: cada operacao cadastra a sua em
 * Configuracoes > Estacoes / Areas, importa um backup .json, ou carrega as
 * ERBs de um KML no Mapa de Cobertura. Como o app guarda tudo no aparelho,
 * a topologia ja fica persistida no localStorage do dispositivo.
 *
 * Deixar estes padroes vazios e o que mantem o repositorio publico sem
 * expor a localizacao das torres de uma rede real.
 */
const DEFAULT_STATIONS: Station[] = [];

const OLD_STATION_IDS = new Set(["st-bs01", "st-bs02", "st-bs03"]);

const DEFAULT_AREAS: Area[] = [];

/**
 * Estacoes e areas de DEMONSTRACAO. Sao usadas apenas pelo botao
 * "Carregar exemplo" quando o app ainda nao tem topologia cadastrada.
 * Nao tem relacao com nenhuma rede real.
 */
const DEMO_STATIONS: Station[] = [
  { id: "demo-erb-01", name: "ERB DEMO 01", lat: -15.7939, lng: -47.8828, location: "Area de demonstracao" },
  { id: "demo-erb-02", name: "ERB DEMO 02", lat: -15.8069, lng: -47.8939, location: "Area de demonstracao" },
  { id: "demo-erb-03", name: "ERB DEMO 03", lat: -15.7801, lng: -47.9022, location: "Area de demonstracao" },
  { id: "demo-erb-04", name: "ERB DEMO 04", lat: -15.8183, lng: -47.8706, location: "Area de demonstracao" },
  { id: "demo-erb-05", name: "ERB DEMO 05", lat: -15.7655, lng: -47.9161, location: "Area de demonstracao" },
];

const DEMO_AREAS: Area[] = [
  { id: "demo-area-01", name: "Area de demonstracao 1" },
  { id: "demo-area-02", name: "Area de demonstracao 2" },
  { id: "demo-area-03", name: "Area de demonstracao 3" },
  { id: "demo-area-04", name: "Area de demonstracao 4" },
  { id: "demo-area-05", name: "Area de demonstracao 5" },
];

/** Estacao com coordenada definida — a unica que pode ancorar pontos no mapa. */
type GeoStation = Station & { lat: number; lng: number };

const hasCoords = (s: Station): s is GeoStation =>
  typeof s.lat === "number" && typeof s.lng === "number";

interface AppState extends AppData {
  addTest: (t: Omit<TestRecord, "id">) => void;
  updateTest: (id: string, patch: Partial<TestRecord>) => void;
  deleteTest: (id: string) => void;
  addStation: (s: Omit<Station, "id">) => string;
  updateStation: (id: string, patch: Partial<Station>) => void;
  deleteStation: (id: string) => void;
  addRadio: (r: Radio) => void;
  deleteRadio: (issi: string) => void;
  addArea: (name: string) => string;
  deleteArea: (id: string) => void;
  addOperator: (name: string) => void;
  deleteOperator: (name: string) => void;
  setThresholds: (t: Partial<Thresholds>) => void;
  setMeta: (m: Partial<AppMeta>) => void;
  setPrivacy: (p: Partial<PrivacySettings>) => void;
  /** Importa um backup validado. Retorna o que foi aceito e o que foi descartado. */
  importData: (data: Partial<AppData>) => ImportSummary;
  clearTests: () => void;
  resetAll: () => void;
  /** Carrega dados de demonstração SEM apagar a coleta real. */
  loadSampleData: () => void;
}

export interface ImportSummary {
  imported: number;
  rejected: number;
  tests: number;
  stations: number;
  areas: number;
  radios: number;
  operators: number;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      tests: [],
      stations: DEFAULT_STATIONS,
      radios: [],
      areas: DEFAULT_AREAS,
      operators: [],
      thresholds: DEFAULT_THRESHOLDS,
      meta: DEFAULT_META,
      privacy: DEFAULT_PRIVACY,

      addTest: (t) => set((s) => ({ tests: [{ ...t, id: uuidv4() }, ...s.tests] })),
      updateTest: (id, patch) =>
        set((s) => ({
          tests: s.tests.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),
      deleteTest: (id) =>
        set((s) => ({ tests: s.tests.filter((x) => x.id !== id) })),

      addStation: (st) => {
        const id = uuidv4();
        set((s) => ({ stations: [...s.stations, { ...st, id }] }));
        return id;
      },
      updateStation: (id, patch) =>
        set((s) => ({
          stations: s.stations.map((x) => (x.id === id ? { ...x, ...patch } : x)),
        })),
      deleteStation: (id) =>
        set((s) => ({ stations: s.stations.filter((x) => x.id !== id) })),

      addRadio: (r) =>
        set((s) => ({
          radios: s.radios.some((x) => x.issi === r.issi) ? s.radios : [...s.radios, r],
        })),
      deleteRadio: (issi) =>
        set((s) => ({ radios: s.radios.filter((x) => x.issi !== issi) })),

      addArea: (name) => {
        const existing = get().areas.find(
          (a) => a.name.toLowerCase() === name.toLowerCase()
        );
        if (existing) return existing.id;
        const id = uuidv4();
        set((s) => ({ areas: [...s.areas, { id, name }] }));
        return id;
      },
      deleteArea: (id) => set((s) => ({ areas: s.areas.filter((a) => a.id !== id) })),

      addOperator: (name) =>
        set((s) => ({
          operators: s.operators.includes(name) ? s.operators : [...s.operators, name],
        })),
      deleteOperator: (name) =>
        set((s) => ({ operators: s.operators.filter((o) => o !== name) })),

      setThresholds: (t) =>
        set((s) => ({ thresholds: { ...s.thresholds, ...t } })),
      setMeta: (m) => set((s) => ({ meta: { ...s.meta, ...m } })),
      setPrivacy: (p) => set((s) => ({ privacy: { ...s.privacy, ...p } })),

      // Importação de backup: o arquivo é entrada externa, então cada registro
      // é validado antes de substituir a base local. Registros inválidos são
      // descartados (e contados) — nunca applied pela metade.
      importData: (data) => {
        const s = get();
        const res = sanitizeAppData(data, {
          thresholds: s.thresholds,
          meta: s.meta,
          privacy: s.privacy,
        });
        const d = res.data;
        set({
          tests: Array.isArray(d.tests) ? d.tests : s.tests,
          stations: Array.isArray(d.stations) ? d.stations : s.stations,
          radios: Array.isArray(d.radios) ? d.radios : s.radios,
          areas: Array.isArray(d.areas) ? d.areas : s.areas,
          operators: Array.isArray(d.operators) ? d.operators : s.operators,
          thresholds: d.thresholds ?? s.thresholds,
          meta: d.meta ?? s.meta,
          privacy: d.privacy ?? s.privacy,
        });
        return {
          imported: res.accepted.tests + res.accepted.stations + res.accepted.areas +
            res.accepted.radios + res.accepted.operators,
          rejected: res.rejected,
          tests: res.accepted.tests,
          stations: res.accepted.stations,
          areas: res.accepted.areas,
          radios: res.accepted.radios,
          operators: res.accepted.operators,
        };
      },

      clearTests: () => set({ tests: [] }),
      // "Restaurar ao padrao" NAO apaga a topologia cadastrada: estacoes e
      // areas sao dado operacional do usuario e nao existe mais um default
      // versionado para restaurar. Para recomecar do zero, apague-as em
      // Configuracoes > Estacoes / Areas, ou importe outro backup.
      resetAll: () =>
        set({
          tests: [],
          radios: [],
          operators: [],
          thresholds: DEFAULT_THRESHOLDS,
          meta: DEFAULT_META,
          privacy: DEFAULT_PRIVACY,
        }),

      loadSampleData: () => {
        const current = get();
        // Sem topologia cadastrada (ou sem nenhuma estacao georreferenciada),
        // semeia o conjunto de DEMONSTRACAO para que a amostra ainda tenha
        // onde se apoiar. Havendo topologia, a amostra nasce das estacoes do
        // proprio usuario.
        const needStations =
          current.stations.length === 0 || !current.stations.some(hasCoords);
        const needAreas = current.areas.length === 0;
        const st = needStations ? DEMO_STATIONS : current.stations;
        const ar = needAreas ? DEMO_AREAS : current.areas;
        const geoStations = st.filter(hasCoords);
        const sample: TestRecord[] = [];
        const base = Date.now();
        const rssiSets = [
          [-92, -88, -97, -84, -90],
          [-68, -72, -70, -65],
          [-81, -79, -86],
          [-76, -74],
          [-62, -58],
        ];
        const berSets = [
          [0.4, 0.9, 1.8, 0.6, 1.2],
          [0.1, 0.2, 0.3, 0.1],
          [0.5, 0.7, 1.1],
          [0.3, 0.4],
          [0.1, 0.1],
        ];
        // Cenarios derivados das proprias estacoes: funciona com qualquer
        // topologia cadastrada, sem coordenada fixa no codigo.
        const scenarios = geoStations.slice(0, 5).map((station, i) => ({
          area: ar[i % ar.length]?.id ?? ar[0].id,
          station: station.id,
          center: [station.lat, station.lng] as const,
          rssi: rssiSets[i % rssiSets.length],
          ber: berSets[i % berSets.length],
        }));
        if (!scenarios.length) return;
        let k = 0;
        for (const sc of scenarios) {
          sc.rssi.forEach((rssi, i) => {
            const dl = {
              rssiDbm: rssi,
              berPercent: sc.ber[i % sc.ber.length],
              mos: rssi < -90 ? 3.2 : 4.5,
            };
            const ul: TestRecord["ul"] =
              k % 3 === 0
                ? { method: "SDS", latencyMs: rssi < -90 ? 4200 : 1200, success: true }
                : undefined;
            const jLat = ((Math.sin(k * 12.9898 + i * 3.7) + 1) / 2 - 0.5) * 0.007;
            const jLng = ((Math.sin(k * 78.233 + i * 5.1) + 1) / 2 - 0.5) * 0.007;
            const acc = Math.round(8 + ((Math.sin(k * 4.4 + 1.3) + 1) / 2) * 18);
            sample.push({
              id: uuidv4(),
              createdAt: new Date(base - k * 3600_000 * 3).toISOString(),
              operator: "Equipe de Campo",
              type: ul ? "DL_UL" : "DL",
              areaId: sc.area ?? ar[0].id,
              stationId: sc.station ?? st[0].id,
              radioIssi: `${100200 + (k % 6) * 10}`,
              gps: {
                lat: Math.round((sc.center[0] + jLat) * 1e6) / 1e6,
                lng: Math.round((sc.center[1] + jLng) * 1e6) / 1e6,
                accuracy: acc,
              },
              dl,
              ul,
              notes: rssi < -90 ? "Sinal degradado - verificar cobertura no ponto." : undefined,
              result: evaluateTest(dl, ul, get().thresholds),
              // Amostra = treino. Fica marcada como simulação para NÃO entrar no
              // painel, no mapa nem no relatório do cliente — e nunca substitui
              // a coleta real do operador.
              simulated: true,
            });
            k++;
          });
        }
        // Mescla: a amostra entra no topo, a coleta real é PRESERVADA.
        // As estacoes/areas de DEMONSTRACAO só sao semeadas quando faltavam.
        set((s) => ({
          tests: [...sample, ...s.tests],
          stations: needStations ? [...DEMO_STATIONS, ...s.stations] : s.stations,
          areas: needAreas ? [...DEMO_AREAS, ...s.areas] : s.areas,
        }));
      },
    }),
    {
      name: "aldak-tetra-fieldtest-v1",
      version: 3,
      storage: createJSONStorage(() => localStorage),
      migrate: (persisted, version) => {
        const s = persisted as AppState;
        const name = s?.meta?.companyName;
        if (name && (name.includes("ex-Alcon") || name === "ALDAK Engenharia")) {
          s.meta.companyName = "ALDAK Tecnologia";
        }
        if (Array.isArray(s?.stations) && s.stations.some((x) => OLD_STATION_IDS.has(x.id))) {
          const userStations = s.stations.filter((x) => !OLD_STATION_IDS.has(x.id));
          s.stations = [...DEFAULT_STATIONS, ...userStations];
          const keep = new Set(s.stations.map((x) => x.id));
          if (Array.isArray(s.tests)) {
            s.tests = s.tests.filter((t) => keep.has(t.stationId));
          }
        }
        return s;
      },
    }
  )
);