#import "RollaWrapper.h"
#import <ReactCommon/RCTTurboModule.h>
#import <RollaWrapper/RollaWrapper-Swift.h>

// The native SDK pin is injected by RollaWrapper.podspec from package.json's
// `nativeSdkVersion` (GCC_PREPROCESSOR_DEFINITIONS), so the version this module
// reports is the version the podspec links — never a second hand-kept literal.
#ifndef ROLLA_NATIVE_SDK_VERSION
#error "ROLLA_NATIVE_SDK_VERSION is not defined. RollaWrapper.podspec injects it from package.json `nativeSdkVersion`."
#endif
#define ROLLA_STRINGIFY(x) #x
#define ROLLA_STRINGIFY_EXPAND(x) ROLLA_STRINGIFY(x)
static NSString *const kNativeSdkVersion = @ROLLA_STRINGIFY_EXPAND(ROLLA_NATIVE_SDK_VERSION);

static NSString *const kEventClose          = @"onClose";
static NSString *const kEventError          = @"onError";
static NSString *const kEventTokenRefreshed = @"onTokenRefreshed";
static NSString *const kEventTokenExpired   = @"onTokenExpired";
static NSString *const kEventNotificationTap = @"onNotificationTap";

// Observational SDK events, emitted with the payloads RollaBridge encodes.
static NSArray<NSString *> *RollaObservationalEvents(void) {
  return @[
    @"onSyncHealthDataCompleted",
    @"onUiSyncCompleted",
    @"onActivityCompleted",
    @"onActivityStarted",
    @"onActivityRemoved",
    @"onBandPaired",
    @"onBandUnpaired",
    @"onBandConnected",
    @"onBandDisconnected",
    @"onPrimarySourceChanged",
    @"onGoalsChanged",
    @"onProfileUpdated",
    @"onAccessChanged",
    @"onDataSourceConnectFinished",
    @"onHistoricalImportProgress",
  ];
}

// Matches RollaBridgeError.codeUserInfoKey on the Swift side.
static NSString *const kBridgeErrorCodeKey  = @"code";

@interface RollaWrapper () <RollaBridgeListener>
@property (nonatomic, strong) RollaBridge *rollaBridge;
@property (nonatomic, assign) BOOL hasListeners;
@end

@implementation RollaWrapper

RCT_EXPORT_MODULE()

- (instancetype)init {
  if ((self = [super init])) {
    _rollaBridge = [[RollaBridge alloc] init];
    _rollaBridge.listener = self;
    // Notification taps forwarded by the host's AppDelegate reach JS through
    // this module while it is alive.
    RollaBridgeNotifications.listener = self;
  }
  return self;
}

+ (BOOL)requiresMainQueueSetup {
  return YES;
}

- (NSArray<NSString *> *)supportedEvents {
  NSMutableArray<NSString *> *events = [@[ kEventClose, kEventError, kEventTokenRefreshed,
                                           kEventTokenExpired, kEventNotificationTap ] mutableCopy];
  [events addObjectsFromArray:RollaObservationalEvents()];
  return events;
}

- (void)startObserving {
  self.hasListeners = YES;
}

- (void)stopObserving {
  self.hasListeners = NO;
}

- (void)invalidate {
  if (RollaBridgeNotifications.listener == self) {
    RollaBridgeNotifications.listener = nil;
  }
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge invalidate];
  });
  [super invalidate];
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeRollaWrapperSpecJSI>(params);
}

#pragma mark - Helpers

- (UIViewController *)topPresentedViewController {
  UIWindowScene *foreground = nil;
  for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
    if (![scene isKindOfClass:[UIWindowScene class]]) continue;
    UIWindowScene *ws = (UIWindowScene *)scene;
    if (ws.activationState == UISceneActivationStateForegroundActive) {
      foreground = ws;
      break;
    }
    if (foreground == nil) foreground = ws;
  }
  if (foreground == nil) return nil;

  UIWindow *keyWindow = nil;
  for (UIWindow *w in foreground.windows) {
    if (w.isKeyWindow) { keyWindow = w; break; }
  }
  if (keyWindow == nil) keyWindow = foreground.windows.firstObject;

  UIViewController *top = keyWindow.rootViewController;
  while (top.presentedViewController != nil) {
    top = top.presentedViewController;
  }
  return top;
}

