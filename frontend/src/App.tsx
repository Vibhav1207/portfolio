import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import HomePage from "./pages/HomePage";
import ProjectDetails from "./pages/ProjectDetails";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminLayout from "./pages/admin/AdminLayout";
import { adminNavigation } from "./pages/admin/admin-navigation";
import FallingLeaves from "./components/FallingLeaves";
import ErrorBoundary from "./components/ErrorBoundary";
import ErrorPage from "./components/ErrorPage";
import "./styles/animations.css";

export type WorkTab = "experience" | "projects" | "certificates" | "technologies";

function AppRoutes() {
  const location = useLocation();
  const isAdminArea = location.pathname === "/admin" || location.pathname.startsWith("/admin/");
  const routeKey = isAdminArea && location.pathname !== "/admin/login" ? "/admin" : location.pathname;

  return (
    <>
      {!isAdminArea && <FallingLeaves />}

      <div key={routeKey} className={isAdminArea ? "" : "public-site route-reveal"}>
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/projects/:slug" element={<ProjectDetails />} />
          <Route path="/admin/login" element={<AdminLogin />} />

          <Route path="/admin" element={<AdminLayout />}>
            {adminNavigation.map((item) => {
              const Component = item.component;
              if (!Component) return null;
              return item.path === ""
                ? (<Route key="dashboard" index element={<Component />} />)
                : (<Route key={item.path} path={item.path} element={<Component />} />);
            })}
            <Route path="*" element={<Navigate to="/admin" replace />} />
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
