
import { Router } from "express";
import mongoose from "mongoose";
import { collectYouTubeData } from "../services/youtubeService.js";
import Analysis from "../models/Analysis.js";

const router = Router();

const AI_SERVICE_URL =
  process.env.AI_SERVICE_URL || "http://127.0.0.1:8000";

// Send comments to Python FastAPI
async function analyzeComments(comments) {
  const response = await fetch(
    `${AI_SERVICE_URL}/analyze/comments`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        comments: comments.map((comment) => comment.text),
      }),
      signal: AbortSignal.timeout(60000),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      typeof result.detail === "string"
        ? result.detail
        : "Python AI analysis service failed."
    );
  }

  return result.data;
}

// POST /api/youtube/collect
router.post("/collect", async (req, res) => {
  try {
    // 1. Check MongoDB connection
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "MongoDB is not connected.",
        },
      });
    }

    // 2. Validate YouTube URL
    const youtubeUrl = String(
      req.body?.youtubeUrl ?? ""
    ).trim();

    if (!youtubeUrl) {
      return res.status(400).json({
        success: false,
        error: {
          code: "YOUTUBE_URL_REQUIRED",
          message: "Please provide a YouTube video URL.",
        },
      });
    }

    const maxComments = Number(
      req.body?.maxComments ?? 100
    );

    if (
      !Number.isInteger(maxComments) ||
      maxComments < 1 ||
      maxComments > 1000
    ) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_COMMENT_LIMIT",
          message: "maxComments must be between 1 and 1000.",
        },
      });
    }

    // 3. Collect YouTube video details and comments
    const youtubeData = await collectYouTubeData(
      youtubeUrl,
      maxComments
    );

    const video = youtubeData.video;

    if (!video?.videoId || !video?.title) {
      throw new Error("YouTube video details are incomplete.");
    }

    if (!youtubeData.comments?.length) {
      return res.status(422).json({
        success: false,
        error: {
          code: "NO_COMMENTS_FOUND",
          message: "No comments are available to analyze.",
        },
      });
    }

    // 4. Analyze comments using Python AI
    const analysis = await analyzeComments(
      youtubeData.comments
    );

    const discussion = analysis.discussionSummary || {};

    // 5. Save actual analysis in MongoDB
    const reportRecord = await Analysis.create({
      youtubeUrl,

      videoId: video.videoId,

      title: video.title,

      channelName: video.channelTitle || "Unknown channel",

      video: {
        description: video.description,
        publishedAt: video.publishedAt,
        thumbnail: video.thumbnail,
        duration: video.duration,
        views: video.viewCount,
        likes: video.likeCount,
        commentCount: video.commentCount,
      },

      totalFetched: youtubeData.totalFetched,

      hasMore: youtubeData.hasMore,

      status: "completed",

      demoMode: false,

      report: {
        summary: discussion.summary || "",

        keyTakeaways: discussion.keyTakeaways || [],

        areasToImprove: discussion.areasToImprove || [],

        topics: analysis.topics || [],

        sentiment: analysis.sentiment,

        audienceQuestions: analysis.audienceQuestions || [],

        creatorRecommendations:
          discussion.creatorRecommendations || [],

        commentsAnalyzed: analysis.totalAnalyzed,

totalSpamFiltered: analysis.totalSpamFiltered || 0,

spamComments: analysis.spamComments || [],

commentSentiments: analysis.commentSentiments || [],
      },
    });

    console.log(
      "Analysis saved successfully:",
      reportRecord._id
    );

    // 6. Return saved report
    return res.status(200).json({
      success: true,

      message: "YouTube analysis completed and saved successfully.",

      data: {
        reportId: reportRecord._id,

        video,

        comments: youtubeData.comments,

        totalFetched: youtubeData.totalFetched,

        hasMore: youtubeData.hasMore,

        analysis,
      },
    });

  } catch (error) {
    console.error("YouTube analysis error:", error);
    console.error("Full error details:", error.stack);

    if (error.status === 403 && error.reason === "commentsDisabled") {
      return res.status(403).json({
        success: false,
        error: {
          code: "COMMENTS_DISABLED",
          message: "Comments are disabled for this video.",
        },
      });
    }

    if (error.status === 403) {
      return res.status(403).json({
        success: false,
        error: {
          code: "YOUTUBE_ACCESS_DENIED",
          message: "YouTube API access was denied. Check your API key and quota.",
        },
      });
    }

    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      return res.status(504).json({
        success: false,
        error: {
          code: "AI_SERVICE_TIMEOUT",
          message: "The AI analysis service took too long to respond.",
        },
      });
    }

    if (
      error.message?.includes("fetch failed") ||
      error.cause?.code === "ECONNREFUSED"
    ) {
      return res.status(503).json({
        success: false,
        error: {
          code: "AI_SERVICE_UNAVAILABLE",
          message: "Could not connect to the Python AI service.",
        },
      });
    }

    if (error.status === 404) {
      return res.status(404).json({
        success: false,
        error: {
          code: "YOUTUBE_RESOURCE_NOT_FOUND",
          message: "The requested YouTube resource was not found.",
        },
      });
    }

    if (error.status === 400) {
      return res.status(400).json({
        success: false,
        error: {
          code: "YOUTUBE_REQUEST_INVALID",
          message: "YouTube could not process this request.",
        },
      });
    }

    return res.status(500).json({
      success: false,
      error: {
        code: "YOUTUBE_ANALYSIS_FAILED",
        message: "Unable to analyze and save this video.",
      },
    });
  }
});

export default router;


