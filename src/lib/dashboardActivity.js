import Blog from "@/models/Blog";
import Client from "@/models/Client";
import Contact from "@/models/Contact";
import Project from "@/models/Project";
import User from "@/models/User";

const ACTIVITY_SOURCES = [
  {
    Model: Client,
    type: "client",
    createdTitle: "New client added",
    updatedTitle: "Client updated",
    select: "companyName",
    description: (record) => record.companyName || "Client record",
    href: "/dashboard/clients",
  },
  {
    Model: Project,
    type: "project",
    createdTitle: "Project created",
    updatedTitle: "Project updated",
    select: "projectName projectId",
    description: (record) => record.projectName || record.projectId || "Project record",
    href: "/dashboard/projects",
  },
  {
    Model: Contact,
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
    type: "user",
    createdTitle: "New user registered",
    updatedTitle: "User updated",
    select: "name",
    description: (record) => record.name || "User record",
    href: "/dashboard/manage-users",
  },
  {
    Model: Blog,
    type: "blog",
    createdTitle: "Blog published",
    updatedTitle: "Blog updated",
    select: "title",
    description: (record) => record.title || "Blog post",
    href: "/dashboard/blogs",
  },
];

export async function getDashboardActivities(from, to) {
  const dateRange = { $gte: from, $lt: to };
  const query = {
    $or: [{ createdAt: dateRange }, { updatedAt: dateRange }],
  };

  const sourceActivities = await Promise.all(
    ACTIVITY_SOURCES.map(async (source) => {
      const records = await source.Model.find(query)
        .select(`_id createdAt updatedAt ${source.select}`)
        .sort({ updatedAt: -1, createdAt: -1 })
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
    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt));
}
