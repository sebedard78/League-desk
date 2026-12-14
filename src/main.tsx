import React, { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { BackupAutoSave } from "./components/BackupAutoSave";
import "./index.css";

const Leagues = lazy(() => import("./pages/Leagues"));
const LeaguePage = lazy(() => import("./pages/League"));

function Loading() {
  return <div className="p-10 text-sm text-slate-500">Loading…</div>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <BackupAutoSave />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Navigate to="/leagues" replace />} />
          <Route path="/leagues" element={<Leagues />} />
          <Route path="/league/:id" element={<LeaguePage />} />
          <Route path="*" element={<Navigate to="/leagues" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
);
