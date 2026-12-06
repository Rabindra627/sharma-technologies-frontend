import { NextResponse } from "next/server";
import { requireDashboardAdmin } from "@/lib/dashboardAdminAuth";
import Blog from "@/models/Blog";
import BlogLike from "@/models/BlogLike";
import Comment from "@/models/Comment";

export async function GET(request) {
  try {
    const authError = await requireDashboardAdmin(request);
    if (authError) return authError;

    const blogs = await Blog.find({})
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

    return NextResponse.json(
      {
        success: true,
        data: blogs.map((blog) => ({
          ...blog,
          commentCount: commentsByBlog.get(blog._id.toString()) || 0,
          likeCount: likesByBlog.get(blog._id.toString()) || 0,
        })),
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
