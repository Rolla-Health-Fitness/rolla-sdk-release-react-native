/**
 * Public type contracts for `@rolla-health/react-native-sdk`.
 *
 * Every union below mirrors a native SDK enum by its raw value — the strings
 * are passed to the native side verbatim:
 *  - iOS:     `RollaSDK` (`RollaConfiguration.swift`, `RollaDisabledModule.swift`, …)
 *  - Android: `com.rolla.sdk.wrapper.config.*`, `com.rolla.sdk.wrapper.features.*`
 *
 * The native demo apps (`rolla-sdk-demo-ios`, `rolla-sdk-demo-android`) show
 * the same configuration being built natively.
 */

export type RollaEnvironment = 'production' | 'rnd';

/**
 * SDK modules that can be disabled everywhere in the SDK UI
 * (`RollaConfiguration.disabledModules`). Disabling `'nutrition'` also makes
 * `Rolla.openScreen(config, 'nutrition')` resolve as `'screenDisabled'`.
 * `'activityTracking'` removes live workout recording, and with it heart rate
 * monitors and group sessions; together with `'band'` in
 * `disabledDataSources` the SDK uses no Bluetooth, location or motion access.
 * `'notifications'` is the SDK's own reminders and alerts: with it the SDK asks
 * for no notification permission and posts and schedules nothing.
 */
export type RollaDisabledModule =
  | 'activityTracking'
  | 'bloodPressure'
  | 'groupActivities'
  | 'insights'
  | 'leaderboards'
  | 'notifications'
  | 'nutrition'
  | 'referrals'
  | 'weight';

/**
 * Data sources the host app can hide from the SDK UI
 * (`RollaConfiguration.disabledDataSources`). A deny-list: an empty list offers
 * every source. A source the user has already connected still renders so it
 * can be viewed or disconnected; only new connections are suppressed.
 */
export type RollaDataSource =
  | 'band'
  | 'garmin'
  | 'oura'
  | 'appleHealth'
  | 'healthConnect';

/**
 * SDK UI languages a host app can configure (`RollaConfiguration.language`).
 * When set, it is authoritative for the Flutter engine's lifetime and replaces
 * persisted picks and the user's backend profile language.
 */
export type RollaLanguage =
  | 'english'
  | 'german'
  | 'spanish'
  | 'croatian'
  | 'bosnian'
  | 'serbianLatin'
  | 'serbianCyrillic'
  | 'arabic';

/** Theme the SDK UI runs in: light, dark, or following the device (system). */
export type RollaThemeMode = 'system' | 'light' | 'dark';

/**
 * How the SDK UI is animated on and off screen by `Rolla.show()` and
 * `Rolla.openScreen()`. The dismissal always mirrors the presentation,
 * whichever way the SDK UI is closed.
 *  - `'default'` — the platform's standard presentation (iOS: slide-in from the
 *    trailing edge with a subtle parallax on the host screen; Android: the
 *    standard activity animation).
 *  - `'fade'` — a cross-fade between the host screen and the SDK UI.
 */
export type RollaTransition = 'default' | 'fade';

/**
 * Reasons the native SDK reports when the SDK UI is dismissed.
 *
 * Values originate from `com.rolla.sdk.wrapper.features.session.RollaCloseReason`
 * (Android) and `RollaCloseReason` (iOS) — see those types for the source of truth.
 */
export type RollaCloseReasonKind =
  | 'flutterRequested'
  | 'hostNavigationBack'
  | 'hostModalDismiss'
  | 'programmatic'
  | 'hostStackReplaced'
  | 'unknown';

/**
 * Visual identity of the SDK UI. Every field is optional: a set field overrides
 * the SDK's built-in default individually — unset fields keep it. The wrapper
 * never substitutes fallback values.
 */
