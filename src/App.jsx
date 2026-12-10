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
import FavoritesPage from "./pages/account/FavoritesPage";
import SettingsPage from "./pages/account/SettingsPage";
import DashboardPage from "./pages/account/DashboardPage";
import SongCatalogPage from "./pages/songs/SongCatalogPage";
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
              <Route path="/songs" element={<SongCatalogPage />} />
              <Route path="/search" element={<SongCatalogPage isSearch />} />
              <Route path="/songs/:songId" element={<SongDetailsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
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
