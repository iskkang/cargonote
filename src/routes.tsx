import { Routes, Route } from 'react-router-dom';
import App from './App';
import { AdminConsole } from './admin/AdminConsole';
import { CheckPage } from './check/CheckPage';
import { Join } from './auth/Join';
import { AuthGate } from './auth/AuthGate';
import { Placeholder } from './admin/Placeholder';
import { WorkerCapture } from './worker/WorkerCapture';
import { QuickCapture } from './worker/QuickCapture';
import { DriverCapture } from './worker/DriverCapture';
import { ViewerGallery } from './viewer/ViewerGallery';
import { SampleDriver, SampleHome, SampleQuick, SampleReport, SampleWork } from './sample/Sample';
import { Landing } from './landing/Landing';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/admin" element={<AuthGate><AdminConsole /></AuthGate>} />
      <Route path="/join/:code" element={<Join />} />
      <Route path="/k/:token" element={<CheckPage />} />
      <Route path="/spike" element={<App />} />
      <Route path="/c/:token" element={<WorkerCapture />} />
      <Route path="/p/:token" element={<QuickCapture />} />
      <Route path="/d/:token" element={<DriverCapture />} />
      <Route path="/v/:token" element={<ViewerGallery />} />
      <Route path="/sample" element={<SampleHome />} />
      <Route path="/sample/report/:kind" element={<SampleReport />} />
      <Route path="/sample/quick" element={<SampleQuick />} />
      <Route path="/sample/driver" element={<SampleDriver />} />
      <Route path="/sample/work" element={<SampleWork />} />
      <Route path="*" element={<Placeholder title="ページが見つかりません" />} />
    </Routes>
  );
}