export interface RollaBranding {
  /**
   * Display name of the host app, shown wherever SDK copy refers to the app
   * (consent and permission texts). Unset keeps the generic wording.
   */
  hostAppName?: string;
  /**
   * Seeds the SDK's entire color scheme (buttons, navigation, inputs, charts,
   * share cards) in both light and dark themes. Hex string, `#RRGGBB` or
   * `#RRGGBBAA`. Parsed natively — do not use `processColor`.
   */
  primaryColor?: string;
  /** Theme the SDK UI runs in. Unset follows the device. */
  themeMode?: RollaThemeMode;
  /**
   * Path of a logo asset pre-bundled into the SDK by Rolla, shown in the top
   * app bar and on activity share cards.
   */
  headerLogoAsset?: string;
  /** Privacy policy URL linked from the consent screen. */
  privacyUrl?: string;
  /**
   * Whether the SDK UI uses generic "fitness device" wording (`true`) or Rolla
   * Band-specific naming, imagery, and copy (`false`). Unset keeps the SDK
   * default: generic wording.
   */
  removeRollaBandReferences?: boolean;
}

export interface RollaConfiguration {
  token: string;
  refreshToken?: string;
  /** Seconds until the access token expires. */
  tokenExpiresIn?: number;
  userId?: string;
  partnerId: string;
  /** Target environment. Unset defaults to `'rnd'`, like the native SDK. */
  environment?: RollaEnvironment;
  /** Modules to disable everywhere in the SDK UI. Unset disables nothing. */
  disabledModules?: RollaDisabledModule[];
  /** Data sources to stop offering for new connections. Unset offers every source. */
  disabledDataSources?: RollaDataSource[];
  /** SDK UI language. Unset keeps the profile-driven behavior. */
  language?: RollaLanguage;
  branding?: RollaBranding;
  /** Whether the SDK UI shows its options (three-dot) app-bar action. Default `true`. */
  showOptionsButton?: boolean;
  /** Whether the SDK UI shows its goals section. Default `false`. */
  showGoalsSection?: boolean;
  /**
   * Whether the SDK UI shows its add (+) button, which opens the quick actions
   * (start a workout, log a meal, ...). Default `true`. With `false` the SDK
   * draws no bottom bar at all.
   */
  showAddButton?: boolean;
  /**
   * Whether the SDK UI shows its own data-source screens: the Connections
   * page, the data-source picker and gate, and the historical import offer.
   * Default `true`. Set `false` when your app connects sources and offers the
   * import itself through `Rolla.connectDataSource()` and
   * `Rolla.startHistoricalImport()`. Rolla band pairing is not affected.
   */
  showDataSourceScreens?: boolean;
  /**
   * Custom URL scheme the Rolla backend redirects to at the end of the Garmin
   * and Oura sign-in. Must match the `app_scheme` Rolla configures for your
   * partner; on Android the same scheme must also be registered on
   * `com.linusu.flutter_web_auth_2.CallbackActivity` in your app manifest.
   * When set, those sign-ins run in an in-app session that returns to the app
   * by itself. Unset keeps the external-browser flow.
   */
  oauthCallbackScheme?: string;
}

export interface RollaShowOptions {
  /** Presentation animation. Default `'default'`. */
  transition?: RollaTransition;
}

// Presentation events

export interface RollaCloseEvent {
  reason: RollaCloseReasonKind;
  /** Present when reason is `'flutterRequested'`. */
  detail?: string;
}

export interface RollaErrorEvent {
  /** Native `RollaError` code, e.g. `'ENGINE_FAILED'`, `'INIT_FAILED'`, `'FLUTTER_ERROR'`. */
  code: string;
  message: string;
  /**
   * `true` when the error ended a pending `Rolla.show()`: the SDK UI is not on
   * screen, no `onClose` will follow, and that `show()` call rejects with this
   * error. `false` for errors raised while the SDK UI is running.
   */
  presentationFailed: boolean;
}

export interface RollaTokenRefreshedEvent {
  token: string;
  refreshToken?: string;
  /** Seconds until the new token expires. */
  expiresIn?: number;
}

/** No payload — JS must call `Rolla.updateToken(...)` with fresh credentials. */
export type RollaTokenExpiredEvent = Record<string, never>;

// Sync

export type RollaSyncOutcome =
  | 'success'
  | 'partial'
  | 'skipped'
  | 'failure'
  | 'unknown';

