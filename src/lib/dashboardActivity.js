import Blog from "@/models/Blog";
import CareerApplication from "@/models/CareerApplication";
import Client from "@/models/Client";
import Contact from "@/models/Contact";
import Project from "@/models/Project";
import User from "@/models/User";

const ACTIVITY_SOURCES = [
  {
    Model: Client,
    module: "clients",
    type: "client",
    createdTitle: "New client added",
    updatedTitle: "Client updated",
    select: "companyName",
    description: (record) => record.companyName || "Client record",
    href: "/dashboard/clients",
  },
  {
    Model: Project,
    module: "projects",
    type: "project",
    createdTitle: "Project created",
    updatedTitle: "Project updated",
    select: "projectName projectId",
    description: (record) => record.projectName || record.projectId || "Project record",
    href: "/dashboard/projects",
  },
  {
    Model: Contact,
    module: "inquiries",
    type: "inquiry",
    createdTitle: "New inquiry received",
    updatedTitle: "Inquiry updated",
    select: "name company subject",
    description: (record) =>
      [record.name, record.company, record.subject].filter(Boolean).join(" · ") || "Inquiry record",
    href: "/dashboard/inquiries",
  },
  {
    Model: User,
    module: "user-management",
    type: "user",
    createdTitle: "New user registered",
    updatedTitle: "User updated",
    select: "name",
    description: (record) => record.name || "User record",
    href: "/dashboard/manage-users",
  },
  {
    Model: Blog,
    module: "blogs",
    type: "blog",
    createdTitle: "Blog published",
    updatedTitle: "Blog updated",
    select: "title",
    description: (record) => record.title || "Blog post",
    href: "/dashboard/blogs",
  },
  {
    Model: CareerApplication,
    module: "careers",
    type: "career",
    createdTitle: "New career application",
    updatedTitle: "Career application updated",
    select: "fullName jobTitle",
    description: (record) =>
      [record.fullName, record.jobTitle].filter(Boolean).join(" · ") ||
      "Career application",
    href: "/dashboard/careers",
  },
];

export async function getDashboardActivities(from, to, access = null) {
  const dateRange = { $gte: from, $lt: to };
  const dateQuery = {
    $or: [{ createdAt: dateRange }, { updatedAt: dateRange }],
  };
  const sources = ACTIVITY_SOURCES.filter(
    (source) =>
      !access ||
      access.isAdmin ||
      access.modules.includes(source.module)
  );

  const sourceActivities = await Promise.all(
    sources.map(async (source) => {
      let accessFilter = {};
      if (access && !access.isAdmin) {
        if (source.module === "projects") {
          accessFilter = {
            $or: [
              { assignedUserIds: access.user._id },
              { managerUserId: access.user._id },
            ],
          };
        } else if (source.module !== "user-management") {
          accessFilter = { assignedUserIds: access.user._id };
        }
      }

      const query = Object.keys(accessFilter).length
        ? { $and: [dateQuery, accessFilter] }
        : dateQuery;
      const records = await source.Model.find(query)
        .select(`_id createdAt updatedAt ${source.select}`)
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(30)
        .lean();

      return records.flatMap((record) => {
        const createdAt = record.createdAt ? new Date(record.createdAt) : null;
        const updatedAt = record.updatedAt ? new Date(record.updatedAt) : null;
        const createdInRange =
          createdAt && createdAt >= from && createdAt < to;
        const updatedInRange =
          updatedAt &&
          updatedAt > createdAt &&
          updatedAt >= from &&
          updatedAt < to &&
          !createdInRange;
        const occurredAt = updatedInRange ? updatedAt : createdAt;

        if (!occurredAt || (!createdInRange && !updatedInRange)) {
          return [];
        }

        return [
          {
            id: `${source.type}-${record._id}`,
            type: source.type,
            title: updatedInRange ? source.updatedTitle : source.createdTitle,
            description: source.description(record),
            createdAt: occurredAt.toISOString(),
            href: source.href,
          },
        ];
      });
    })
  );

  return sourceActivities
    .flat()
    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
    .slice(0, 30);
}
