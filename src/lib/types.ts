// ---------------------------------------------------------------------------
// ALDAK Tecnologia — Drive Test TETRA (rede DAMM)
// Modelos de dados (baseados no DAMM TetraFlex 8.10 — TETRA)
// ---------------------------------------------------------------------------

export type TestType = "DL" | "UL" | "DL_UL";

export type TestResult = "APROVADO" | "ATENCAO" | "CRITICO";

export type Quality =
  | "excellent"
  | "good"
  | "fair"
  | "critical"
  | "nocoverage"
  | "unknown";

export type UlMethod = "PTT" | "SDS" | "BS_REPORT";

export interface GpsPoint {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface DlData {
  /** Nível de sinal recebido do downlink, em dBm */
  rssiDbm?: number;
  /** Taxa de erro de bits (BER Class A/B/C aplicada), em % */
  berPercent?: number;
  /** Qualidade de áudio percebida (escala MOS 1-5) */
  mos?: number;
  /** Tempo de estabelecimento da chamada, em segundos */
  callSetupSec?: number;
}

export interface UlData {
  /** Método de verificação do uplink em campo */
  method: UlMethod;
  /** RSSI do uplink reportado pela estação-base (quando disponível) */
  rssiDbm?: number;
  /** Latência SDS round-trip (método SDS), em ms */
  latencyMs?: number;
  /** Chamada PTT ou SDS completou com sucesso? */
  success?: boolean;
}

export interface TestRecord {
  id: string;
  createdAt: string; // ISO 8601
  operator: string;
  type: TestType;
  areaId: string;
  stationId: string;
  radioIssi: string;
  gps?: GpsPoint;
  /** Origem das coordenadas: GPS do aparelho coletor ("device") ou digitada manualmente ("manual") */
  gpsSource?: "device" | "manual";
  dl?: DlData;
  ul?: UlData;
  result: TestResult;
  /** Teste de simulação/treino — fica fora do painel, do mapa e do relatório do cliente */
  simulated?: boolean;
  notes?: string;
}

export interface Station {
  id: string;
  name: string;
  carrierMHz?: number;
  location?: string;
  /** Latitude da ERB (WGS84, graus decimais) — usada para plotar a torre no mapa */
  lat?: number;
  /** Longitude da ERB (WGS84, graus decimais) */
  lng?: number;
  /** Faixa de RX (uplink, móvel→base) ajustada na ERB — ex.: "380–385 MHz" */
  freqRx?: string;
  /** Faixa de TX (downlink, base→móvel) ajustada na ERB — ex.: "390–395 MHz" */
  freqTx?: string;
}

export interface Radio {
  issi: string;
  model?: string;
  holder?: string; // setor / responsável
}

export interface Area {
  id: string;
  name: string;
}

export interface Thresholds {
  /** RSSI considerado excelente (>=), dBm */
  rssiExcellent: number;
  /** RSSI mínimo para qualidade "bom" (>=), dBm */
  rssiGood: number;
  /** RSSI mínimo operacional (>=), dBm */
  rssiMin: number;
  /** Abaixo deste valor considera-se sem cobertura, dBm */
  rssiNoCoverage: number;
  /** BER <= valor = bom, % */
  berGood: number;
  /** BER <= valor = regular, % (acima = crítico) */
  berMax: number;
  /** MOS >= valor = bom */
  mosGood: number;
  /** MOS >= valor = regular (abaixo = crítico) */
  mosMin: number;
  /** Latência SDS round-trip <= valor = bom, ms */
  sdsLatencyGoodMs: number;
  /** Latência SDS <= valor = regular (acima = crítico), ms */
  sdsLatencyMaxMs: number;
}

export interface AppMeta {
  companyName: string;
  clientName: string;
  projectName: string;
}

/** Preferências de privacidade (LGPD) — viajam junto com o backup. */
export interface PrivacySettings {
  /** Mascarar nomes de operadores nas exportações (ex.: "João S.") */
  maskOperators: boolean;
}

export interface AppData {
  tests: TestRecord[];
  stations: Station[];
  radios: Radio[];
  areas: Area[];
  operators: string[];
  thresholds: Thresholds;
  meta: AppMeta;
  privacy: PrivacySettings;
}
