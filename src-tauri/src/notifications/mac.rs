//! The notifications of macOS. It takes them from an app in a bundle that is signed as a whole, if only by itself, which is why
//! `tauri.conf.json` has the build signed.

use std::sync::{Mutex, PoisonError};

use block2::{DynBlock, RcBlock};
use objc2::rc::Retained;
use objc2::runtime::{Bool, NSObject, NSObjectProtocol, ProtocolObject};
use objc2::{AnyThread, DefinedClass, define_class, msg_send};
use objc2_foundation::{NSArray, NSBundle, NSError, NSSet, NSString};
use objc2_user_notifications::{
    UNAuthorizationOptions, UNAuthorizationStatus, UNMutableNotificationContent, UNNotification,
    UNNotificationAction, UNNotificationActionOptions, UNNotificationCategory,
    UNNotificationCategoryOptions, UNNotificationDefaultActionIdentifier,
    UNNotificationPresentationOptions, UNNotificationRequest, UNNotificationResponse,
    UNNotificationSettings, UNNotificationSound, UNUserNotificationCenter,
    UNUserNotificationCenterDelegate,
};
use std::ptr::NonNull;
use tauri::{AppHandle, Runtime};
use tokio::sync::oneshot;

use super::{Answered, Center, DONE, LATER, Notification, NotificationStanding, pressed};

/// The kind of notification that has the buttons of a reminder.
const WITH_BUTTONS: &str = "reminder";

/// What is called with the id of a notification that was pressed, and with the button if it was one.
type Press = Box<dyn Fn(&str, Option<&str>) + Send + Sync>;

define_class!(
    // SAFETY: NSObject has no rules for its subclasses, and this has no `Drop`.
    #[unsafe(super(NSObject))]
    #[name = "StranderNotifications"]
    #[ivars = Press]
    struct Delegate;

    unsafe impl NSObjectProtocol for Delegate {}

    unsafe impl UNUserNotificationCenterDelegate for Delegate {
        /// Shown too while the person is in Strander, where a reminder can be out of sight.
        #[unsafe(method(userNotificationCenter:willPresentNotification:withCompletionHandler:))]
        fn will_present(
            &self,
            _: &UNUserNotificationCenter,
            _: &UNNotification,
            answer: &DynBlock<dyn Fn(UNNotificationPresentationOptions)>,
        ) {
            answer.call((UNNotificationPresentationOptions::Banner
                | UNNotificationPresentationOptions::List
                | UNNotificationPresentationOptions::Sound,));
        }

        #[unsafe(method(userNotificationCenter:didReceiveNotificationResponse:withCompletionHandler:))]
        fn did_receive(
            &self,
            _: &UNUserNotificationCenter,
            response: &UNNotificationResponse,
            done: &DynBlock<dyn Fn()>,
        ) {
            let id = response.notification().request().identifier().to_string();
            let action = response.actionIdentifier();
            // SAFETY: it is a constant of the framework, which is loaded.
            let is_itself = *action == *unsafe { UNNotificationDefaultActionIdentifier };
            let button = (!is_itself).then(|| action.to_string());
            (self.ivars())(&id, button.as_deref());
            done.call(());
        }
    }
);

impl Delegate {
    fn new(press: Press) -> Retained<Self> {
        let this = Self::alloc().set_ivars(press);
        // SAFETY: `init` of NSObject takes nothing and gives the object.
        unsafe { msg_send![super(this), init] }
    }
}

pub(super) struct Mac;

impl Mac {
    /// Nothing for a program that is in no bundle, such as under `tauri dev`: macOS ends one that asks for its notifications.
    ///
    /// It is called before the app has finished to start, so that the press that started it is told too.
    pub(super) fn new<R: Runtime>(app: &AppHandle<R>) -> Option<Self> {
        let bundle = NSBundle::mainBundle();
        let is_app = bundle.bundlePath().to_string().ends_with(".app");
        if !is_app || bundle.bundleIdentifier().is_none() {
            return None;
        }
        let app = app.clone();
        let delegate = Delegate::new(Box::new(move |id, button| pressed(&app, id, button)));
        let center = UNUserNotificationCenter::currentNotificationCenter();
        center.setDelegate(Some(ProtocolObject::from_ref(&*delegate)));
        // The center does not keep it, and it is there for as long as the app.
        std::mem::forget(delegate);
        let button = |id: &str, title: &str| {
            UNNotificationAction::actionWithIdentifier_title_options(
                &NSString::from_str(id),
                &NSString::from_str(title),
                UNNotificationActionOptions::empty(),
            )
        };
        let buttons = [button(DONE, "Done"), button(LATER, "In 1 hour")];
        let category =
            UNNotificationCategory::categoryWithIdentifier_actions_intentIdentifiers_options(
                &NSString::from_str(WITH_BUTTONS),
                &NSArray::from_retained_slice(&buttons),
                &NSArray::new(),
                UNNotificationCategoryOptions::empty(),
            );
        center.setNotificationCategories(&NSSet::from_retained_slice(&[category]));
        Some(Self)
    }
}

