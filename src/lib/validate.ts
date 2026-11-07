// ---------------------------------------------------------------------------
// Sanitização de dados importados (backup JSON).
//
// Motivo: um arquivo de backup é entrada NÃO CONFIÁVEL. Sem validação, um
// JSON adulterado (ou apenas incompleto) quebra a tela de Histórico, o Mapa
// e a exportação de relatório — e, no caso de `importData`, substitui a
// base local sem confirmação.
//
// Regras:
//   • Cada registro é validado campo a campo; o que não passar é DESCARTADO
//     (e contado), nunca aplicado parcialmente.
//   • Números passam por Number.isFinite (NaN/Infinity são rejeitados).
//   • Strings são limitadas em tamanho para travar o crescimento do storage.
//   • Limiares são validados em faixa E em ordem (rssiExcellent > rssiGood >
//     rssiMin > rssiNoCoverage).
// ---------------------------------------------------------------------------

import type {
  AppData,
  AppMeta,
  Area,
  PrivacySettings,
  Radio,
  Station,
  TestRecord,
  TestResult,
  TestType,
  Thresholds,
  UlMethod,
} from "./types";

const MAX_TEXT = 400;
const MAX_NOTES = 2000;

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const str = (v: unknown, max = MAX_TEXT): string | undefined =>
  typeof v === "string" ? v.slice(0, max) : undefined;

const finite = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;

const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined =>
  typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : undefined;

/** Converte texto em número aceitando vírgula decimal (pt-BR).
 *
 *  Campo VAZIO → undefined (não informado), e não 0. `Number("")` devolve 0,
 *  o que transformava "sem valor" em "BER 0 %" (aprovado perfeito) e
 *  "latência 0 ms" — leitura silenciosamente errada na folha de campo. */