export type RollaSyncSource =
  | 'band'
  | 'appleHealth'
  | 'healthConnect'
  | 'garmin'
  | 'oura'
  | 'unknown';

/**
 * Why a sync did not run. The host owns permissions and cannot prompt
 * headlessly. `'accessRequired'` is reported only to partners for whom Rolla
 * has enabled access codes: the user's access is locked and nothing was
 * synced (a lock the backend states after data landed makes the sync
 * `'partial'` instead, with the lock as its `error`).
 */
export type RollaSyncSkipReason =
  | 'noBandPaired'
  | 'bandNotConnected'
  | 'alreadyInProgress'
  | 'serverSideSource'
  | 'bluetoothPermissionRequired'
  | 'bluetoothUnavailable'
  | 'appleHealthPermissionRequired'
  | 'healthConnectPermissionRequired'
  | 'notInitialized'
  | 'offline'
  | 'accessRequired'
  | 'unknown';

/**
 * A health-data stream a sync uploads. The values match the
 * `RollaSyncedHealthData` field names, so a stream's summary is
 * `syncedData[stream]`. A band sync attempts heart rate, HRV, steps and sleep;
 * Apple Health and Health Connect attempt all seven.
 */
export type RollaSyncStream =
  | 'heartRate'
  | 'hrv'
  | 'steps'
  | 'sleep'
  | 'weight'
  | 'bloodPressure'
  | 'workouts'
  | 'unknown';

/**
 * What happened to one stream during a sync.
 *  - `'uploaded'` — new data reached the server; its summary is in `syncedData`.
 *  - `'noNewData'` — read, nothing new.
 *  - `'failed'` — reading or uploading failed (see `error`); retried on the
 *    next sync.
 *  - `'permissionRequired'` — the stream needs a permission the app has not
 *    granted (`error` names it). The SDK cannot prompt during a sync, and this
 *    status does not change the sync's outcome on its own.
 */
export type RollaSyncStreamStatus =
  | 'uploaded'
  | 'noNewData'
  | 'failed'
  | 'permissionRequired'
  | 'unknown';

/** One stream's entry in `RollaSyncResult.streamResults`. */
export interface RollaSyncStreamResult {
  stream: RollaSyncStream;
  status: RollaSyncStreamStatus;
  /**
   * Why the stream failed, or which permission it needs (`'failed'` and
   * `'permissionRequired'` only). Diagnostic text — not user-facing, not
   * stable, do not parse.
   */
  error?: string;
}

/** Per-stream summary of what a sync recorded. Timestamps are epoch milliseconds. */
export interface RollaSyncedStreamSummary {
  count: number;
  from?: number;
  to?: number;
  total?: number;
  blocks?: number;
  minutes?: number;
}

/** Raw samples, present only when `syncHealthData` ran with `includeSamples`. Timestamps are epoch milliseconds. */
export interface RollaSyncedSamples {
  heartRate: Array<{ timestamp: number; hr: number }>;
  hrv: Array<{ timestamp: number; hrv: number }>;
  steps: Array<{
    timestamp: number;
    stepsDelta: number;
    caloriesDelta: number;
  }>;
  /** `stage` is `'awake' | 'light' | 'deep' | 'rem' | 'sleeping'`; `'sleeping'` is sleep the source recorded without stages. */
  sleep: Array<{ startTime: number; endTime: number; stage: string }>;
  weight: Array<{ timestamp: number; weight: number }>;
  bloodPressure: Array<{
    timestamp: number;
    systolic: number;
    diastolic: number;
  }>;
}

export interface RollaSyncedHealthData {
  source: RollaSyncSource;
  /** ISO dates (`YYYY-MM-DD`) the sync covered. */
  syncedDates: string[];
  batteryLevel?: number;
  heartRate?: RollaSyncedStreamSummary;
  hrv?: RollaSyncedStreamSummary;
  steps?: RollaSyncedStreamSummary;
  sleep?: RollaSyncedStreamSummary;
  weight?: RollaSyncedStreamSummary;
  bloodPressure?: RollaSyncedStreamSummary;
  workouts?: RollaSyncedStreamSummary;
  samples?: RollaSyncedSamples;
}

