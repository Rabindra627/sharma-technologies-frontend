import { NextResponse } from "next/server";
import { requireDashboardModule } from "@/lib/dashboardModuleAuth";
import Blog from "@/models/Blog";
import BlogLike from "@/models/BlogLike";
import Comment from "@/models/Comment";

export async function GET(request) {
  try {
    const access = await requireDashboardModule(request, "blogs");
    if (access.response) return access.response;

    const filter = access.isAdmin
      ? {}
      : { assignedUserIds: access.user._id };
    const blogs = await Blog.find(filter)
      .select("+assignedUserIds")
      .sort({ createdAt: -1 })
      .lean();
    const blogIds = blogs.map((blog) => blog._id);
    const [commentCounts, likeCounts] = await Promise.all([
      Comment.aggregate([
        { $match: { blog: { $in: blogIds } } },
        { $group: { _id: "$blog", count: { $sum: 1 } } },
      ]),
      BlogLike.aggregate([
        { $match: { blog: { $in: blogIds } } },
        { $group: { _id: "$blog", count: { $sum: 1 } } },
      ]),
    ]);

    const commentsByBlog = new Map(
      commentCounts.map((row) => [row._id.toString(), row.count])
    );
    const likesByBlog = new Map(
      likeCounts.map((row) => [row._id.toString(), row.count])
    );
    const analytics = blogs.reduce(
      (summary, blog) => {
        const key = blog._id.toString();
        const likes = likesByBlog.get(key) || 0;
        const comments = commentsByBlog.get(key) || 0;
        summary.totalPosts += 1;
        summary.totalLikes += likes;
        summary.totalComments += comments;
        if (blog.suspended) summary.suspendedPosts += 1;
        else summary.activePosts += 1;
        return summary;
      },
      {
        totalPosts: 0,
        activePosts: 0,
        suspendedPosts: 0,
        totalLikes: 0,
        totalComments: 0,
      }
    );
    analytics.totalEngagement = analytics.totalLikes + analytics.totalComments;

    return NextResponse.json(
      {
        success: true,
        data: blogs.map((blog) => ({
          ...blog,
          commentCount: commentsByBlog.get(blog._id.toString()) || 0,
          likeCount: likesByBlog.get(blog._id.toString()) || 0,
        })),
        analytics,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Failed to load dashboard blogs:", error);
    return NextResponse.json(
      { success: false, error: "Unable to load blog posts." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
