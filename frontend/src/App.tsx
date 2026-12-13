import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AppLayout } from "./components/Layout";
import Landing from "./pages/Landing";
import Overview from "./pages/Overview";
import DataLab from "./pages/DataLab";
import Detection from "./pages/Detection";
import Findings from "./pages/Findings";
import FindingDetail from "./pages/FindingDetail";
import Investigations from "./pages/Investigations";
import Escalations from "./pages/Escalations";
import Reports from "./pages/Reports";
import Experiments from "./pages/Experiments";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Overview />} />
          <Route path="data" element={<DataLab />} />
          <Route path="detection" element={<Detection />} />
          <Route path="findings" element={<Findings />} />
          <Route path="findings/:findingId" element={<FindingDetail />} />
          <Route path="investigations" element={<Investigations />} />
          <Route path="escalations" element={<Escalations />} />
          <Route path="reports" element={<Reports />} />
          <Route path="experiments" element={<Experiments />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
