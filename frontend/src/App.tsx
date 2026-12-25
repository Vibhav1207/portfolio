import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import HomePage from "./pages/HomePage";
import ProjectDetails from "./pages/ProjectDetails";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminLayout from "./pages/admin/AdminLayout";
import { adminNavigation } from "./pages/admin/admin-navigation";
import CrimsonRoninLoader from "./components/CrimsonRoninLoader";
import FallingLeaves from "./components/FallingLeaves";
import ErrorBoundary from "./components/ErrorBoundary";
import ErrorPage from "./components/ErrorPage";
import heroBackground from "./assets/hero-background.webp";
import "./styles/animations.css";

export type WorkTab =
  | "projects"
  | "certificates"
  | "technologies";

function AppRoutes() {
  const location = useLocation();

  const isAdminArea =
    location.pathname === "/admin" ||
    location.pathname.startsWith("/admin/");

  const routeKey =
    isAdminArea &&
      location.pathname !== "/admin/login" ? "/admin" : location.pathname;

  const [initialLoading, setInitialLoading] = useState(
    () => !isAdminArea && location.pathname === "/" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [heroReady, setHeroReady] = useState(false);
  const [revealing, setRevealing] = useState(false);

  useEffect(() => {
    if (!initialLoading) return;

    let active = true;
    const markReady = () => { if (active) setHeroReady(true); };

    const image = new Image();
    image.onload = markReady;
    image.onerror = markReady;
    image.src = heroBackground;
    if (image.complete) markReady();

    const timeout = window.setTimeout(markReady, 4000);
    return () => {
      active = false;
      image.onload = null;
      image.onerror = null;
      window.clearTimeout(timeout);
    };
  }, [initialLoading]);

  return (
    <>
      {initialLoading && (
        <CrimsonRoninLoader
          heroReady={heroReady}
          onRevealStart={() => setRevealing(true)}
          onComplete={() => { setRevealing(false); setInitialLoading(false); }} />)}

      {!isAdminArea && <FallingLeaves />}

      <div
        key={routeKey}
        className={revealing ? "hero-radial-reveal" : initialLoading ? "hero-under-loader" : isAdminArea ? "" : "route-reveal"}
        inert={initialLoading}>

        <Routes location={location}>
          <Route
            path="/"
            element={<HomePage />} />

          <Route
            path="/projects/:slug"
            element={<ProjectDetails />} />

          <Route
            path="/admin/login"
            element={<AdminLogin />} />

          <Route
            path="/admin"
            element={<AdminLayout />}>

            {adminNavigation.map((item) => {
              const Component = item.component;

              if (!Component) return null;

              if (item.path === "") {
                return (
                  <Route
                    key="dashboard"
                    index
                    element={<Component />} />);
              }

              return (
                <Route
                  key={item.path}
                  path={item.path}
                  element={<Component />} />);
            })}

            <Route
              path="*"
              element={<Navigate to="/admin" replace />} />
          </Route>

          <Route path="*" element={<ErrorPage type="404" />} />
        </Routes>
      </div>

    </>);
}

export default function App() {
  return (
  <ErrorBoundary>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </ErrorBoundary>);
}
