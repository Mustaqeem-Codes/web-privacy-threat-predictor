import cors from "cors";
import express from "express";
import helmet from "helmet";

import { config } from "./config.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import authRouter from "./routes/auth.js";
import explainRouter from "./routes/explain.js";
import feedbackRouter from "./routes/feedback.js";
import healthRouter from "./routes/health.js";
import historyRouter from "./routes/history.js";
import scanRouter from "./routes/scan.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: "100kb" }));

app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/scan", scanRouter);
app.use("/api/history", historyRouter);
app.use("/api/feedback", feedbackRouter);
app.use("/api/explain", explainRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
