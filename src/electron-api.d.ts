interface ModelSettings { [key: string]: string | number }

type OriginRole = 'chat' | 'reviewer' | 'decider';
interface ProgressUpdate { percent: number; label: string; message?: string }
interface ChatOutput { stream: 'stdout' | 'stderr'; text: string }
interface ProcessExit { code: number | null; signal: string | null }
interface UpdateInfo { currentVersion: string; version: string; available: boolean; notes: string; url: string; publishedAt: string | null; asset: { name: string; size: number } | null }
interface UpdateResult { action: 'installer' | 'opened' | 'appimage' | 'package' | 'cancelled' | 'failed' | 'restarting'; file: string; command?: string | null; message?: string }
interface ParameterField { key: string; group: string; label: string; flag: string; kind: 'int' | 'float' | 'select' | 'toggle' | 'text' | 'model' | 'info'; min?: number; max?: number; step?: number; options: string[] | null; hint: string | null; applicable: boolean; reason: string | null; auto: { value: string; source: string } | null; serverOnly: boolean }
interface ParameterSchema { engine: string; version: number; fields: ParameterField[]; info: any; readOnly: { label: string; value: string }[]; notice?: string }
interface TuneOptions { budgetMinutes: number; priority: 'generation' | 'prompt' | 'balanced'; engineDir?: string }
interface ProfileRow { id: string; file: string; motor: string; modelPath: string | null; replaces: boolean; same: boolean; sizeDiffers: boolean; missingFiles: string[]; strata: boolean; problem: string; engineMissing?: string; changes?: { key: string; from: string; to: string }[] }
interface ProfileImportRead { legacy?: ImportedProfiles; rows?: ProfileRow[]; warnings?: string[]; errors?: string[]; origem?: any }
interface ProfileImportResult { imported: number; replaced: number; missingFiles: { file: string; motor: string; names: string[] }[]; state: any }
interface ImportedProfiles { imported: number; missing: number; existing: number; invalid: number }
interface MemoryVerdict { level: 'ok' | 'tight' | 'unknown' | 'no'; label: string; text: string }
interface TrioSuggestion { main: { path: string; name: string }; reviewer: { path: string; name: string; device: string; context: string }; decider: { path: string; name: string; device: string; context: string; small: boolean } | null;
  cpuDecider: { path: string; name: string; device: string; context: string; small: boolean; result: any } | null; result: MemoryVerdict; running: boolean }
