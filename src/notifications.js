// Local medication reminders using the Notification API.
// These fire reliably while the app/browser is open or recently backgrounded.
// For guaranteed alerts hours after the app was last opened, see Step 5 (backend + Web Push).

export function isSupported() {
  return "Notification" in window;
}

export function permissionStatus() {
  return isSupported() ? Notification.permission : "unsupported";
}

export async function requestPermission() {
  if (!isSupported()) return "unsupported";
  return await Notification.requestPermission();
}

// Parses times like "8:00 AM", "1:00 PM", "13:00" into today's Date object.
// Returns null if it can't be parsed.
function parseTimeToday(timeStr) {
  if (!timeStr) return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?$/);
  if (!match) return null;

  let [, h, m, ampm] = match;
  h = parseInt(h, 10);
  m = parseInt(m, 10);

  if (ampm) {
    ampm = ampm.toUpperCase();
    if (ampm === "PM" && h !== 12) h += 12;
    if (ampm === "AM" && h === 12) h = 0;
  }

  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
  return target;
}

// Tracks active timers so we can clear/reschedule when meds change.
const activeTimers = new Map();

export function clearAllReminders() {
  activeTimers.forEach((id) => clearTimeout(id));
  activeTimers.clear();
}

function scheduleOne(med) {
  const target = parseTimeToday(med.time);
  if (!target) return;

  let delay = target.getTime() - Date.now();
  if (delay < 0) delay += 24 * 60 * 60 * 1000; // if time already passed today, schedule for tomorrow

  async function fire() {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const title = "Medication reminder";
      const options = {
        body: `Time for ${med.name}${med.dose ? " — " + med.dose : ""}`,
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag: `med-${med.id}`,
      };
      if (reg) reg.showNotification(title, options);
      else new Notification(title, options);
    } catch (err) {
      console.error("Failed to show reminder notification:", err);
    }
    // Reschedule for the same time tomorrow.
    const nextId = setTimeout(fire, 24 * 60 * 60 * 1000);
    activeTimers.set(med.id, nextId);
  }

  const timerId = setTimeout(fire, delay);
  activeTimers.set(med.id, timerId);
}

export function scheduleReminders(meds) {
  clearAllReminders();
  if (permissionStatus() !== "granted") return;
  meds.forEach(scheduleOne);
}
