"use client";

import { useEffect, useState } from "react";
import { FaComment, FaHeart, FaPaperPlane, FaSpinner } from "react-icons/fa";
import toast from "react-hot-toast";
import { usePublicTranslation } from "@/app/PublicLanguageContext";

const MAX_COMMENT_LENGTH = 500;

function formatCommentDate(value, locale, t) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return t("Date unavailable");
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function BlogEngagement({ blogId }) {
  const { t, locale } = usePublicTranslation();
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [likeCount, setLikeCount] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLiking, setIsLiking] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadEngagement() {
      setIsLoading(true);
      setLoadError("");

      try {
        const [commentsResponse, likesResponse] = await Promise.all([
          fetch(`/api/blogs/${blogId}/comments`, {
            cache: "no-store",
            credentials: "include",
            signal: controller.signal,
          }),
          fetch(`/api/blogs/${blogId}/likes`, {
            cache: "no-store",
            credentials: "include",
            signal: controller.signal,
          }),
        ]);
        const [commentsResult, likesResult] = await Promise.all([
          commentsResponse.json(),
          likesResponse.json(),
        ]);

        if (!commentsResponse.ok) {
          throw new Error(commentsResult.error || "Unable to load comments.");
        }
        if (!likesResponse.ok) {
          throw new Error(likesResult.error || "Unable to load likes.");
        }
        if (!Array.isArray(commentsResult.data)) {
          throw new Error("The comments response was invalid.");
        }

        setComments(commentsResult.data);
        setLikeCount(Number(likesResult.count) || 0);
        setIsLiked(Boolean(likesResult.liked));
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Blog engagement request failed:", error);
          setLoadError(error.message || "Unable to load this discussion.");
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadEngagement();
    return () => controller.abort();
  }, [blogId]);

  const toggleLike = async () => {
    setIsLiking(true);
    try {
      const response = await fetch(`/api/blogs/${blogId}/likes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ liked: !isLiked }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to update your like.");
      }

      setLikeCount(Number(result.count) || 0);
      setIsLiked(Boolean(result.liked));
    } catch (error) {
      toast.error(t(error.message || "Sign in to like this article."));
    } finally {
      setIsLiking(false);
    }
  };

  const submitComment = async (event) => {
    event.preventDefault();
    const text = commentText.trim();
    if (!text || text.length > MAX_COMMENT_LENGTH) return;

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/blogs/${blogId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ text }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to post your comment.");
      }

      setComments((current) => [result.data, ...current]);
      setCommentText("");
      toast.success(t(result.message || "Comment posted."));
    } catch (error) {
      toast.error(t(error.message || "Sign in to comment on this article."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="blog-discussion-heading"
      className="mt-10 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">
            {t("Community")}
          </p>
          <h2
            id="blog-discussion-heading"
            className="mt-1 text-2xl font-bold tracking-tight text-slate-900"
          >
            {t("Join the discussion")}
          </h2>
        </div>
        <button
          type="button"
          onClick={toggleLike}
          disabled={isLiking || isLoading}
          aria-pressed={isLiked}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition disabled:cursor-wait disabled:opacity-60 ${
            isLiked
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          }`}
        >
          <FaHeart aria-hidden="true" />
          {isLiked ? t("Liked") : t("Like")}
          <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs">
            {likeCount}
          </span>
        </button>
      </div>

      <form onSubmit={submitComment} className="mt-6">
        <label
          htmlFor="blog-comment"
          className="mb-2 block text-sm font-semibold text-slate-800"
        >
          {t("Add a comment")}
        </label>
        <textarea
          id="blog-comment"
          value={commentText}
          onChange={(event) => setCommentText(event.target.value)}
          maxLength={MAX_COMMENT_LENGTH}
          rows={4}
          placeholder={t("Share a thoughtful response...")}
          className="w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            {t("Sign in with a user account to post.")} {commentText.length}/{MAX_COMMENT_LENGTH}
          </p>
          <button
            type="submit"
            disabled={isSubmitting || !commentText.trim()}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <FaSpinner aria-hidden="true" className="animate-spin" />
            ) : (
              <FaPaperPlane aria-hidden="true" />
            )}
            {isSubmitting ? t("Posting...") : t("Post comment")}
          </button>
        </div>
      </form>

      <div className="mt-8">
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <FaComment aria-hidden="true" className="text-blue-600" />
          {t("Comments")}
          <span className="text-sm font-medium text-slate-400">
            ({comments.length})
          </span>
        </h3>

        {loadError ? (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
            {t(loadError)}
          </p>
        ) : isLoading ? (
          <p className="mt-4 text-sm text-slate-500">{t("Loading discussion...")}</p>
        ) : comments.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
            {t("No comments yet. Start the conversation.")}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {comments.map((comment) => (
              <li key={comment._id} className="py-5 first:pt-1">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">
                      {comment.user?.name || t("Former user")}
                    </p>
                    <time
                      dateTime={comment.createdAt}
                      className="mt-1 block text-xs text-slate-400"
                    >
                      {formatCommentDate(comment.createdAt, locale, t)}
                    </time>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                  {comment.text}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
