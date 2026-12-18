/// <reference types="jest" />
// TypeScript 6 no longer auto-includes @types/*; reference jest's globals here
// so they stay out of the library's own type build.
import type {
  RollaAccessStatus,
  RollaCloseEvent,
  RollaConfiguration,
  RollaConnectResult,
  RollaDataSourcesStatus,
  RollaHistoricalImportProgress,
  RollaSyncResult,
} from '../types';

// Self-contained mock of the two react-native pieces the wrapper touches: the
// TurboModule registry (returns a recording native module) and the event
// emitter (a plain in-memory registry with an `__emit` back door). Everything
// lives inside the factory because jest hoists `jest.mock` above imports.
jest.mock('react-native', () => {
  // No local type aliases here: jest's hoisting plugin treats even a type
  // identifier as an out-of-scope reference.
  const listeners = new Map<string, Set<(payload: unknown) => void>>();
  const native = {
    show: jest.fn(async () => undefined),
    dismiss: jest.fn(async () => undefined),
    updateToken: jest.fn(async () => undefined),
    clearSession: jest.fn(async () => undefined),
    destroyEngine: jest.fn(async () => undefined),
    isPresenting: jest.fn(async () => false),
    getNativeSdkVersion: jest.fn(async () => '0.0.0'),
    warmUpEngine: jest.fn(async () => undefined),
    syncHealthData: jest.fn(async () => ({
      outcome: 'skipped',
      hasNewData: false,
      source: 'band',
      skipReason: 'noBandPaired',
    })),
    getBandBatteryLevel: jest.fn(async () => ({
      status: 'available',
      level: 80,
    })),
    getPairedBandInfo: jest.fn(async () => ({ status: 'noBandPaired' })),
    openScreen: jest.fn(async () => 'opened'),
    openActivityReview: jest.fn(async () => 'opened'),
    openMetricDetail: jest.fn(async () => 'opened'),
    openScoreDetail: jest.fn(async () => 'opened'),
    getDataSources: jest.fn(async () => ({ sources: [] })),
    connectDataSource: jest.fn(async () => ({
      source: 'garmin',
      outcome: 'connected',
      isPrimary: true,
      exerciseRoutePermissionMissing: false,
    })),
    disconnectDataSource: jest.fn(async () => ({ succeeded: true })),
    setPrimaryDataSource: jest.fn(async () => ({ succeeded: true })),
    startHistoricalImport: jest.fn(async () => ({
      source: 'oura',
      phase: 'cloudStarted',
      fraction: 0,
      anyDataImported: false,
    })),
    skipHistoricalImport: jest.fn(async () => ({ succeeded: true })),
    getInitialNotificationTarget: jest.fn(async () => ({ kind: 'none' })),
    notificationTarget: jest.fn(async () => ({ kind: 'none' })),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  };
  // Mirrors RN's NativeEventEmitter: every subscription is reported to the
  // native module so it can tell whether JS is listening.
  class NativeEventEmitter {
    private module:
      | { addListener(e: string): void; removeListeners(n: number): void }
      | undefined;
    constructor(module?: {
      addListener(e: string): void;
      removeListeners(n: number): void;
    }) {
      this.module = module;
    }
    addListener(event: string, listener: (payload: unknown) => void) {
      this.module?.addListener(event);
      if (!listeners.has(event)) {
        listeners.set(event, new Set());
      }
      listeners.get(event)!.add(listener);
      return {
        remove: () => {
          this.module?.removeListeners(1);
          listeners.get(event)?.delete(listener);
        },
      };
    }
  }
  return {
    Platform: { OS: 'ios' },
    TurboModuleRegistry: { getEnforcing: () => native },
    NativeEventEmitter,
    __native: native,
    __emit: (event: string, payload: unknown) => {
      listeners.get(event)?.forEach((listener) => listener(payload));
    },
    __listenerCount: (event: string) => listeners.get(event)?.size ?? 0,
  };
});

type MockedReactNative = {
  __native: {
    show: jest.Mock;
    clearSession: jest.Mock;
    syncHealthData: jest.Mock;
    openScreen: jest.Mock;
    openActivityReview: jest.Mock;
    openMetricDetail: jest.Mock;
    openScoreDetail: jest.Mock;
    getDataSources: jest.Mock;
    connectDataSource: jest.Mock;
    disconnectDataSource: jest.Mock;
    setPrimaryDataSource: jest.Mock;
    startHistoricalImport: jest.Mock;
    skipHistoricalImport: jest.Mock;
    getInitialNotificationTarget: jest.Mock;
    notificationTarget: jest.Mock;
    addListener: jest.Mock;
    removeListeners: jest.Mock;
  };
  __emit: (event: string, payload: unknown) => void;
  __listenerCount: (event: string) => number;
};

