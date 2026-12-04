
import { Router } from "express";
import mongoose from "mongoose";
import Analysis from "../models/Analysis.js";

const router = Router();

// GET /api/analysis
// Retrieve the latest 20 saved reports.
router.get("/", async (_req, res, next) => {
  try {
    const items = await Analysis.find()
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.json({
      success: true,
      items,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/analysis/:id
// Retrieve one saved report.
router.get("/:id", async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report ID.",
      });
    }

    const item = await Analysis.findById(id).lean();

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Analysis report not found.",
      });
    }

    return res.json({
      success: true,
      item,
    });
  } catch (error) {
    next(error);
  }
});

export default router;