/**
 * Terminal result of a sync — a headless `Rolla.syncHealthData()` or a sync
 * inside the SDK UI (`onUiSyncCompleted`). Dates are ISO-8601 strings.
 *
 * `'partial'` means at least one stream failed while new data still reached
 * the server: the sync ran, `hasNewData` is `true` and `error` is the first
 * failure. Treat it as a sync that ran, not as an error.
 */
export interface RollaSyncResult {
  outcome: RollaSyncOutcome;
  /** Whether the sync uploaded anything new. Meaningful for `'success'` and `'partial'`. */
  hasNewData: boolean;
  source: RollaSyncSource;
  startedAt?: string;
  lastSyncAt?: string;
  /** Present when `outcome` is `'skipped'`. */
  skipReason?: RollaSyncSkipReason;
  /**
   * Present when `outcome` is `'failure'` or `'partial'`. When streams failed,
   * this is the first failed stream's error (each stream's own error is in
   * `streamResults`), or the access lock (`access_required`) when the backend
   * stated it mid-sync.
   */
  error?: string;
  /**
   * The health data this sync uploaded: per-stream summaries, plus raw samples
   * with `includeSamples`. Present on `'success'` and `'partial'` band / Apple
   * Health / Health Connect syncs that have something to report — a band
   * success may carry only `batteryLevel` — and absent for `'skipped'` and
   * `'failure'`, for Garmin / Oura, and for a sync that overlapped another one.
   */
  syncedData?: RollaSyncedHealthData;
  /**
   * One entry per stream this sync attempted, in upload order. Empty when no
   * stream ran: `'skipped'` results, a failure before any stream started, and
   * Garmin / Oura refreshes. Complete even when `syncedData` is absent.
   */
  streamResults: RollaSyncStreamResult[];
}

export interface RollaSyncOptions {
  /** Include the raw sample arrays in `syncedData.samples`. Default `false`. */
  includeSamples?: boolean;
  /**
   * Ask the member for the permission the primary source is missing (Health
   * Connect or Apple Health read access, Bluetooth on Android for a Rolla
   * band), then sync once it is granted. A member who declines Health Connect
   * or Bluetooth gets the same `skipReason`; after Apple's sheet the sync runs
   * either way, since Apple hides the answer. Set it only when the call comes
   * from a screen the member is looking at: no prompt can show from the
   * background. Default `false`.
   */
  requestPermissions?: boolean;
}

// Activities

export type RollaActivityPhase =
  | 'finished'
  | 'uploaded'
  | 'uploadFailed'
  | 'unknown';
export type RollaActivitySource = 'rolla' | 'manual' | 'unknown';

/**
 * An activity completed inside the SDK UI reaching a lifecycle phase. Key
 * idempotency on `(activityId, phase)` — `uploaded` / `uploadFailed` can re-fire
 * across retries. Dates are ISO-8601 strings.
 */
export interface RollaCompletedActivity {
  activityId: string;
  phase: RollaActivityPhase;
  source: RollaActivitySource;
  catalogId?: string;
  type?: string;
  environment?: string;
  category?: string;
  totalDurationS?: number;
  totalDistanceM?: number;
  totalCalories?: number;
  startTime?: string;
  endTime?: string;
}

export type RollaActivityStartOrigin = 'fresh' | 'crashRecovery' | 'unknown';

export interface RollaStartedActivity {
  activityId: string;
  type?: string;
  startTime?: string;
  origin: RollaActivityStartOrigin;
  catalogId?: string;
}

export type RollaActivityRemovalReason = 'canceled' | 'deleted' | 'unknown';

export interface RollaRemovedActivity {
  activityId: string;
  reason: RollaActivityRemovalReason;
}

// Band

export interface RollaBandInfo {
  name?: string;
  macAddress: string;
  rssi?: number;
  deviceType?: string;
  batteryPercent?: number;
  firmwareVersion?: string;
  serialNumber?: string;
}