type RollaModule = typeof import('../index');

const CONFIG: RollaConfiguration = {
  token: 'token',
  partnerId: 'partner',
  environment: 'rnd',
};

/** `environment` is optional and defaults to `rnd` natively, like the SDK. */
const MINIMAL_CONFIG: RollaConfiguration = {
  token: 'token',
  partnerId: 'partner',
};

const CLOSE: RollaCloseEvent = { reason: 'programmatic' };

/** Lets the awaited native `show()` call settle before events are emitted. */
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

let rn: MockedReactNative;
let Rolla: RollaModule['Rolla'];

beforeEach(() => {
  // `Rolla` keeps its in-flight show() state in static fields, so every test
  // gets a fresh module registry (and thereby a fresh mock emitter).
  jest.isolateModules(() => {
    rn = require('react-native') as MockedReactNative;
    Rolla = (require('../index') as RollaModule).Rolla;
  });
});

describe('Rolla.show()', () => {
  it('resolves with the close event when the SDK UI is dismissed', async () => {
    const pending = Rolla.show(CONFIG);
    await flush();

    rn.__emit('onClose', CLOSE);

    await expect(pending).resolves.toEqual(CLOSE);
    expect(rn.__listenerCount('onClose')).toBe(0);
    expect(rn.__listenerCount('onError')).toBe(0);
  });

  it('rejects the pending show() when the native side reports a failed presentation', async () => {
    const pending = Rolla.show(CONFIG);
    await flush();

    rn.__emit('onError', {
      code: 'ENGINE_FAILED',
      message: 'The Flutter engine failed to start.',
      presentationFailed: true,
    });

    await expect(pending).rejects.toMatchObject({
      code: 'ENGINE_FAILED',
      message: 'The Flutter engine failed to start.',
    });

    // The failed attempt must not wedge the wrapper: subscriptions are gone
    // and the next show() is accepted instead of throwing ALREADY_PRESENTING.
    expect(rn.__listenerCount('onClose')).toBe(0);
    expect(rn.__listenerCount('onError')).toBe(0);
    const next = Rolla.show(CONFIG);
    await flush();
    rn.__emit('onClose', CLOSE);
    await expect(next).resolves.toEqual(CLOSE);
    expect(rn.__native.show).toHaveBeenCalledTimes(2);
  });

  it('keeps show() pending on an error raised while the SDK UI is running', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const pending = Rolla.show(CONFIG);
    await flush();

    rn.__emit('onError', {
      code: 'FLUTTER_ERROR',
      message: 'Flutter error [x]: y',
      presentationFailed: false,
    });

    await expect(
      Promise.race([pending, flush().then(() => 'still pending')])
    ).resolves.toBe('still pending');
    expect(warn).toHaveBeenCalledTimes(1);

    rn.__emit('onClose', CLOSE);
    await expect(pending).resolves.toEqual(CLOSE);
    warn.mockRestore();
  });

  it('passes the configuration and transition to native, defaulting the transition', async () => {
    const first = Rolla.show(CONFIG);
    await flush();
    rn.__emit('onClose', CLOSE);
    await first;

    const second = Rolla.show(CONFIG, { transition: 'fade' });
    await flush();
    rn.__emit('onClose', CLOSE);
    await second;

    expect(rn.__native.show).toHaveBeenNthCalledWith(1, CONFIG, 'default');
    expect(rn.__native.show).toHaveBeenNthCalledWith(2, CONFIG, 'fade');
  });

  it('rejects a second show() while one is in flight without calling native', async () => {
    const pending = Rolla.show(CONFIG);
    await flush();

    await expect(Rolla.show(CONFIG)).rejects.toMatchObject({
      code: 'ALREADY_PRESENTING',
    });
    expect(rn.__native.show).toHaveBeenCalledTimes(1);

    rn.__emit('onClose', CLOSE);
    await expect(pending).resolves.toEqual(CLOSE);
  });

  it('propagates a native rejection and clears the in-flight state', async () => {
    rn.__native.show.mockRejectedValueOnce(
      Object.assign(new Error("Missing required field 'token'."), {
        code: 'INVALID_CONFIG',
      })
    );

    await expect(Rolla.show(CONFIG)).rejects.toMatchObject({
      code: 'INVALID_CONFIG',
    });
    expect(rn.__listenerCount('onClose')).toBe(0);
    expect(rn.__listenerCount('onError')).toBe(0);

    const next = Rolla.show(CONFIG);
    await flush();
    rn.__emit('onClose', CLOSE);
    await expect(next).resolves.toEqual(CLOSE);
  });
});

