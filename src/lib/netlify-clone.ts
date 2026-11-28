import { randomBytes } from "crypto";

/**
 * Creates a brand-new Netlify project that builds from the same Git repository
 * as this one. The new project gets its own (empty) Netlify Database, so no
 * patient data is ever copied — the new clinic starts from the default seed.
 *
 * Needs a Netlify personal access token in NETLIFY_CLONE_TOKEN (server-side only).
 */

const API = "https://api.netlify.com/api/v1";

export function cloneTokenConfigured() {
  return Boolean(process.env.NETLIFY_CLONE_TOKEN);
}

function sourceSiteId() {
  return process.env.CLONE_SOURCE_SITE_ID || process.env.SITE_ID || "";
}

async function nf<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.NETLIFY_CLONE_TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "clinic-erp-clone",
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg = (data && typeof data === "object" && ("message" in data || "errors" in data))
      ? JSON.stringify((data as Record<string, unknown>).errors ?? (data as Record<string, unknown>).message)
      : String(text || res.statusText);
    throw new Error(`Netlify API ${res.status}: ${msg.slice(0, 300)}`);
  }
  return data as T;
}

type BuildSettings = {
  provider?: string;
  repo_path?: string;
  repo_url?: string;
  repo_branch?: string;
  installation_id?: number;
  cmd?: string;
  dir?: string;
  base?: string;
  functions_dir?: string;
  private_logs?: boolean;
  public_repo?: boolean;
};

type SiteInfo = {
  id: string;
  name: string;
  url?: string;
  ssl_url?: string;
  admin_url?: string;
  account_id?: string;
  account_slug?: string;
  build_settings?: BuildSettings;
};

export type CloneSource = { siteName: string; repo: string; branch: string; team: string };

export async function getCloneSource(): Promise<CloneSource> {
  const id = sourceSiteId();
  if (!id) throw new Error("Could not detect this project's site ID");
  const site = await nf<SiteInfo>(`/sites/${id}`);
  const b = site.build_settings ?? {};
  return { siteName: site.name, repo: b.repo_path || b.repo_url || "", branch: b.repo_branch || "main", team: site.account_slug || "" };
}

export type CloneInput = {
  projectName: string;
  clinic: Record<string, string>;
};

export type CloneResult = {
  siteId: string;
  name: string;
  url: string;
  adminUrl: string;
  createdAt: string;
  clinicName: string;
};

export async function cloneProject(input: CloneInput): Promise<CloneResult> {
  const id = sourceSiteId();
  if (!id) throw new Error("Could not detect this project's site ID");
  const source = await nf<SiteInfo>(`/sites/${id}`);
  const b = source.build_settings ?? {};
  if (!b.repo_path || !b.provider) throw new Error("This project is not linked to a Git repository, so it cannot be cloned");
  if (!source.account_slug || !source.account_id) throw new Error("Could not detect the Netlify team for this project");

  // 1. Create the new project linked to the same repository (continuous deployment).
  const repo = {
    provider: b.provider,
    repo: b.repo_path,
    repo_path: b.repo_path,
    repo_url: b.repo_url,
    repo_branch: b.repo_branch || "main",
    branch: b.repo_branch || "main",
    installation_id: b.installation_id,
    cmd: b.cmd || "npm run build",
    dir: b.dir || ".next",
    base: b.base || undefined,
    functions_dir: b.functions_dir || undefined,
    private: b.public_repo === false,
    allowed_branches: [b.repo_branch || "main"],
  };
  const site = await nf<SiteInfo>(`/${encodeURIComponent(source.account_slug)}/sites`, {
    method: "POST",
    body: JSON.stringify({ name: input.projectName, repo }),
  });

  // 2. Environment variables for the new project: a fresh session secret and the
  //    clinic profile used for the first-time seed. Integration keys of the
  //    current clinic (SMTP, WhatsApp) are intentionally NOT copied.
  const env = [
    { key: "SESSION_SECRET", value: randomBytes(32).toString("hex"), secret: true },
    { key: "CLINIC_PROFILE", value: JSON.stringify(input.clinic), secret: false },
    { key: "CLONE_FRESH_INSTALL", value: "1", secret: false },
  ];
  try {
    await nf(`/accounts/${source.account_id}/env?site_id=${site.id}`, {
      method: "POST",
      body: JSON.stringify(
        env.map((e) => ({
          key: e.key,
          scopes: ["builds", "functions", "runtime"],
          is_secret: e.secret,
          values: e.secret
            ? ["production", "deploy-preview", "branch-deploy"].map((context) => ({ value: e.value, context }))
            : [{ value: e.value, context: "all" }],
        })),
      ),
    });
  } catch (e) {
    console.error("Clone: setting env vars failed", e);
  }

  // 3. Kick off the first build.
  try {
    await nf(`/sites/${site.id}/builds`, { method: "POST", body: "{}" });
  } catch (e) {
    console.error("Clone: triggering build failed", e);
  }

  return {
    siteId: site.id,
    name: site.name,
    url: site.ssl_url || site.url || `https://${site.name}.netlify.app`,
    adminUrl: site.admin_url || `https://app.netlify.com/projects/${site.name}`,
    createdAt: new Date().toISOString(),
    clinicName: input.clinic.name || "",
  };
}
