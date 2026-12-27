import "server-only";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

/*
 * The hourly bot job is started by GitHub Actions (.github/workflows/bot-hourly.yml). GitHub signs a short-lived token for
 * each run that says which repository, branch and workflow it is; checking it here needs no shared secret. Only that
 * workflow file on this repository's main branch is accepted: a fork or a pull request gets a token with other claims.
 */
const ISSUER = "https://token.actions.githubusercontent.com";
export const GITHUB_CRON_AUDIENCE = "cefro-bot-hourly";
export const GITHUB_CRON_REPOSITORY = "egamberdiyevu795-stack/cefro-app";
export const GITHUB_CRON_WORKFLOW = `${GITHUB_CRON_REPOSITORY}/.github/workflows/bot-hourly.yml@refs/heads/main`;

let keys: JWTVerifyGetKey | undefined;

export async function isGithubCron(header: string | null, getKey?: JWTVerifyGetKey): Promise<boolean> {
  const token = /^Bearer (\S+\.\S+\.\S+)$/.exec(header ?? "")?.[1];
  if (!token) return false;
  try {
    const key = getKey ?? (keys ??= createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`)));
    const { payload } = await jwtVerify(token, key, { issuer: ISSUER, audience: GITHUB_CRON_AUDIENCE, algorithms: ["RS256"] });
    return payload.repository === GITHUB_CRON_REPOSITORY && payload.ref === "refs/heads/main" && payload.workflow_ref === GITHUB_CRON_WORKFLOW;
  } catch {
    return false;
  }
}