describe('session', () => {
  it('accepts a configuration without environment (native defaults to rnd)', async () => {
    const pending = Rolla.show(MINIMAL_CONFIG);
    await flush();
    rn.__emit('onClose', CLOSE);
    await expect(pending).resolves.toEqual(CLOSE);
    expect(rn.__native.show).toHaveBeenLastCalledWith(
      MINIMAL_CONFIG,
      'default'
    );
  });

  it('clears the session against the running engine, or warms one up from the given configuration', async () => {
    await Rolla.clearSession();
    expect(rn.__native.clearSession).toHaveBeenLastCalledWith(null);

    await Rolla.clearSession(CONFIG);
    expect(rn.__native.clearSession).toHaveBeenLastCalledWith(CONFIG);
  });

  it('surfaces the native NO_ACTIVE_SESSION rejection of a cold clearSession()', async () => {
    rn.__native.clearSession.mockRejectedValueOnce(
      Object.assign(new Error('clearSession needs a running engine'), {
        code: 'NO_ACTIVE_SESSION',
      })
    );
    await expect(Rolla.clearSession()).rejects.toMatchObject({
      code: 'NO_ACTIVE_SESSION',
    });
  });
});

describe('headless and navigation entry points', () => {
  it('passes the configuration and includeSamples through to native', async () => {
    await expect(Rolla.syncHealthData(CONFIG)).resolves.toMatchObject({
      outcome: 'skipped',
      skipReason: 'noBandPaired',
    });
    expect(rn.__native.syncHealthData).toHaveBeenLastCalledWith(
      CONFIG,
      false,
      false
    );

    await Rolla.syncHealthData(CONFIG, { includeSamples: true });
    expect(rn.__native.syncHealthData).toHaveBeenLastCalledWith(
      CONFIG,
      true,
      false
    );

    await Rolla.syncHealthData(CONFIG, { requestPermissions: true });
    expect(rn.__native.syncHealthData).toHaveBeenLastCalledWith(
      CONFIG,
      false,
      true
    );
  });

  it('resolves a partial sync with its per-stream results as native encoded them', async () => {
    const partial: RollaSyncResult = {
      outcome: 'partial',
      hasNewData: true,
      source: 'appleHealth',
      error: 'workouts: upload failed',
      streamResults: [
        { stream: 'heartRate', status: 'uploaded' },
        { stream: 'workouts', status: 'failed', error: 'upload failed' },
        {
          stream: 'weight',
          status: 'permissionRequired',
          error: 'HKQuantityTypeIdentifierBodyMass',
        },
      ],
    };
    rn.__native.syncHealthData.mockResolvedValueOnce(partial);
    await expect(Rolla.syncHealthData(CONFIG)).resolves.toEqual(partial);
  });

  it('passes the 0.2.4 configuration fields to native', async () => {
    const config: RollaConfiguration = {
      ...CONFIG,
      disabledModules: ['activityTracking', 'notifications'],
      disabledDataSources: ['band'],
    };
    await Rolla.openScreen(config, 'home');
    expect(rn.__native.openScreen).toHaveBeenLastCalledWith(
      config,
      'home',
      'default'
    );
  });

  it('passes the 0.2.1 configuration fields to native', async () => {
    const config: RollaConfiguration = {
      ...CONFIG,
      disabledModules: ['referrals'],
      showAddButton: false,
    };
    await Rolla.openScreen(config, 'home');
    expect(rn.__native.openScreen).toHaveBeenLastCalledWith(
      config,
      'home',
      'default'
    );
  });

  it('passes the 0.2.0 configuration fields and the nutrition screen to native', async () => {
    const config: RollaConfiguration = {
      ...CONFIG,
      disabledModules: ['groupActivities', 'nutrition'],
      oauthCallbackScheme: 'acme-health',
    };
    await Rolla.openScreen(config, 'nutrition');
    expect(rn.__native.openScreen).toHaveBeenLastCalledWith(
      config,
      'nutrition',
      'default'
    );
  });

  it('opens a screen with the default transition unless one is given', async () => {
    await expect(Rolla.openScreen(CONFIG, 'goals')).resolves.toBe('opened');
    expect(rn.__native.openScreen).toHaveBeenLastCalledWith(
      CONFIG,
      'goals',
      'default'
    );

    await Rolla.openScreen(CONFIG, 'insights', { transition: 'fade' });
    expect(rn.__native.openScreen).toHaveBeenLastCalledWith(
      CONFIG,
      'insights',
      'fade'
    );
  });

  it('opens the activities screen', async () => {
    await Rolla.openScreen(CONFIG, 'activities');
    expect(rn.__native.openScreen).toHaveBeenLastCalledWith(
      CONFIG,
      'activities',
      'default'
    );
  });

  it('opens an activity review and resolves notFound as native answers it', async () => {
    rn.__native.openActivityReview.mockResolvedValueOnce('notFound');
    await expect(Rolla.openActivityReview(CONFIG, 'act-42')).resolves.toBe(
      'notFound'
    );
    expect(rn.__native.openActivityReview).toHaveBeenLastCalledWith(
      CONFIG,
      'act-42',
      'default'
    );

    await Rolla.openActivityReview(CONFIG, 'act-43', { transition: 'fade' });
    expect(rn.__native.openActivityReview).toHaveBeenLastCalledWith(
      CONFIG,
      'act-43',
      'fade'
    );
  });

  it('opens metric and score details on the day range unless one is given', async () => {
    await Rolla.openMetricDetail(CONFIG, 'restingHeartRate');
    expect(rn.__native.openMetricDetail).toHaveBeenLastCalledWith(
      CONFIG,
      'restingHeartRate',
      'day',
      'default'
    );
    await Rolla.openMetricDetail(CONFIG, 'steps', {
      range: 'thirtyDays',
      transition: 'fade',
    });
    expect(rn.__native.openMetricDetail).toHaveBeenLastCalledWith(
      CONFIG,
      'steps',
      'thirtyDays',
      'fade'
    );

    await Rolla.openScoreDetail(CONFIG, 'readiness');
    expect(rn.__native.openScoreDetail).toHaveBeenLastCalledWith(
      CONFIG,
      'readiness',
      'day',
      'default'
    );
    await Rolla.openScoreDetail(CONFIG, 'health', { range: 'year' });
    expect(rn.__native.openScoreDetail).toHaveBeenLastCalledWith(
      CONFIG,
      'health',
      'year',
      'default'
    );
  });
});

