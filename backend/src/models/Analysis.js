
import mongoose from "mongoose";

const analysisSchema = new mongoose.Schema(
  {
    youtubeUrl: {
      type: String,
      required: true,
      trim: true,
    },

    videoId: {
      type: String,
      required: true,
      index: true,
    },

    title: {
      type: String,
      required: true,
    },

    channelName: {
      type: IndexedString,
      default: "Unknown channel",
    },

    video: {
      description: String,
      publishedAt: String,
      thumbnail: String,
      duration: String,
      views: Number,
      likes: Number,
      commentCount: Number,
    },

    totalFetched: {
      type: Number,
      default: 0,
    },

    hasMore: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ["completed"],
      default: "completed",
    },

    demoMode: {
      type: Boolean,
      default: false,
    },

    report: {
      summary: String,

      keyTakeaways: [String],

      areasToImprove: [String],

      topics: [
  {
    name: {
      type: String,
      required: true,
    },
    mentions: {
      type: Number,
      default: 0,
    },
    distinctComments: {
      type: Number,
      default: 0,
    },
    type: {
      type: String,
      default: "keyword",
    },
  },
],

      sentiment: {
        overall: String,

        counts: {
          positive: Number,
          neutral: Number,
          negative: Number,
        },

        percentages: {
          positive: Number,
          neutral: Number,
          negative: Number,
        },
      },

      audienceQuestions: [String],

      creatorRecommendations: [String],

      commentsAnalyzed: Number,

totalSpamFiltered: {
  type: Number,
  default: 0,
},

spamComments: [
  {
    comment: String,
    reason: String,
  },
],

commentSentiments: [
        {
          comment: String,
          sentiment: String,
          score: Number,
        },
      ],
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.Analysis ||
  mongoose.model("Analysis", analysisSchema);

