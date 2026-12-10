import { getDashboardActivities } from "@/lib/dashboardActivity";
import { getDashboardAdminUser } from "@/lib/dashboardAdminAuth";
import DashboardNotificationState from "@/models/DashboardNotificationState";

const RECENT_WINDOW_MS = 24 * 60 * 60 * 1000;
const NOTIFICATION_STATUSES = [
  "unread",
  "read",
  "in_progress",
  "completed",
  "not_applicable",
];

function getNotificationStateId(notification) {
  return `${notification.id}:${notification.createdAt}`;
}

async function getRecentNotifications() {
  const to = new Date();
  const from = new Date(to.getTime() - RECENT_WINDOW_MS);
  return getDashboardActivities(from, to);
}

export async function GET(request) {
  try {
    const result = await getDashboardAdminUser(request);
    if (result.response) return result.response;

    const notifications = await getRecentNotifications();
    const stateIds = notifications.map(getNotificationStateId);
    const states = stateIds.length
      ? await DashboardNotificationState.find({
          adminId: result.user._id,
          notificationId: { $in: stateIds },
        })
          .select("notificationId status")
          .lean()
      : [];
    const statesByNotification = new Map(
      states.map((state) => [state.notificationId, state.status])
    );
    const notificationsWithState = notifications.map((notification) => {
      const stateId = getNotificationStateId(notification);
      return {
        ...notification,
        stateId,
        status: statesByNotification.get(stateId) || "unread",
      };
    });

    return Response.json(
      { notifications: notificationsWithState },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Dashboard notifications error:", error);
    return Response.json(
      { error: "Unable to load recent notifications" },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const result = await getDashboardAdminUser(request);
    if (result.response) return result.response;

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Invalid JSON request body" },
        { status: 400 }
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      typeof body.stateId !== "string" ||
      body.stateId.length > 256 ||
      !NOTIFICATION_STATUSES.includes(body.status)
    ) {
      return Response.json(
        { error: "A valid notification and status are required" },
        { status: 400 }
      );
    }

    const notifications = await getRecentNotifications();
    const notification = notifications.find(
      (item) => getNotificationStateId(item) === body.stateId
    );
    if (!notification) {
      return Response.json(
        { error: "This notification is no longer available" },
        { status: 404 }
      );
    }

    const state = await DashboardNotificationState.findOneAndUpdate(
      {
        adminId: result.user._id,
        notificationId: body.stateId,
      },
      {
        $set: { status: body.status },
        $setOnInsert: {
          adminId: result.user._id,
          notificationId: body.stateId,
        },
      },
      {
        returnDocument: "after",
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).select("notificationId status");

    return Response.json(
      {
        notification: {
          stateId: state.notificationId,
          status: state.status,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Dashboard notification update error:", error);
    return Response.json(
      { error: "Unable to update notification status" },
      { status: 500 }
    );
  }
}