export type RollaBatteryStatus =
  | 'available'
  | 'noBandPaired'
  | 'bandNotConnected'
  | 'notRollaDevice'
  | 'bluetoothUnavailable'
  | 'bluetoothPermissionRequired'
  | 'unknownError'
  | 'unknown';

/** Result of `Rolla.getBandBatteryLevel()`; `level` is present only when `status` is `'available'`. */
export interface RollaBatteryResult {
  status: RollaBatteryStatus;
  level?: number;
}

export type RollaPairedBandStatus = 'bandPaired' | 'noBandPaired' | 'unknown';

/** Result of `Rolla.getPairedBandInfo()`; `band` is present only when `status` is `'bandPaired'`. */
export interface RollaPairedBandResult {
  status: RollaPairedBandStatus;
  band?: RollaBandInfo;
}

// Goals, profile, primary source

export interface RollaGoalInfo {
  id: number;
  name: string;
  enabled: boolean;
}

export interface RollaGoalsChanged {
  changedGoals: RollaGoalInfo[];
  enabledGoals: RollaGoalInfo[];
}

/** Only the changed profile fields, keyed by the SDK's field names. */
export interface RollaProfileUpdated {
  changedFields: Record<string, unknown>;
}

export interface RollaPrimarySourceChanged {
  previousSource: RollaSyncSource;
  currentSource: RollaSyncSource;
}

// Navigation and notifications

/**
 * SDK screens `Rolla.openScreen()` can open. `'activities'` is the dashboard
 * of the user's workouts. `'resume'` presents the SDK as the user left it.
 * `'insights'` and `'nutrition'` resolve as `'screenDisabled'` when their
 * module is in `disabledModules`.
 */
export type RollaScreen =
  | 'activities'
  | 'activityHistory'
  | 'goals'
  | 'home'
  | 'insights'
  | 'nutrition'
  | 'resume';

/**
 * How an open call (`openScreen`, `openActivityReview`, `openMetricDetail`,
 * `openScoreDetail`) ended. `'notFound'` is answered only by
 * `openActivityReview()`: the workout is not the user's or could not be loaded
 * (not on the device and not returned by the backend, e.g. offline), and
 * nothing was opened.
 */
export type RollaOpenScreenStatus =
  | 'opened'
  | 'notInitialized'
  | 'screenDisabled'
  | 'blockedByGate'
  | 'uiUnavailable'
  | 'superseded'
  | 'notFound'
  | 'unknownError';

export interface RollaOpenScreenOptions {
  /** Presentation animation when the call has to present the SDK UI first. Default `'default'`. */
  transition?: RollaTransition;
}

/** Health metrics whose detail page `Rolla.openMetricDetail()` opens. */
export type RollaMetric =
  | 'steps'
  | 'activeCalories'
  | 'activePoints'
  | 'moveHours'
  | 'sleep'
  | 'restingHeartRate'
  | 'hrv';

/** Scores whose detail page `Rolla.openScoreDetail()` opens. */
export type RollaScore =
  | 'health'
  | 'activity'
  | 'readiness'
  | 'steps'
  | 'moveHours'
  | 'activePoints'
  | 'sleep'
  | 'restingHeartRate'
  | 'hrv';

/**
 * The period a metric or score detail page opens on; the user can switch it
 * on the page. `'day'` is today; the others are the last 7 days, 30 days or
 * year, today included.
 */
export type RollaDetailRange = 'day' | 'sevenDays' | 'thirtyDays' | 'year';

export interface RollaDetailOptions extends RollaOpenScreenOptions {
  /** The period the page opens on. Default `'day'`. */
  range?: RollaDetailRange;
}

/**
 * Where a tap on one of the SDK's own notifications leads: the OS app-settings
 * page (the background-location permission warning) or an SDK screen to pass
 * to `Rolla.openScreen()`.
 */
export type RollaNotificationTarget =
  | { kind: 'appSettings' }
  | { kind: 'screen'; screen: RollaScreen };

// Access