/// Rejects with the JS code the Swift side attached to the error.
static void RollaReject(RCTPromiseRejectBlock reject, NSError *error, NSString *fallbackCode) {
  NSString *code = error.userInfo[kBridgeErrorCodeKey] ?: fallbackCode;
  NSString *message = error.localizedDescription ?: @"An unknown error occurred.";
  reject(code, message, error);
}

#pragma mark - NativeRollaWrapperSpec: presentation

- (void)show:(NSDictionary *)config
  transition:(NSString *)transition
     resolve:(RCTPromiseResolveBlock)resolve
      reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    UIViewController *presenter = [self topPresentedViewController];
    if (presenter == nil) {
      reject(@"NO_PRESENTER", @"Unable to find a view controller to present from.", nil);
      return;
    }

    // Configuration parsing and the already-presenting guard live in Swift;
    // both surface here as an NSError carrying the JS rejection code.
    NSError *error = nil;
    BOOL started = [self.rollaBridge showWithConfig:config
                                         transition:transition ?: @"default"
                                          presenter:presenter
                                              error:&error];
    if (!started) {
      RollaReject(reject, error, @"SHOW_FAILED");
      return;
    }
    resolve(nil);
  });
}

- (void)dismiss:(RCTPromiseResolveBlock)resolve
         reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge dismiss];
    resolve(nil);
  });
}

- (void)updateToken:(NSString *)token
       refreshToken:(NSString *)refreshToken
          expiresIn:(NSNumber *)expiresIn
            resolve:(RCTPromiseResolveBlock)resolve
             reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge updateToken:token
                refreshToken:refreshToken
                   expiresIn:expiresIn
                  completion:^(NSError *_Nullable error) {
      if (error != nil) {
        RollaReject(reject, error, @"UPDATE_TOKEN_FAILED");
      } else {
        resolve(nil);
      }
    }];
  });
}

- (void)clearSession:(NSDictionary *)config
             resolve:(RCTPromiseResolveBlock)resolve
              reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge clearSessionWithConfig:config
                                  completion:^(NSError *_Nullable error) {
      if (error != nil) {
        RollaReject(reject, error, @"CLEAR_SESSION_FAILED");
      } else {
        resolve(nil);
      }
    }];
  });
}

- (void)destroyEngine:(RCTPromiseResolveBlock)resolve
               reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge destroyEngine];
    resolve(nil);
  });
}

- (void)isPresenting:(RCTPromiseResolveBlock)resolve
              reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    resolve(@(self.rollaBridge.isPresenting));
  });
}

- (void)getNativeSdkVersion:(RCTPromiseResolveBlock)resolve
                     reject:(RCTPromiseRejectBlock)reject
{
  resolve(kNativeSdkVersion);
}

#pragma mark - NativeRollaWrapperSpec: headless

- (void)warmUpEngine:(NSDictionary *)config
             resolve:(RCTPromiseResolveBlock)resolve
              reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge warmUpEngineWithConfig:config completion:^(NSError *_Nullable error) {
      if (error != nil) {
        RollaReject(reject, error, @"UNKNOWN");
      } else {
        resolve(nil);
      }
    }];
  });
}

- (void)syncHealthData:(NSDictionary *)config
        includeSamples:(BOOL)includeSamples
    requestPermissions:(BOOL)requestPermissions
               resolve:(RCTPromiseResolveBlock)resolve
                reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge syncHealthDataWithConfig:config
                                includeSamples:includeSamples
                            requestPermissions:requestPermissions
                                    completion:^(NSDictionary *_Nullable result, NSError *_Nullable error) {
      if (error != nil) {
        RollaReject(reject, error, @"UNKNOWN");
      } else {
        resolve(result);
      }
    }];
  });
}

- (void)getBandBatteryLevel:(NSDictionary *)config
                    resolve:(RCTPromiseResolveBlock)resolve
                     reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge getBandBatteryLevelWithConfig:config
                                         completion:^(NSDictionary *_Nullable result, NSError *_Nullable error) {
      if (error != nil) {
        RollaReject(reject, error, @"UNKNOWN");
      } else {
        resolve(result);
      }
    }];
  });
}