describe('data sources', () => {
  it('passes showDataSourceScreens through with the configuration', async () => {
    const config: RollaConfiguration = {
      ...CONFIG,
      showDataSourceScreens: false,
    };
    await Rolla.getDataSources(config);
    expect(rn.__native.getDataSources).toHaveBeenLastCalledWith(config);
  });

  it('resolves the status as native encoded it', async () => {
    const status: RollaDataSourcesStatus = {
      primarySource: 'appleHealth',
      sources: [
        {
          source: 'appleHealth',
          isAvailable: true,
          isConnected: true,
          isPrimary: true,
          connectedAt: '2026-12-01T08:00:00.000Z',
          historicalImport: {
            state: 'eligible',
            from: '2026-06-01T00:00:00.000Z',
            to: '2026-12-01T00:00:00.000Z',
            canStart: true,
          },
        },
        {
          source: 'garmin',
          isAvailable: true,
          isConnected: false,
          isPrimary: false,
        },
        {
          source: 'oura',
          isAvailable: true,
          isConnected: true,
          isPrimary: false,
          historicalImport: {
            state: 'failed',
            from: '2026-06-01T00:00:00.000Z',
            to: '2026-12-01T00:00:00.000Z',
            canStart: true,
            errorCode: 'provider_unavailable',
          },
        },
      ],
    };
    rn.__native.getDataSources.mockResolvedValueOnce(status);
    await expect(Rolla.getDataSources(CONFIG)).resolves.toEqual(status);
  });

  it('connects as primary unless told otherwise', async () => {
    await Rolla.connectDataSource(CONFIG, 'garmin');
    expect(rn.__native.connectDataSource).toHaveBeenLastCalledWith(
      CONFIG,
      'garmin',
      true
    );

    await Rolla.connectDataSource(CONFIG, 'oura', { setAsPrimary: false });
    expect(rn.__native.connectDataSource).toHaveBeenLastCalledWith(
      CONFIG,
      'oura',
      false
    );
  });

  it('passes the source to the action and import methods', async () => {
    await Rolla.disconnectDataSource(CONFIG, 'garmin');
    expect(rn.__native.disconnectDataSource).toHaveBeenLastCalledWith(
      CONFIG,
      'garmin'
    );
    await Rolla.setPrimaryDataSource(CONFIG, 'oura');
    expect(rn.__native.setPrimaryDataSource).toHaveBeenLastCalledWith(
      CONFIG,
      'oura'
    );
    await expect(
      Rolla.startHistoricalImport(CONFIG, 'oura')
    ).resolves.toMatchObject({ phase: 'cloudStarted' });
    expect(rn.__native.startHistoricalImport).toHaveBeenLastCalledWith(
      CONFIG,
      'oura'
    );
    await Rolla.skipHistoricalImport(CONFIG, 'healthConnect');
    expect(rn.__native.skipHistoricalImport).toHaveBeenLastCalledWith(
      CONFIG,
      'healthConnect'
    );
  });

  it('delivers connect results and import progress to listeners', () => {
    const connects: RollaConnectResult[] = [];
    const steps: RollaHistoricalImportProgress[] = [];
    const connectSub = Rolla.addListener('onDataSourceConnectFinished', (r) =>
      connects.push(r)
    );
    const progressSub = Rolla.addListener('onHistoricalImportProgress', (p) =>
      steps.push(p)
    );

    const result: RollaConnectResult = {
      source: 'healthConnect',
      outcome: 'connected',
      isPrimary: true,
      exerciseRoutePermissionMissing: true,
    };
    const step: RollaHistoricalImportProgress = {
      source: 'healthConnect',
      phase: 'running',
      stage: 'sleep',
      stageIndex: 3,
      stageCount: 7,
      fraction: 0.5,
      anyDataImported: true,
    };
    rn.__emit('onDataSourceConnectFinished', result);
    rn.__emit('onHistoricalImportProgress', step);

    expect(connects).toEqual([result]);
    expect(steps).toEqual([step]);
    connectSub.remove();
    progressSub.remove();
  });
});