/** Where a user stands against the partner's access gate. */
export type RollaAccessState =
  | 'inactive'
  | 'active'
  | 'expired'
  | 'revoked'
  | 'unknown';

/**
 * The signed-in user's access status, as the backend last reported it to the
 * SDK. With the partner's gate off (`gateEnabled` `false`) `state` is absent
 * and nothing is locked.
 */
export interface RollaAccessStatus {
  /** Whether the partner requires active access to use the app. */
  gateEnabled: boolean;
  /** The partner's "How do I get a code?" page, for a host's own lock screen. */
  helpUrl?: string;
  /** Absent exactly when the gate is off. */
  state?: RollaAccessState;
  /** When time-limited access ends (or ended), as an ISO-8601 string. */
  accessEndsAt?: string;
  /** Whether the access never ends. */
  unlimited: boolean;
  /** Whether the user is locked out. Decided by the SDK, so it holds for an `'unknown'` state too. */
  isLocked: boolean;
}

// Data sources

/**
 * Why a data-source call or a historical import did not succeed. Typed so your
 * app can word each case its own way; the `message` next to it is English
 * diagnostic text, not copy for the member.
 *  - `'notInitialized'` — the SDK has no session yet.
 *  - `'unsupportedSource'` — the source cannot be driven from your UI (the Rolla band).
 *  - `'sourceDisabled'` — the source is in `disabledDataSources`.
 *  - `'notAvailable'` — the source does not exist on this platform or device
 *    (Health Connect on iOS, Apple Health on Android, Health Connect not installed).
 *  - `'permissionDenied'` — the member did not grant the health permissions.
 *  - `'providerError'` — Garmin, Oura, Apple Health or Health Connect reported an error.
 *  - `'invalidRequest'` — the backend refused the request as invalid.
 *  - `'browserUnavailable'` — no browser could open the provider's sign-in page.
 *  - `'network'` / `'server'` — no connection to, or a failure of, the Rolla backend.
 *  - `'accessRequired'` — the member's access is locked (an access code is required).
 *  - `'alreadyInProgress'` — a connect, or an import for this source, is already running.
 *  - `'notConnected'` — the source is not connected for this member.
 *  - `'importNotOffered'` — no historical import is offered for this source right now.
 *  - `'importFailed'` — the on-device import stopped before it finished.
 *  - `'providerCredentialsInvalid'` — Garmin or Oura cannot be connected for your app right now:
 *    the Garmin or Oura app Rolla set up for your app is not usable. Do not offer the member a
 *    retry, which does not help; contact Rolla. You never supply Garmin or Oura keys yourself.
 *  - `'unknown'` — anything else, including values a newer SDK sends.
 */
export type RollaDataSourceError =
  | 'notInitialized'
  | 'unsupportedSource'
  | 'sourceDisabled'
  | 'notAvailable'
  | 'permissionDenied'
  | 'providerError'
  | 'invalidRequest'
  | 'browserUnavailable'
  | 'network'
  | 'server'
  | 'accessRequired'
  | 'alreadyInProgress'
  | 'notConnected'
  | 'importNotOffered'
  | 'importFailed'
  | 'providerCredentialsInvalid'
  | 'unknown';

/**
 * Where a source's historical import stands on the backend.
 *  - `'notOffered'` — no import exists for this source and none can be offered.
 *  - `'eligible'` — an import can be offered: show your offer, then call
 *    `Rolla.startHistoricalImport()` or `Rolla.skipHistoricalImport()`.
 *  - `'queued'` — accepted and waiting to run.
 *  - `'running'` — running. Apple Health and Health Connect imports run in your
 *    app, in the foreground; call `Rolla.startHistoricalImport()` again to
 *    continue a run the app was closed during.
 *  - `'failed'` — stopped with an error (`errorCode` says which). It can be
 *    offered again: `canStart` is `true`, `Rolla.startHistoricalImport()` runs
 *    it again over its window and `Rolla.skipHistoricalImport()` declines it.
 *  - `'skipped'` — the member declined; it can be offered again.
 */
