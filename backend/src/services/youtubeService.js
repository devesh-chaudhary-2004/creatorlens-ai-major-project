
const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

const getApiKey = () => {
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    throw new Error("YOUTUBE_API_KEY is missing from backend/.env");
  }

  return apiKey;
};

// Extract YouTube video ID from different URL formats
export const extractVideoId = (url) => {
  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, "");

    if (hostname === "youtu.be") {
      return parsedUrl.pathname.split("/").filter(Boolean)[0] || null;
    }

    if (
      hostname === "youtube.com" ||
      hostname === "m.youtube.com" ||
      hostname === "music.youtube.com"
    ) {
      if (parsedUrl.pathname === "/watch") {
        return parsedUrl.searchParams.get("v");
      }

      const match = parsedUrl.pathname.match(
        /^\/(shorts|embed|live)\/([^/?]+)/
      );

      return match?.[2] || null;
    }

    return null;
  } catch {
    return null;
  }
};

// Make YouTube API request
const youtubeRequest = async (endpoint, params = {}) => {
  const url = new URL(`${YOUTUBE_API_BASE}/${endpoint}`);

  Object.entries({
    ...params,
    key: getApiKey(),
  }).forEach(([key, value]) => {
    url.searchParams.set(key, String(value));
  });

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(
      data.error?.message || "YouTube API request failed"
    );

    error.status = response.status;
    error.reason = data.error?.errors?.[0]?.reason;

    throw error;
  }

  return data;
};

// Fetch video details
export const fetchVideoDetails = async (videoId) => {
  const data = await youtubeRequest("videos", {
    part: "snippet,statistics,contentDetails",
    id: videoId,
  });

  if (!data.items?.length) {
    throw new Error("Video not found or unavailable.");
  }

  const video = data.items[0];

  return {
    videoId,
    title: video.snippet.title,
    description: video.snippet.description,
    channelTitle: video.snippet.channelTitle,
    channelId: video.snippet.channelId,
    publishedAt: video.snippet.publishedAt,
    thumbnail:
      video.snippet.thumbnails.high?.url ||
      video.snippet.thumbnails.medium?.url ||
      video.snippet.thumbnails.default?.url,
    duration: video.contentDetails.duration,
    viewCount: Number(video.statistics.viewCount || 0),
    likeCount: Number(video.statistics.likeCount || 0),
    commentCount: Number(video.statistics.commentCount || 0),
  };
};

// Fetch real YouTube comments using pagination
export const fetchVideoComments = async (
  videoId,
  maxComments = 500
) => {
  const limit = Math.min(Math.max(Number(maxComments) || 500, 1), 1000);

  const comments = [];
  let nextPageToken;

  while (comments.length < limit) {
    const remaining = limit - comments.length;

    const data = await youtubeRequest("commentThreads", {
      part: "snippet",
      videoId,
      maxResults: Math.min(remaining, 100),
      textFormat: "plainText",
      ...(nextPageToken ? { pageToken: nextPageToken } : {}),
    });

    for (const item of data.items || []) {
      const comment = item.snippet.topLevelComment;
      const details = comment.snippet;

      comments.push({
        commentId: comment.id,
        author: details.authorDisplayName,
        text: details.textDisplay,
        likeCount: details.likeCount,
        publishedAt: details.publishedAt,
        updatedAt: details.updatedAt,
      });
    }

    nextPageToken = data.nextPageToken;

    if (!nextPageToken || !data.items?.length) {
      break;
    }
  }

  return {
    comments,
    totalFetched: comments.length,
    hasMore: Boolean(nextPageToken),
  };
};

// Complete video analysis data collection
export const collectYouTubeData = async (
  videoUrl,
  maxComments = 500
) => {
  const videoId = extractVideoId(videoUrl);

  if (!videoId) {
    throw new Error("Invalid YouTube video URL.");
  }

  const [video, commentResult] = await Promise.all([
    fetchVideoDetails(videoId),
    fetchVideoComments(videoId, maxComments),
  ]);

  return {
    video,
    comments: commentResult.comments,
    totalFetched: commentResult.totalFetched,
    hasMore: commentResult.hasMore,
  };
};
