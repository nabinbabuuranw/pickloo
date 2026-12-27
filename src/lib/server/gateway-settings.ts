import { GATEWAYS, GATEWAY_LABELS, gatewayConfigs, type GatewayId } from "@/lib/payments";
import { query } from "./db";

/** Admin payment-gateway toggles. A gateway is visible at checkout only
 * when its env pair is configured AND the owner toggled it on here.
 * Default: all off. Status exposes booleans + missing env NAMES only —
 * never values. */
export const GATEWAY_ENV_NAMES: Record<GatewayId, string[]> = {
  esewa: ["ESEWA_MERCHANT_CODE", "ESEWA_SECRET", "ESEWA_ENV"],
  khalti: ["KHALTI_PUBLIC_KEY", "KHALTI_SECRET_KEY", "KHALTI_ENV"],
  fonepay: ["FONEPAY_MERCHANT_CODE", "FONEPAY_SECRET", "FONEPAY_ENV", "FONEPAY_USERNAME", "FONEPAY_PASSWORD"],
};
const REQUIRED: Record<GatewayId, string[]> = {
  esewa: ["ESEWA_MERCHANT_CODE", "ESEWA_SECRET"],
  khalti: ["KHALTI_PUBLIC_KEY", "KHALTI_SECRET_KEY"],
  fonepay: ["FONEPAY_MERCHANT_CODE", "FONEPAY_SECRET"],
};
export type GatewayToggles = Partial<Record<GatewayId, boolean>>;
export interface GatewayStatus {
  gateway: GatewayId; label: string; configured: boolean;
  environment: "sandbox" | "production"; enabled: boolean; visible: boolean;
  missingEnvNames: string[]; envNames: string[]; warnings: string[];
}
export function gatewayStatus(
  env: Record<string, string | undefined>, toggles: GatewayToggles,
): GatewayStatus[] {
  const configs = gatewayConfigs(env);
  return GATEWAYS.map((g) => {
    const c = configs[g];
    const missing = REQUIRED[g].filter((n) => !(env[n] ?? "").trim());
    const warnings: string[] = [];
    if (!c.configured) warnings.push("Merchant credentials not set in Vercel env — checkout keeps showing Coming soon.");
    if (c.configured && c.environment === "sandbox") warnings.push("Sandbox environment — test payments only, no real money.");
    if (g === "fonepay" && c.configured && (!c.username || !c.password))
      warnings.push("FONEPAY_USERNAME/PASSWORD missing — status verification fails closed, orders never mark paid.");
    const enabled = toggles[g] === true;
    return {
      gateway: g, label: GATEWAY_LABELS[g], configured: c.configured,
      environment: c.environment, enabled, visible: c.configured && enabled,
      missingEnvNames: missing, envNames: GATEWAY_ENV_NAMES[g], warnings,
    };
  });
}
export function enabledFromStatus(status: GatewayStatus[]): GatewayId[] {
  return status.filter((s) => s.visible).map((s) => s.gateway);
}
export async function getGatewayToggles(): Promise<GatewayToggles> {
  try {
    const rows = await query("SELECT payment_gateways FROM store_settings WHERE id = 1");
    const v = rows[0]?.payment_gateways;
    return v && typeof v === "object" ? (v as GatewayToggles) : {};
  } catch { return {}; }
}
export async function getGatewayStatus(): Promise<GatewayStatus[]> {
  return gatewayStatus(process.env, await getGatewayToggles());
}
/** Configured AND toggled on — the only list checkout may offer. */
export async function enabledGatewayNames(): Promise<GatewayId[]> {
  return enabledFromStatus(await getGatewayStatus());
}
export async function setGatewayToggle(
  gateway: GatewayId, enabled: boolean,
): Promise<{ ok: true; status: GatewayStatus[] } | { ok: false; error: string }> {
  const current = gatewayStatus(process.env, await getGatewayToggles())
    .find((s) => s.gateway === gateway);
  if (enabled && !current?.configured)
    return { ok: false, error: `${GATEWAY_LABELS[gateway]} is not configured — set ${current?.missingEnvNames.join(", ")} in Vercel first.` };
  await query(
    `INSERT INTO store_settings (id, payment_gateways) VALUES (1, $1::jsonb)
     ON CONFLICT (id) DO UPDATE SET payment_gateways =
       COALESCE(store_settings.payment_gateways, '{}'::jsonb) || $1::jsonb,
       updated_at = now()`,
    [JSON.stringify({ [gateway]: enabled })]);
  return { ok: true, status: await getGatewayStatus() };
}