describe('notification targets', () => {
  it("maps the native 'none' sentinel to null", async () => {
    await expect(Rolla.getInitialNotificationTarget()).resolves.toBeNull();
    await expect(Rolla.notificationTarget({ foo: 'bar' })).resolves.toBeNull();
    expect(rn.__native.notificationTarget).toHaveBeenCalledWith({ foo: 'bar' });
  });

  it('passes screen and app-settings targets through typed', async () => {
    rn.__native.getInitialNotificationTarget.mockResolvedValueOnce({
      kind: 'screen',
      screen: 'resume',
    });
    await expect(Rolla.getInitialNotificationTarget()).resolves.toEqual({
      kind: 'screen',
      screen: 'resume',
    });

    rn.__native.notificationTarget.mockResolvedValueOnce({
      kind: 'appSettings',
    });
    await expect(Rolla.notificationTarget({})).resolves.toEqual({
      kind: 'appSettings',
    });
  });
});

describe('Rolla.addListener()', () => {
  it('reports subscriptions to native so taps can be queued while nothing listens', () => {
    const sub = Rolla.addListener('onNotificationTap', () => {});
    expect(rn.__native.addListener).toHaveBeenCalledWith('onNotificationTap');
    expect(rn.__listenerCount('onNotificationTap')).toBe(1);

    sub.remove();
    expect(rn.__native.removeListeners).toHaveBeenCalledWith(1);
    expect(rn.__listenerCount('onNotificationTap')).toBe(0);
  });

  it('delivers the access status to onAccessChanged listeners', () => {
    const received: RollaAccessStatus[] = [];
    const sub = Rolla.addListener('onAccessChanged', (status) => {
      received.push(status);
    });
    const status: RollaAccessStatus = {
      gateEnabled: true,
      state: 'expired',
      accessEndsAt: '2026-10-31T23:59:59.000Z',
      unlimited: false,
      isLocked: true,
    };
    rn.__emit('onAccessChanged', status);
    expect(received).toEqual([status]);
    sub.remove();
  });

  it('rejects event names the wrapper does not emit', () => {
    expect(() =>
      Rolla.addListener('onSomethingElse' as never, () => {})
    ).toThrow(/Unknown event/);
  });
});