export function parseNum(v: unknown): number | undefined {
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  if (!t) return undefined;
  const n = Number(t.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

export function sanitizeTest(raw: unknown): TestRecord | null {
  if (!isObj(raw)) return null;

  const id = str(raw.id, 80);
  const createdAt = str(raw.createdAt, 40);
  const operator = str(raw.operator, MAX_TEXT);
  const radioIssi = str(raw.radioIssi, 40);
  if (!id || !createdAt || !operator || !radioIssi) return null;

  // createdAt precisa ser uma data ISO utilizável (ordenações e filtros usam).
  if (Number.isNaN(Date.parse(createdAt))) return null;

  const type = oneOf<TestType>(raw.type, ["DL", "UL", "DL_UL"]);
  const result = oneOf<TestResult>(raw.result, ["APROVADO", "ATENCAO", "CRITICO"]);
  if (!type || !result) return null;

  const areaId = str(raw.areaId, 80);
  const stationId = str(raw.stationId, 80);
  if (!areaId || !stationId) return null;

  const rec: TestRecord = {
    id,
    createdAt,
    operator,
    type,
    areaId,
    stationId,
    radioIssi,
    result,
  };

  if (isObj(raw.gps)) {
    const lat = finite(raw.gps.lat);
    const lng = finite(raw.gps.lng);
    if (lat !== undefined && lng !== undefined && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      rec.gps = { lat, lng, accuracy: finite(raw.gps.accuracy) };
      const src = oneOf<"device" | "manual">(raw.gpsSource, ["device", "manual"]);
      if (src) rec.gpsSource = src;
    }
  }

  if (isObj(raw.dl)) {
    const dl: NonNullable<TestRecord["dl"]> = {};
    const rssi = finite(raw.dl.rssiDbm);
    const ber = finite(raw.dl.berPercent);
    const mos = finite(raw.dl.mos);
    const setup = finite(raw.dl.callSetupSec);
    if (rssi !== undefined) dl.rssiDbm = rssi;
    if (ber !== undefined) dl.berPercent = ber;
    if (mos !== undefined) dl.mos = mos;
    if (setup !== undefined) dl.callSetupSec = setup;
    if (Object.keys(dl).length) rec.dl = dl;
  }

  if (isObj(raw.ul)) {
    const method = oneOf<UlMethod>(raw.ul.method, ["PTT", "SDS", "BS_REPORT"]);
    if (method) {
      const ul: NonNullable<TestRecord["ul"]> = { method };
      const rssi = finite(raw.ul.rssiDbm);
      const lat = finite(raw.ul.latencyMs);
      if (rssi !== undefined) ul.rssiDbm = rssi;
      if (lat !== undefined) ul.latencyMs = lat;
      if (typeof raw.ul.success === "boolean") ul.success = raw.ul.success;
      rec.ul = ul;
    }
  }

  if (typeof raw.simulated === "boolean") rec.simulated = raw.simulated;
  const notes = str(raw.notes, MAX_NOTES);
  if (notes !== undefined) rec.notes = notes;

  return rec;
}

export function sanitizeStation(raw: unknown): Station | null {
  if (!isObj(raw)) return null;
  const id = str(raw.id, 80);
  const name = str(raw.name, MAX_TEXT);
  if (!id || !name) return null;
  const st: Station = { id, name };
  const carrier = finite(raw.carrierMHz);
  const lat = finite(raw.lat);
  const lng = finite(raw.lng);
  if (carrier !== undefined) st.carrierMHz = carrier;
  if (lat !== undefined && Math.abs(lat) <= 90) st.lat = lat;
  if (lng !== undefined && Math.abs(lng) <= 180) st.lng = lng;
  const loc = str(raw.location, MAX_TEXT);
  if (loc !== undefined) st.location = loc;
  const rx = str(raw.freqRx, 60);
  const tx = str(raw.freqTx, 60);
  if (rx !== undefined) st.freqRx = rx;
  if (tx !== undefined) st.freqTx = tx;
  return st;
}

export function sanitizeArea(raw: unknown): Area | null {
  if (!isObj(raw)) return null;
  const id = str(raw.id, 80);
  const name = str(raw.name, MAX_TEXT);
  return id && name ? { id, name } : null;
}

export function sanitizeRadio(raw: unknown): Radio | null {
  if (!isObj(raw)) return null;
  const issi = str(raw.issi, 40);
  if (!issi) return null;
  const r: Radio = { issi };
  const model = str(raw.model, MAX_TEXT);
  const holder = str(raw.holder, MAX_TEXT);
  if (model !== undefined) r.model = model;
  if (holder !== undefined) r.holder = holder;
  return r;
}

/** Limiares: exige número finito, faixa plausível e ORDEM decrescente de RSSI. */
export function sanitizeThresholds(
  raw: unknown,
  base: Thresholds
): { value: Thresholds; changed: boolean } {
  if (!isObj(raw)) return { value: base, changed: false };
  const out: Thresholds = { ...base };
  const keys = Object.keys(base) as (keyof Thresholds)[];
  for (const k of keys) {
    const v = finite(raw[k]);
    if (v !== undefined) out[k] = v;
  }
  // Ordem obrigatória: excelente > bom > mínimo > sem cobertura (em dBm).
  const ordered =
    out.rssiExcellent > out.rssiGood &&
    out.rssiGood > out.rssiMin &&
    out.rssiMin > out.rssiNoCoverage &&
    out.rssiExcellent <= 0 &&
    out.rssiNoCoverage >= -140;
  if (!ordered) return { value: base, changed: false };
  const changed = keys.some((k) => out[k] !== base[k]);
  return { value: out, changed };
}

export function sanitizeMeta(raw: unknown, base: AppMeta): AppMeta {
  if (!isObj(raw)) return base;
  return {
    companyName: str(raw.companyName, MAX_TEXT) ?? base.companyName,
    clientName: str(raw.clientName, MAX_TEXT) ?? base.clientName,
    projectName: str(raw.projectName, MAX_TEXT) ?? base.projectName,
  };
}

export function sanitizePrivacy(raw: unknown, base: PrivacySettings): PrivacySettings {
  if (!isObj(raw)) return base;
  return {
    maskOperators: typeof raw.maskOperators === "boolean" ? raw.maskOperators : base.maskOperators,
  };
}

export interface SanitizeResult {
  data: Partial<AppData>;
  /** Total de registros descartados por invalidez. */
  rejected: number;
  /** Quantidade de cada tipo aceito (para o resumo na UI). */
  accepted: { tests: number; stations: number; areas: number; radios: number; operators: number };
}

/** Valida um backup inteiro. Nada inválido é aplicado. */
export function sanitizeAppData(raw: unknown, base: {
  thresholds: Thresholds;
  meta: AppMeta;
  privacy: PrivacySettings;
}): SanitizeResult {
  const data: Partial<AppData> = {};
  let rejected = 0;

  // `raw` chega de JSON.parse — pode ser qualquer coisa. Narrowing para
  // Record<string, unknown> antes de tocar em qualquer propriedade.
  const src: Record<string, unknown> = isObj(raw) ? raw : {};

  const rawTests = src.tests;
  if (Array.isArray(rawTests)) {
    const tests: TestRecord[] = [];
    for (const t of rawTests) {
      const ok = sanitizeTest(t);
      if (ok) tests.push(ok);
      else rejected++;
    }
    data.tests = tests;
  }
  const rawStations = src.stations;
  if (Array.isArray(rawStations)) {
    const stations: Station[] = [];
    for (const s of rawStations) {
      const ok = sanitizeStation(s);
      if (ok) stations.push(ok);
      else rejected++;
    }
    data.stations = stations;
  }
  const rawAreas = src.areas;
  if (Array.isArray(rawAreas)) {
    const areas: Area[] = [];
    for (const a of rawAreas) {
      const ok = sanitizeArea(a);
      if (ok) areas.push(ok);
      else rejected++;
    }
    data.areas = areas;
  }
  const rawRadios = src.radios;
  if (Array.isArray(rawRadios)) {
    const radios: Radio[] = [];
    for (const r of rawRadios) {
      const ok = sanitizeRadio(r);
      if (ok) radios.push(ok);
      else rejected++;
    }
    data.radios = radios;
  }
  const rawOperators = src.operators;
  if (Array.isArray(rawOperators)) {
    const operators: string[] = [];
    for (const o of rawOperators) {
      const s = str(o, MAX_TEXT);
      if (s) operators.push(s);
      else rejected++;
    }
    data.operators = operators;
  }

  const th = sanitizeThresholds(src.thresholds, base.thresholds);
  data.thresholds = th.value;
  data.meta = sanitizeMeta(src.meta, base.meta);
  data.privacy = sanitizePrivacy(src.privacy, base.privacy);

  return {
    data,
    rejected,
    accepted: {
      tests: data.tests?.length ?? 0,
      stations: data.stations?.length ?? 0,
      areas: data.areas?.length ?? 0,
      radios: data.radios?.length ?? 0,
      operators: data.operators?.length ?? 0,
    },
  };
}