- (void)getPairedBandInfo:(NSDictionary *)config
                  resolve:(RCTPromiseResolveBlock)resolve
                   reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge getPairedBandInfoWithConfig:config
                                       completion:^(NSDictionary *_Nullable result, NSError *_Nullable error) {
      if (error != nil) {
        RollaReject(reject, error, @"UNKNOWN");
      } else {
        resolve(result);
      }
    }];
  });
}

#pragma mark - NativeRollaWrapperSpec: data sources

/// Resolves a data-source call's typed result, or rejects with the code the
/// Swift side attached (`INVALID_CONFIG`, or the SDK's `RollaError.code`).
static void (^RollaSettle(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject))(NSDictionary *_Nullable, NSError *_Nullable) {
  return ^(NSDictionary *_Nullable result, NSError *_Nullable error) {
    if (error != nil) {
      RollaReject(reject, error, @"UNKNOWN");
    } else {
      resolve(result);
    }
  };
}

- (void)getDataSources:(NSDictionary *)config
               resolve:(RCTPromiseResolveBlock)resolve
                reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge getDataSourcesWithConfig:config completion:RollaSettle(resolve, reject)];
  });
}

- (void)connectDataSource:(NSDictionary *)config
                   source:(NSString *)source
             setAsPrimary:(BOOL)setAsPrimary
                  resolve:(RCTPromiseResolveBlock)resolve
                   reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge connectDataSourceWithConfig:config
                                           source:source
                                     setAsPrimary:setAsPrimary
                                       completion:RollaSettle(resolve, reject)];
  });
}

- (void)disconnectDataSource:(NSDictionary *)config
                      source:(NSString *)source
                     resolve:(RCTPromiseResolveBlock)resolve
                      reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge disconnectDataSourceWithConfig:config source:source completion:RollaSettle(resolve, reject)];
  });
}

- (void)setPrimaryDataSource:(NSDictionary *)config
                      source:(NSString *)source
                     resolve:(RCTPromiseResolveBlock)resolve
                      reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge setPrimaryDataSourceWithConfig:config source:source completion:RollaSettle(resolve, reject)];
  });
}

- (void)startHistoricalImport:(NSDictionary *)config
                       source:(NSString *)source
                      resolve:(RCTPromiseResolveBlock)resolve
                       reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge startHistoricalImportWithConfig:config source:source completion:RollaSettle(resolve, reject)];
  });
}

- (void)skipHistoricalImport:(NSDictionary *)config
                      source:(NSString *)source
                     resolve:(RCTPromiseResolveBlock)resolve
                      reject:(RCTPromiseRejectBlock)reject
{
  dispatch_async(dispatch_get_main_queue(), ^{
    [self.rollaBridge skipHistoricalImportWithConfig:config source:source completion:RollaSettle(resolve, reject)];
  });
}

#pragma mark - NativeRollaWrapperSpec: navigation and notifications

/// Shared body of the open entry points: finds the presenter, then hands the
/// bridge a completion that settles the promise with the status name.
- (void)openWithResolve:(RCTPromiseResolveBlock)resolve
                 reject:(RCTPromiseRejectBlock)reject
                   call:(void (^)(UIViewController *presenter,
                                  void (^completion)(NSString *_Nullable, NSError *_Nullable)))call
{
  dispatch_async(dispatch_get_main_queue(), ^{
    UIViewController *presenter = [self topPresentedViewController];
    if (presenter == nil) {
      reject(@"NO_PRESENTER", @"Unable to find a view controller to present from.", nil);
      return;
    }
    call(presenter, ^(NSString *_Nullable status, NSError *_Nullable error) {
      if (error != nil) {
        RollaReject(reject, error, @"UNKNOWN");
      } else {
        resolve(status);
      }
    });
  });
}

- (void)openScreen:(NSDictionary *)config
            screen:(NSString *)screen
        transition:(NSString *)transition
           resolve:(RCTPromiseResolveBlock)resolve
            reject:(RCTPromiseRejectBlock)reject
{
  [self openWithResolve:resolve reject:reject call:^(UIViewController *presenter, void (^completion)(NSString *, NSError *)) {
    [self.rollaBridge openScreenWithConfig:config
                                    screen:screen
                                transition:transition ?: @"default"
                                 presenter:presenter
                                completion:completion];
  }];
}