export type RollaHistoricalImportState =
  | 'notOffered'
  | 'eligible'
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'unknown';

/** A connected source's historical import. Dates are ISO-8601 strings. */
export interface RollaHistoricalImportInfo {
  state: RollaHistoricalImportState;
  /** Start of the window the import covers or would cover. */
  from?: string;
  /** End of the window the import covers or would cover. */
  to?: string;
  /**
   * Whether `Rolla.startHistoricalImport()` would start, run again or continue
   * it: `true` for an `'eligible'`, `'skipped'` or `'failed'` import and for an
   * on-device run the app was closed during. Offer the import when it is `true`.
   */
  canStart: boolean;
  /** The backend's error code for a failed import. */
  errorCode?: string;
}

/** One external data source as the member's account sees it. Dates are ISO-8601 strings. */
export interface RollaDataSourceInfo {
  source: RollaDataSource;
  /**
   * Whether you may offer it for a new connection: supported on this platform
   * and not in `disabledDataSources`.
   */
  isAvailable: boolean;
  isConnected: boolean;
  isPrimary: boolean;
  connectedAt?: string;
  lastSyncAt?: string;
  /** Absent when the source is not connected or the backend reports no import. */
  historicalImport?: RollaHistoricalImportInfo;
}

/** Result of `Rolla.getDataSources()`. */
export interface RollaDataSourcesStatus {
  /**
   * The member's primary source; `'band'` when it is the Rolla band, absent
   * when there is none or the read failed.
   */
  primarySource?: RollaDataSource;
  /**
   * Every external source you may offer or the member has connected, in the
   * order the SDK's own picker uses.
   */
  sources: RollaDataSourceInfo[];
  /**
   * Present when the read failed; `sources` then lists the available sources
   * with nothing connected, so a picker can still be drawn.
   */
  error?: RollaDataSourceError;
  /** Diagnostic text — not user-facing. */
  message?: string;
}

/**
 * How a `Rolla.connectDataSource()` call ended.
 *  - `'connected'` — the source is connected for this member.
 *  - `'cancelled'` — the member closed the provider's sign-in or the permission sheet.
 *  - `'failed'` — the connect failed; `error` says why.
 *  - `'openedInBrowser'` — the provider's sign-in opened in the external browser
 *    (no `oauthCallbackScheme` configured). The connection completes there:
 *    read `Rolla.getDataSources()` when your app is back in front.
 */
export type RollaConnectOutcome =
  | 'connected'
  | 'cancelled'
  | 'failed'
  | 'openedInBrowser'
  | 'unknown';

/**
 * Result of `Rolla.connectDataSource()`, also delivered to
 * `onDataSourceConnectFinished` listeners.
 */
export interface RollaConnectResult {
  source: RollaDataSource;
  outcome: RollaConnectOutcome;
  /** Present when `outcome` is `'failed'`. */
  error?: RollaDataSourceError;
  /** Diagnostic text — not user-facing. */
  message?: string;
  /** Whether the source is now the member's primary source. */
  isPrimary: boolean;
  /**
   * Health Connect only: the connect succeeded but the exercise route
   * permission was not granted, so workouts come without their routes.
   */
  exerciseRoutePermissionMissing: boolean;
}

export interface RollaConnectDataSourceOptions {
  /** Make the source the member's primary source once connected. Default `true`. */
  setAsPrimary?: boolean;
}

/**
 * Result of `Rolla.disconnectDataSource()`, `Rolla.setPrimaryDataSource()` and
 * `Rolla.skipHistoricalImport()`.
 */
export interface RollaDataSourceActionResult {
  succeeded: boolean;
  /** Present when `succeeded` is `false`. */
  error?: RollaDataSourceError;
  /** Diagnostic text — not user-facing. */
  message?: string;
}

