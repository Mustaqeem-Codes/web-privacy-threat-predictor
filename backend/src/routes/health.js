import { Router } from "express";

import { dbState } from "../db.js";

const router = Router();

router.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "backend",
    db: dbState(),
    time: new Date().toISOString(),
  });
});

export default router;
