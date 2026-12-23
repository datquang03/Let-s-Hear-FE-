import RecapPage from "./pages/PartyRecap";
import RoomsPage from "./pages/RoomsPage";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Login from "./pages/Authentication/login";
import Register from "./pages/Authentication/register";
import ForgotPassword from "./pages/Authentication/forgot-password";
import VerifyEmail from "./pages/Authentication/verify-email";
import VerifyOtp from "./pages/Authentication/verify-otp";
import ChangePassword from "./pages/Authentication/change-password";
import { Toaster } from "sonner";
import Homepage from "./pages/home/homepage";
import MainLayout from "./layouts/MainLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import PageTransition from "./components/PageTransition";
import ProfilePage from "./pages/account/ProfilePage";
import MemberProfilePage from "./pages/account/MemberProfilePage";
import AccountShell from "./pages/account/AccountShell";
import FavoritesPage from "./pages/account/FavoritesPage";
import SettingsPage from "./pages/account/SettingsPage";
import ReportsPage from "./pages/account/ReportsPage";
import DashboardPage from "./pages/account/DashboardPage";
import AdminOverviewPage from "./pages/account/AdminOverviewPage";
import UserAdminPage from "./pages/account/UserAdminPage";
import ArtistAdminPage from "./pages/account/ArtistAdminPage";
import { ArtistDirectory } from "./pages/songs/ArtistDiscovery";
import ArtistDetailsPage from "./pages/songs/ArtistDetailsPage";
import AlbumAdminPage from "./pages/account/AlbumAdminPage";
import AlbumCatalogPage from "./pages/songs/AlbumCatalogPage";
import AlbumDetailsPage from "./pages/songs/AlbumDetailsPage";
import { lazy, Suspense } from "react";
const LibraryPage = lazy(() => import("./pages/songs/LibraryPage"));
import SongCatalogPage from "./pages/songs/SongCatalogPage";
import SearchPage from "./pages/search/SearchPage";
import SongDetailsPage from "./pages/songs/SongDetailsPage";
import MusicPlayerProvider from "./contexts/MusicPlayerProvider";
import MusicMiniPlayer from "./components/MusicMiniPlayer";

const App = () => {
  return (
    <BrowserRouter>
      <MusicPlayerProvider>
        <Toaster position="top-right" offset={20} gap={12} visibleToasts={3} />
        <PageTransition>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<Homepage />} />
              <Route path="/library" element={<Suspense fallback={<p>Đang tải…</p>}><LibraryPage /></Suspense>} />
              <Route path="/playlists/:pid" element={<Suspense fallback={<p>Đang tải…</p>}><LibraryPage /></Suspense>} />
              <Route path="/songs" element={<SongCatalogPage />} />
              <Route path="/rooms/:roomId/recap" element={<RecapPage/>}/>
              <Route path="/rooms" element={<RoomsPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/songs/:songId" element={<SongDetailsPage />} />
              <Route path="/profile/:userId" element={<MemberProfilePage />} />
              <Route path="/artists" element={<ArtistDirectory />} />
              <Route path="/artists/:artistId" element={<ArtistDetailsPage />} />
              <Route path="/albums" element={<AlbumCatalogPage />} />
              <Route path="/albums/:albumId" element={<AlbumDetailsPage />} />
            </Route>
            <Route element={<AccountShell />}>
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<AdminOverviewPage />} />
              <Route path="/dashboard/users" element={<UserAdminPage />} />
              <Route path="/dashboard/reports" element={<ReportsPage />} />
              <Route path="/dashboard/songs" element={<DashboardPage />} />
              <Route path="/dashboard/artists" element={<ArtistAdminPage />} />
              <Route path="/dashboard/albums" element={<AlbumAdminPage />} />
            </Route>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/verify-email" element={<VerifyEmail />} />
            <Route path="/verify-otp" element={<VerifyOtp />} />
            <Route path="/reset-password" element={<ChangePassword />} />
            <Route path="/change-password" element={<ChangePassword />} />
          </Routes>
        </PageTransition>
        <MusicMiniPlayer />
      </MusicPlayerProvider>
    </BrowserRouter>
  );
};

export default App;