/// Something that can be told once, by a block that could be called more often.
struct Once(Mutex<Option<oneshot::Sender<NotificationStanding>>>);

impl Once {
    fn tell(&self, standing: NotificationStanding) {
        let teller = self.0.lock().unwrap_or_else(PoisonError::into_inner).take();
        // Nobody waits any more when it fails.
        teller.map(|teller| teller.send(standing));
    }
}

/// Has `begin` ask the system, and waits for what it tells.
fn answer(begin: impl FnOnce(Once)) -> Answered {
    let (teller, told) = oneshot::channel();
    begin(Once(Mutex::new(Some(teller))));
    Box::pin(async move { told.await.unwrap_or(NotificationStanding::Unavailable) })
}

fn standing_of(status: UNAuthorizationStatus) -> NotificationStanding {
    match status {
        UNAuthorizationStatus::NotDetermined => NotificationStanding::Undecided,
        UNAuthorizationStatus::Denied => NotificationStanding::Refused,
        _ => NotificationStanding::Allowed,
    }
}

impl Center for Mac {
    fn standing(&self) -> Answered {
        answer(|once| {
            let block = RcBlock::new(move |settings: NonNull<UNNotificationSettings>| {
                // SAFETY: the system gives its settings, which live for as long as this runs.
                let settings = unsafe { settings.as_ref() };
                once.tell(standing_of(settings.authorizationStatus()));
            });
            UNUserNotificationCenter::currentNotificationCenter()
                .getNotificationSettingsWithCompletionHandler(&block);
        })
    }

    fn ask(&self) -> Answered {
        answer(|once| {
            let block = RcBlock::new(move |is_granted: Bool, error: *mut NSError| {
                // SAFETY: it is null or an error that lives for as long as this runs.
                if let Some(error) = unsafe { error.as_ref() } {
                    log::warn!("macOS takes no notifications: {}", error.code());
                }
                once.tell(if is_granted.as_bool() {
                    NotificationStanding::Allowed
                } else {
                    NotificationStanding::Refused
                });
            });
            UNUserNotificationCenter::currentNotificationCenter()
                .requestAuthorizationWithOptions_completionHandler(
                    UNAuthorizationOptions::Alert | UNAuthorizationOptions::Sound,
                    &block,
                );
        })
    }

    fn show(&self, notification: Notification) {
        let content = UNMutableNotificationContent::new();
        content.setTitle(&NSString::from_str(&notification.title));
        content.setBody(&NSString::from_str(&notification.body));
        content.setSound(Some(&UNNotificationSound::defaultSound()));
        if notification.has_buttons {
            content.setCategoryIdentifier(&NSString::from_str(WITH_BUTTONS));
        }
        let request = UNNotificationRequest::requestWithIdentifier_content_trigger(
            &NSString::from_str(&notification.id),
            &content,
            None,
        );
        let block = RcBlock::new(|error: *mut NSError| {
            // SAFETY: it is null or an error that lives for as long as this runs.
            if let Some(error) = unsafe { error.as_ref() } {
                log::error!("A notification could not be shown: {}", error.code());
            }
        });
        UNUserNotificationCenter::currentNotificationCenter()
            .addNotificationRequest_withCompletionHandler(&request, Some(&block));
    }

    fn withdraw(&self, ids: Vec<String>) {
        let ids: Vec<_> = ids.iter().map(|id| NSString::from_str(id)).collect();
        UNUserNotificationCenter::currentNotificationCenter()
            .removeDeliveredNotificationsWithIdentifiers(&NSArray::from_retained_slice(&ids));
    }
}