interface RendererApi {
  escolherVideoLocal(): Promise<boolean>;
  abrirVideoLocal(): Promise<void>;
  state(): Promise<any>;
  setControlApi(enabled: boolean): Promise<any>;
  webSet(value: any): Promise<any>;
  webKeySave(key: string): Promise<any>;
  webKeyRemove(): Promise<any>;
  webTest(): Promise<{count: number; first: {title: string; url: string}|null}>;
  browserSet(value: any): Promise<any>;
  browserOpen(): Promise<any>;
  browserClear(): Promise<any>;
  foldersSet(value: any): Promise<any>;
  foldersAdd(): Promise<any>;
  foldersRemove(index: number): Promise<any>;
  foldersWrite(index: number, write: boolean): Promise<any>;
  foldersOpen(index: number): Promise<any>;
  copyControlToken(): Promise<'env' | 'file'>;
  rotateControlToken(): Promise<any>;
  onControlChanged(callback: () => void): void;
  zoomGet(): Promise<number>;
  zoomStep(direction: 'in' | 'out' | 'reset'): Promise<number>;
  onZoomChanged(callback: (factor: number) => void): void;
  assistantAsk(question: string, lang: 'pt-BR' | 'en'): Promise<{ running: boolean; via: 'main' | 'small' | null }>;
  assistantStop(): Promise<{ running: boolean; via: 'main' | 'small' | null }>;
  assistantStatus(): Promise<{ modelInstalled: boolean; running: boolean; via: 'main' | 'small' | null; model: { id: string; repo: string; file: string; bytes: number } | null }>;
  assistantDownload(id: string): Promise<any>;
  onAssistantChunk(callback: (text: string) => void): void;
  onAssistantDone(callback: () => void): void;
  onAssistantStopped(callback: (info: { reason: 'yield' | 'idle'; role: string | null }) => void): void;
  onAssistantDownloadProgress(callback: (progress: { done: number; total: number }) => void): void;
  monitorSnapshot(): Promise<any>;
  memoryFragmentation(): Promise<{ supported: boolean; index: number | null; freeMiB: number; availableMiB: number | null; low: boolean; warn: boolean; warning: string }>;
  memoryReorganize(mode: 'compact' | 'full'): Promise<{ action: 'done' | 'cancelled' | 'failed'; message: string; command?: string; before: { index: number | null }; after: { index: number | null; low: boolean } }>;
  copyMemoryCommand(): Promise<boolean>;
  monitorDropConnection(id: number): Promise<boolean>;
  monitorEraseSlot(role: string, id: number): Promise<{ ok: boolean; status: number; text: string }>;
  monitorKill(pid: number): Promise<boolean>;
  originSet(role: OriginRole, value: { origin?: 'local' | 'api' | 'cli'; provider?: string; model?: string; program?: string; cliModel?: string }): Promise<any>;
  originKeySave(role: OriginRole, provider: string, key: string): Promise<any>;
  originKeyRemove(role: OriginRole, provider: string): Promise<any>;
  originModels(role: OriginRole, provider: string): Promise<{ id: string; context?: number }[]>;
  originCliModels(role: OriginRole, program: string): Promise<string[]>;
  originStart(role: OriginRole, options: { host: string }): Promise<any>;
  monitorCancelOrigin(role: OriginRole, id: number): Promise<boolean>;
  openInVoz(key: string): Promise<{ engine: string; label: string }>;
  conjuntoStart(opts: { useDecider: boolean; useReviewer: boolean }): Promise<any>;
  conjuntoStop(): Promise<any>;
  relayStart(opts: { main: { modelPath: string; host: string; parallel: number; keepHost: boolean }; reviewer: { modelPath: string; options: any } }): Promise<any>;
  relayOpen(): Promise<any>;
  relayStop(): Promise<any>;
  relayShare(host: string): Promise<any>;
  relayUnshare(): Promise<any>;
  relayCopyLink(): Promise<boolean>;
  relayRevoke(): Promise<boolean>;
  conjuntoCopyEndpoint(): Promise<string>;
  copyConjuntoSetup(application: string, format: 'bash' | 'powershell' | 'config'): Promise<boolean>;
  monitorCancelConjunto(id: number): Promise<boolean>;
  onConjuntoStopped(callback: (reason: string) => void): void;
  onConjuntoStage(callback: (event: { id: number; stage: string; info?: any; tag?: string }) => void): void;
  checkUpdate(): Promise<UpdateInfo>;
  installUpdate(): Promise<UpdateResult>;
  copyUpdateCommand(): Promise<boolean>;
  setUpdateCheck(enabled: boolean): Promise<any>;
  onUpdateAvailable(callback: (value: UpdateInfo) => void): void;
  onUpdateProgress(callback: (value: ProgressUpdate) => void): void;
  selectModel(modelPath: string): Promise<any>;
  completeSetup(): Promise<any>;
  chooseDir(kind: 'engine' | 'models' | 'strata' | 'vllm' | 'basalt' | 'ninfer', index?: number): Promise<any>;
  clearDir(index: number): Promise<any>;
  installEngine(backend: string): Promise<any>;
  installVllm(): Promise<any>;
  refreshEngines(): Promise<any>;
  openEngineLink(kind: string): Promise<string>;
  engineRecipe(modelPath: string, engineDir?: string): Promise<{title: string; note: string; settings: Record<string, string>} | null>;
  importStrataLaunch(): Promise<{imported: string[]; existing: string[]}>;
  setEngineName(dir: string,name: string,url: string): Promise<any>;
  removeStrataDir(dir: string): Promise<any>;
  onEnginesChanged(callback: () => void): void;
  saveProfile(modelPath: string, settings: ModelSettings, engineDir?: string, keepEngine?: boolean): Promise<any>;
  importLegacyProfiles(): Promise<ImportedProfiles | null>;
  profilesExport(): Promise<string | null>;
  profilesImportRead(): Promise<ProfileImportRead | null>;
  profilesImport(ids: string[]): Promise<ProfileImportResult>;
  recommend(modelPath: string,current?: ModelSettings): Promise<ModelSettings>;
  combinationsList(): Promise<{list: any[]; status: Record<string, {ok: boolean; missing: string[]; sources: string[]}>}>;
  combinationsSave(name: string,note: string,current: {mainPath: string; settings: any; parallel?: number; decider?: {modelPath: string; options: any}; reviewer?: {modelPath: string; options: any}},replace?: boolean): Promise<{list: any[]; status: Record<string, any>}>;
  combinationsPlan(name: string,choices?: Record<string, string>): Promise<{ok: boolean; missing: string[]; ambiguous: {role: string; candidates: string[]}[]; warnings: string[]; conflicts: string[]; steps: any[]}>;
  combinationsApply(name: string,choices?: Record<string, string>,overwrite?: boolean): Promise<any>;
  combinationsStart(name: string,choices?: Record<string, string>,overwrite?: boolean,options?: { host?: string; parallel?: number }): Promise<any>;
  combinationsStop(): Promise<any>;
  combinationsMeasure(name: string,m: {source: string; promptTps?: number; generationTps?: number; context?: number; note?: string}): Promise<{list: any[]; status: Record<string, any>}>;
  combinationsDelete(name: string): Promise<{list: any[]; status: Record<string, any>}>;
  combinationsExport(names: string[]): Promise<{file: string; exported: number; errors: string[]}|null>;
  combinationsImportRead(): Promise<{combos: any[]; errors: string[]; status: Record<string, any>; existing: string[]}|null>;
  combinationsImport(list: any[],decisions: Record<string, 'replace'|'copy'>): Promise<{list: any[]; status: Record<string, any>; imported: number; missing: {name: string; files: string[]}[]}>;
  modelGuidance(): Promise<any>;
  copyGuidancePrompt(): Promise<string>;
  analyzeWithModel(modelPath: string, settings: ModelSettings | null): Promise<{ prompt: string }>;
  tune(modelPath: string, settings: ModelSettings, options?: TuneOptions): Promise<any>;
  cancelTune(): Promise<boolean>;
  parameterSchema(modelPath: string, settings: ModelSettings, engineDir?: string): Promise<ParameterSchema>;
  fitValues(modelPath: string, settings: ModelSettings, engineDir?: string): Promise<ParameterSchema>;
  launch(modelPath: string, settings: ModelSettings | null, options: { host: string; parallel: number; openBrowser?: boolean; keepHost?: boolean }): Promise<any>;
  stop(): Promise<boolean>;
  startChat(modelPath: string, settings: ModelSettings | null): Promise<boolean>;
  startApiChat(target: 'principal' | 'conjunto'): Promise<boolean>;
  openCliTerminal(modelPath: string, settings: ModelSettings | null): Promise<boolean>;
  sendChat(value: string): Promise<any>;
  stopChat(): Promise<boolean>;
  getKey(): Promise<string>;
  copyKey(): Promise<boolean>;
  rotateKey(): Promise<string>;
  copyClientSetup(application: string, format: 'bash' | 'powershell' | 'config', shared: boolean): Promise<boolean>;
  copySharedLink(): Promise<boolean>;
  revokeSharedAccess(): Promise<boolean>;
  copySharedCommand(platform: 'bash' | 'powershell'): Promise<boolean>;
  copyEndpoint(): Promise<string>;
  copyConnectionValue(kind: 'model' | 'anthropic' | 'test-bash' | 'test-powershell'): Promise<boolean>;
  copyOpenCodeCommand(platform: 'bash' | 'powershell'): Promise<boolean>;
  copyBrowserLink(): Promise<string>;
  createFirewallRule(address: string): Promise<any>;
  listFirewallRules(): Promise<{ name: string; displayName: string }[]>;
  removeFirewallRules(): Promise<{ removed: number; remaining: number }>;
  openHF(kind: 'all' | 'quantized' | 'moe' | 'dense' | 'full' | string): Promise<string>;
  openModelExample(url: string): Promise<string>;
  openModelDir(index: number): Promise<boolean>;
  openManual(lang: 'pt-BR' | 'en', doc?: 'MANUAL' | 'INTEGRATION' | 'DIAGNOSTICS'): Promise<boolean>;
  contextTest(fill: number): Promise<{pass: boolean; found: boolean[]; codes: string[]; onlyInReasoning: boolean; answer: string; context: number; targetTokens: number; promptTokens: number; completionTokens: number; calibrated: boolean; firstTokenMs: number; promptTps: number; genTps: number; totalMs: number}>;
  helpVideos(lang: 'pt-BR' | 'en'): Promise<{ok: true; videos: {id: string; title: string; duration: number; version: string; url: string; newer: boolean}[]} | {ok: false; error: string}>;
  openHelpVideo(url: string): Promise<boolean>;
  copyDiagnosticReport(): Promise<string>;
  onProgress(callback: (value: ProgressUpdate) => void): void;
  onTuneProgress(callback: (value: string) => void): void;
  onLog(callback: (value: string) => void): void;
  onStopped(callback: (value: number | null) => void): void;
  onChatOutput(callback: (value: ChatOutput) => void): void;
  onChatStopped(callback: (value: ProcessExit) => void): void;
  setRoleEngine(role: 'reviewer' | 'decider', dir: string): Promise<any>;
  setMainEngine(dir: string): Promise<any>;
  openEngineDir(dir?: string): Promise<boolean>;
  deciderDevices(role?: 'reviewer' | 'decider' | 'main'): Promise<{ name: string; description: string; totalMiB: number; freeMiB: number; integrated?: boolean }[]>;
  startDecider(modelPath: string, options: { device: string; context: string; host: string }): Promise<any>;
  stopDecider(): Promise<boolean>;
  copyDeciderEndpoint(): Promise<string>;
  testDecider(input: { state: string; question: string; options: string }): Promise<{ headline: string; rows: [string, number][]; ms: number }>;
  onDeciderLog(callback: (value: string) => void): void;
  onDeciderStopped(callback: (value: number | string | null) => void): void;
  startReviewer(modelPath: string, options: { device: string; context: string; host?: string }): Promise<any>;
  stopReviewer(): Promise<boolean>;
  checkReviewer(modelPath: string, options: { device: string; context: string }): Promise<{device: string; result: MemoryVerdict; moeCacheMib?: string; choice?: string}>;
  copyReviewerEndpoint(): Promise<string>;
  suggestTrio(): Promise<TrioSuggestion | null>;
  onReviewerLog(callback: (value: string) => void): void;
  onReviewerStopped(callback: (value: number | string | null) => void): void;
  onGuardStop(callback: (value: { role: 'chat' | 'reviewer' | 'decider'; text: string }) => void): void;
  onGuardWarn(callback: (value: { role: 'chat' | 'reviewer' | 'decider' | null; text: string }) => void): void;
  onGuardStatus(callback: (value: { at: string; lines: string[] }) => void): void;
  guardSet(value: Record<string, unknown>): Promise<any>;
  guardReset(): Promise<any>;
}

declare global {
  interface ModelSettings { [key: string]: string | number }
  interface ParameterField { key: string; group: string; label: string; flag: string; kind: 'int' | 'float' | 'select' | 'toggle' | 'text' | 'model' | 'info'; min?: number; max?: number; step?: number; options: string[] | null; hint: string | null; applicable: boolean; reason: string | null; auto: { value: string; source: string } | null; serverOnly: boolean }
  interface ParameterSchema { engine: string; version: number; fields: ParameterField[]; info: any; readOnly: { label: string; value: string }[]; notice?: string }
  interface TuneOptions { budgetMinutes: number; priority: 'generation' | 'prompt' | 'balanced'; engineDir?: string }
  interface Window { llama: RendererApi }
}

export {};