/**
 * One step of a historical import.
 *  - `'started'` — the backend accepted the import; `from` and `to` carry the
 *    window it accepted.
 *  - `'running'` — Apple Health / Health Connect: reading and uploading; see
 *    `stage` and `fraction`.
 *  - `'completed'` — every stage finished.
 *  - `'failed'` — the import was refused or stopped; `error` says why.
 *  - `'skipped'` — the member declined the offer.
 *  - `'cloudStarted'` — Garmin / Oura: the backend started the import; it runs
 *    on the server and its state shows in `Rolla.getDataSources()`.
 *
 * Every phase but `'started'` and `'running'` is terminal: no further step
 * follows for that run.
 */
export type RollaHistoricalImportPhase =
  | 'started'
  | 'running'
  | 'completed'
  | 'failed'
  | 'skipped'
  | 'cloudStarted'
  | 'unknown';

/** The kind of data an on-device import is reading, in run order. */
export type RollaHistoricalImportStage =
  | 'heartRate'
  | 'hrv'
  | 'steps'
  | 'sleep'
  | 'weight'
  | 'bloodPressure'
  | 'workouts'
  | 'unknown';

/**
 * A historical import step: the result of `Rolla.startHistoricalImport()` (the
 * terminal step) and the payload of `onHistoricalImportProgress` (every step).
 * Dates are ISO-8601 strings.
 */
export interface RollaHistoricalImportProgress {
  source: RollaDataSource;
  phase: RollaHistoricalImportPhase;
  /**
   * The stage being read while `phase` is `'running'`, and where a failed run
   * stopped.
   */
  stage?: RollaHistoricalImportStage;
  /** Zero-based index of `stage` out of `stageCount`. */
  stageIndex?: number;
  stageCount?: number;
  /** Overall progress from 0 to 1. */
  fraction: number;
  /** Start of the window being imported. */
  from?: string;
  /** End of the window being imported. */
  to?: string;
  /** Whether any data reached the backend (a failed run can still have imported some). */
  anyDataImported: boolean;
  error?: RollaDataSourceError;
  /** Diagnostic text — not user-facing. */
  message?: string;
}

// Events

export interface RollaEventMap {
  onClose: RollaCloseEvent;
  onError: RollaErrorEvent;
  onTokenRefreshed: RollaTokenRefreshedEvent;
  onTokenExpired: RollaTokenExpiredEvent;
  /** A headless `syncHealthData()` reached a terminal outcome. */
  onSyncHealthDataCompleted: RollaSyncResult;
  /** A sync inside the SDK UI finished (auto-sync on open, return from background, manual refresh). */
  onUiSyncCompleted: RollaSyncResult;
  onActivityCompleted: RollaCompletedActivity;
  onActivityStarted: RollaStartedActivity;
  onActivityRemoved: RollaRemovedActivity;
  onBandPaired: RollaBandInfo;
  onBandUnpaired: RollaBandInfo;
  onBandConnected: RollaBandInfo;
  onBandDisconnected: RollaBandInfo;
  onPrimarySourceChanged: RollaPrimarySourceChanged;
  onGoalsChanged: RollaGoalsChanged;
  onProfileUpdated: RollaProfileUpdated;
  /** The user's access status, when the SDK first loads it and on every change after. */
  onAccessChanged: RollaAccessStatus;
  /**
   * A `Rolla.connectDataSource()` call finished, with the same result its
   * promise resolves with. Lets a screen other than the one that started the
   * connect follow it.
   *
   * Also delivered once, when the engine next starts for the same member
   * within an hour, for
   * a Garmin or Oura connect whose app was closed by the system during the
   * sign-in (that call's promise never settled): `'connected'`, with
   * `setAsPrimary` applied, or `'cancelled'`. Add this listener before the
   * first `Rolla` call that starts the engine to hear it.
   */
  onDataSourceConnectFinished: RollaConnectResult;
  /**
   * Every step of a historical import, whether your app or the SDK's own
   * offer started it: the accepted window, each stage of an Apple Health or
   * Health Connect import with an overall fraction, and the terminal step.
   */
  onHistoricalImportProgress: RollaHistoricalImportProgress;
  /** The user tapped one of the SDK's notifications while the app was running. */
  onNotificationTap: RollaNotificationTarget;
}

export type RollaEventName = keyof RollaEventMap;

export interface RollaSubscription {
  remove(): void;
}