- (void)openActivityReview:(NSDictionary *)config
                activityId:(NSString *)activityId
                transition:(NSString *)transition
                   resolve:(RCTPromiseResolveBlock)resolve
                    reject:(RCTPromiseRejectBlock)reject
{
  [self openWithResolve:resolve reject:reject call:^(UIViewController *presenter, void (^completion)(NSString *, NSError *)) {
    [self.rollaBridge openActivityReviewWithConfig:config
                                        activityId:activityId
                                        transition:transition ?: @"default"
                                         presenter:presenter
                                        completion:completion];
  }];
}

- (void)openMetricDetail:(NSDictionary *)config
                  metric:(NSString *)metric
                   range:(NSString *)range
              transition:(NSString *)transition
                 resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject
{
  [self openWithResolve:resolve reject:reject call:^(UIViewController *presenter, void (^completion)(NSString *, NSError *)) {
    [self.rollaBridge openMetricDetailWithConfig:config
                                          metric:metric
                                           range:range ?: @"day"
                                      transition:transition ?: @"default"
                                       presenter:presenter
                                      completion:completion];
  }];
}

- (void)openScoreDetail:(NSDictionary *)config
                  score:(NSString *)score
                  range:(NSString *)range
             transition:(NSString *)transition
                resolve:(RCTPromiseResolveBlock)resolve
                 reject:(RCTPromiseRejectBlock)reject
{
  [self openWithResolve:resolve reject:reject call:^(UIViewController *presenter, void (^completion)(NSString *, NSError *)) {
    [self.rollaBridge openScoreDetailWithConfig:config
                                          score:score
                                          range:range ?: @"day"
                                     transition:transition ?: @"default"
                                      presenter:presenter
                                     completion:completion];
  }];
}

- (void)getInitialNotificationTarget:(RCTPromiseResolveBlock)resolve
                              reject:(RCTPromiseRejectBlock)reject
{
  resolve([RollaBridgeNotifications consumePendingTarget]);
}

- (void)notificationTarget:(NSDictionary *)payload
                   resolve:(RCTPromiseResolveBlock)resolve
                    reject:(RCTPromiseRejectBlock)reject
{
  resolve([RollaBridgeNotifications resolveUserInfo:payload ?: @{}]);
}

// `RCTEventEmitter` provides `addListener:` and `removeListeners:` matching
// the codegen protocol selectors — no overrides needed.

#pragma mark - RollaBridgeListener

- (void)rollaBridgeDidCloseWithReason:(NSString *)reason detail:(NSString * _Nullable)detail {
  if (!self.hasListeners) return;
  NSMutableDictionary *payload = [@{ @"reason": reason } mutableCopy];
  if (detail != nil) payload[@"detail"] = detail;
  [self sendEventWithName:kEventClose body:payload];
}

- (void)rollaBridgeDidFailWithCode:(NSString *)code
                           message:(NSString *)message
                presentationFailed:(BOOL)presentationFailed {
  if (!self.hasListeners) return;
  [self sendEventWithName:kEventError
                     body:@{ @"code": code,
                             @"message": message,
                             @"presentationFailed": @(presentationFailed) }];
}

- (void)rollaBridgeDidRefreshTokenWithToken:(NSString *)token
                                refreshToken:(NSString * _Nullable)refreshToken
                                   expiresIn:(NSNumber * _Nullable)expiresIn {
  if (!self.hasListeners) return;
  NSMutableDictionary *payload = [@{ @"token": token } mutableCopy];
  if (refreshToken != nil) payload[@"refreshToken"] = refreshToken;
  if (expiresIn != nil) payload[@"expiresIn"] = expiresIn;
  [self sendEventWithName:kEventTokenRefreshed body:payload];
}

- (void)rollaBridgeDidRequestTokenRefresh {
  if (!self.hasListeners) return;
  [self sendEventWithName:kEventTokenExpired body:@{}];
}

- (void)rollaBridgeDidReceiveEventWithName:(NSString *)name payload:(NSDictionary *)payload {
  if (!self.hasListeners) return;
  [self sendEventWithName:name body:payload];
}

- (BOOL)rollaBridgeDidReceiveNotificationTapWithPayload:(NSDictionary *)payload {
  if (!self.hasListeners) return NO;
  [self sendEventWithName:kEventNotificationTap body:payload];
  return YES;
}

@end
