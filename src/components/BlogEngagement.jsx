"use client";

import { useEffect, useRef, useState } from "react";
import { FaComment, FaHeart, FaPaperPlane, FaSpinner } from "react-icons/fa";
import toast from "react-hot-toast";
import RichTextDisplay from "@/app/dashboard/RichTextDisplay";
import RichTextEditor from "@/app/dashboard/RichTextEditor";
import { usePublicTranslation } from "@/app/PublicLanguageContext";
import { getRichTextTextLength } from "@/lib/richText";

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
  const [isCheckingAuthentication, setIsCheckingAuthentication] = useState(false);
  const [loadError, setLoadError] = useState("");
  const pendingActionRef = useRef(null);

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

  useEffect(() => {
    function continuePendingAction(event) {
      if (event.detail?.role !== "USER") return;
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      if (action) void action();
    }

    function cancelPendingAction() {
      pendingActionRef.current = null;
    }

    window.addEventListener("sharma:login-complete", continuePendingAction);
    window.addEventListener("sharma:login-cancelled", cancelPendingAction);
    return () => {
      window.removeEventListener("sharma:login-complete", continuePendingAction);
      window.removeEventListener("sharma:login-cancelled", cancelPendingAction);
    };
  }, []);

  function requestLogin(action) {
    pendingActionRef.current = action;
    toast.error(t("Please log in first to continue."));
    window.dispatchEvent(new Event("sharma:request-login"));
  }

  async function runWithUserAuthentication(action) {
    if (isCheckingAuthentication) return;
    setIsCheckingAuthentication(true);

    try {
      const response = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "include",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(
          result.error || "Unable to verify your sign-in. Please try again."
        );
      }

      if (result.user?.role === "USER") {
        await action();
      } else if (result.user) {
        toast.error(t("Please log in with a user account to continue."));
      } else {
        requestLogin(action);
      }
    } catch (error) {
      console.error("Blog interaction sign-in check failed:", error);
      toast.error(
        t(error.message || "Unable to verify your sign-in. Please try again.")
      );
    } finally {
      setIsCheckingAuthentication(false);
    }
  }

  const performLike = async () => {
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
        const error = new Error(result.error || "Unable to update your like.");
        error.status = response.status;
        throw error;
      }

      setLikeCount(Number(result.count) || 0);
      setIsLiked(Boolean(result.liked));
    } catch (error) {
      if (error.status === 401) {
        requestLogin(performLike);
      } else {
        toast.error(t(error.message || "Unable to update your like."));
      }
    } finally {
      setIsLiking(false);
    }
  };

  async function postComment(text) {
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
        const error = new Error(result.error || "Unable to post your comment.");
        error.status = response.status;
        throw error;
      }

      setComments((current) => [result.data, ...current]);
      setCommentText("");
      toast.success(t(result.message || "Comment posted."));
    } catch (error) {
      if (error.status === 401) {
        requestLogin(() => postComment(text));
      } else {
        toast.error(t(error.message || "Unable to post your comment."));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const toggleLike = () => runWithUserAuthentication(performLike);

  const submitComment = (event) => {
    event.preventDefault();
    const text = commentText.trim();
    const textLength = getRichTextTextLength(text);
    if (!textLength || textLength > MAX_COMMENT_LENGTH) return;
    runWithUserAuthentication(() => postComment(text));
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
          disabled={isLiking || isLoading || isCheckingAuthentication}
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
          id="blog-comment-label"
          htmlFor="blog-comment"
          className="mb-2 block text-sm font-semibold text-slate-800"
        >
          {t("Add a comment")}
        </label>
        <RichTextEditor
          id="blog-comment"
          value={commentText}
          labelledBy="blog-comment-label"
          t={t}
          maxLength={MAX_COMMENT_LENGTH}
          placeholder={t("Share a thoughtful response...")}
          onChange={setCommentText}
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            {t("Sign in with a user account to post.")}{" "}
            {getRichTextTextLength(commentText)}/{MAX_COMMENT_LENGTH}
          </p>
          <button
            type="submit"
            disabled={
              isSubmitting ||
              isCheckingAuthentication ||
              !getRichTextTextLength(commentText)
            }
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
                <RichTextDisplay
                  value={comment.text}
                  className="mt-3 break-words text-sm leading-6 text-slate-700 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-5"
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
