import { AuthError, SessionStore } from "./auth/session.js";
import { parseCookieInput, saveAndVerify } from "./auth/paste.js";
import { readCookieFileIfChanged } from "./auth/cookie-file.js";
import { COOKIE_FILE } from "./config.js";
import { OverleafClient } from "./overleaf/client.js";
import { Artifacts } from "./overleaf/artifacts.js";
import { Workspace } from "./overleaf/workspace.js";
import { ProjectState } from "./state.js";

export class AppContext {
  readonly session: SessionStore;
  readonly client: OverleafClient;
  readonly workspace: Workspace;
  readonly artifacts: Artifacts;
  readonly state: ProjectState;

  private sessionLoaded = false;
  private envCookieChecked = false;
  private cookieFileMtimeMs = 0;

  constructor() {
    this.session = new SessionStore();
    this.client = new OverleafClient(this.session);
    this.workspace = new Workspace(this.client);
    this.artifacts = new Artifacts(this.client);
    this.state = new ProjectState();
  }

  async adoptProvidedCookies(): Promise<void> {
    if (!this.envCookieChecked) {
      this.envCookieChecked = true;
      const raw = process.env.OVERLEAF_SESSION_COOKIE?.trim();
      if (raw) await this.adoptCookie(raw, "OVERLEAF_SESSION_COOKIE");
    }

    const file = await readCookieFileIfChanged(this.cookieFileMtimeMs);
    if (!file) return;
    this.cookieFileMtimeMs = file.mtimeMs;
    if (file.raw) await this.adoptCookie(file.raw, `The cookie in ${COOKIE_FILE}`);
  }

  private async adoptCookie(raw: string, source: string): Promise<void> {
    await this.session.load();
    try {
      const incoming = parseCookieInput(raw);
      if (incoming.every((c) => this.session.cookieValue(c.name) === c.value)) return;
      await saveAndVerify(incoming);
    } catch (err) {
      if (this.session.hasSessionCookie()) return;
      throw new AuthError(
        `${source} was rejected. ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async ensureSession(): Promise<void> {
    await this.adoptProvidedCookies();
    if (this.sessionLoaded) {
      await this.session.reloadIfChanged();
      return;
    }
    const found = await this.session.load();
    if (!found || !this.session.hasSessionCookie()) {
      throw new AuthError(
        `No Overleaf session at ${this.session.filePath}. Paste a fresh overleaf_session2 cookie into ${COOKIE_FILE} and save it, call overleaf_set_session with it, or run "npm run login" in the overleaf-claude-mcp folder.`,
      );
    }
    this.sessionLoaded = true;
  }

  markSessionLoaded(): void {
    this.sessionLoaded = true;
  }

  async activeProject(projectId?: string): Promise<string> {
    await this.ensureSession();
    return await this.state.resolve(projectId);
  }
}
