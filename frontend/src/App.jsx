import { Route, Routes } from 'react-router-dom';
import MainLayout from './layouts/MainLayout.jsx';
import AuthLayout from './layouts/AuthLayout.jsx';
import ProtectedRoute from './components/routes/ProtectedRoute.jsx';
import AdminRoute from './components/routes/AdminRoute.jsx';
import Login from './pages/auth/Login.jsx';
import Signup from './pages/auth/Signup.jsx';
import UserHome from './pages/recommendation/UserHome.jsx';
import WatchVideo from './pages/recommendation/WatchVideo.jsx';
import PlaylistManagement from './pages/playlist/PlaylistManagement.jsx';
import PlaylistDetail from './pages/playlist/PlaylistDetail.jsx';
import WatchHistory from './pages/recommendation/WatchHistory.jsx';
import LikedVideos from './pages/recommendation/LikedVideos.jsx';
import SubscriptionList from './pages/subscription/SubscriptionList.jsx';
import MyVideo from './pages/upload/MyVideo.jsx';
import VideoEditor from './pages/upload/VideoEditor.jsx';
import SearchResultPage from './pages/search/SearchResultPage.jsx';
import AdminHome from './pages/admin/AdminHome.jsx';
import UploadStats from './pages/admin/UploadStats.jsx';
import ReportManagement from './pages/violation/ReportManagement.jsx';
import ReporterRanking from './pages/violation/ReporterRanking.jsx';
import ReportDashboard from './pages/violation/ReportDashboard.jsx';
import ChannelPage from './pages/channel/ChannelPage.jsx';
import NotFound from './pages/NotFound.jsx';

/** Bảng route. Thêm trang mới thì thêm <Route> vào nhóm tương ứng. */
export default function App() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
      </Route>

      <Route element={<MainLayout />}>
        {/* Công khai */}
        <Route path="/" element={<UserHome />} />
        <Route path="/watch" element={<WatchVideo />} />
        <Route path="/search" element={<SearchResultPage />} />
        <Route path="/channel/:id" element={<ChannelPage />} />

        {/* Cần đăng nhập */}
        <Route element={<ProtectedRoute />}>
          <Route path="/playlists" element={<PlaylistManagement />} />
          <Route path="/playlists/:id" element={<PlaylistDetail />} />
          <Route path="/history" element={<WatchHistory />} />
          <Route path="/liked" element={<LikedVideos />} />
          <Route path="/subscriptions" element={<SubscriptionList />} />
          <Route path="/my-videos" element={<MyVideo />} />
          <Route path="/my-videos/:videoId/edit" element={<VideoEditor />} />
        </Route>

        {/* Chỉ ADMIN */}
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<AdminHome />} />
          <Route path="/admin/reports" element={<ReportManagement />} />
          <Route path="/admin/reporters" element={<ReporterRanking />} />
          <Route path="/admin/dashboard" element={<ReportDashboard />} />
          <Route path="/admin/uploads" element={<UploadStats />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
