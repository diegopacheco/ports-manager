export type Env = Readonly<Record<string, string | undefined>>;

export const PRODUCTION_VARS = ["ENV", "ENVIRONMENT", "APP_ENV", "DEPLOY_ENV", "NODE_ENV"] as const;

export const PRODUCTION_VALUES = ["prod", "production"] as const;

export function isProduction(env: Env): boolean {
  return PRODUCTION_VARS.some((name) => PRODUCTION_VALUES.some((value) => value === env[name]?.trim().toLowerCase()));
}
