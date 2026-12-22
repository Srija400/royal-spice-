
import {
  Routes,
  Route,
  useLocation,
  Navigate
} from "react-router-dom";

import { useEffect } from "react";

import Header from "./components/Header";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import CartDrawer from "./components/CartDrawer";
import LiveNotifier from "./components/LiveNotifier";
import LiveChat from './components/LiveChat';
import Home from "./pages/Home";
import MenuPage from "./pages/MenuPage";
import BulkOrders from "./pages/BulkOrders";
import Contact from "./pages/Contact";
import Payment from "./pages/Payment";
import Policy from "./pages/Policy";

import {
  Login,
  Register,
  DeliveryRegister
} from "./pages/Auth";
import MyOrders from "./pages/MyOrders";
import Menu from "./pages/Menu";
import OperationsDashboard from "./pages/OperationsDashboard";
import TrackOrder from "./pages/TrackOrder";
import Delivery from "./pages/Delivery";
import SuperAdminTracking from "./pages/SuperAdminTracking";

export default function App() {
  const { pathname, hash } = useLocation();

  // ========================================
  // SCROLL MANAGEMENT
  // ========================================

  useEffect(() => {
    if (hash) {
      setTimeout(() => {
        document.querySelector(hash)?.scrollIntoView({
          behavior: "smooth"
        });
      }, 150);
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  // ========================================
  // STAFF PAGE DETECTION
  // ========================================

  const staffPaths = [
    "/admin",
    "/super-admin",
    "/delivery"
  ];

  const isStaffPage = staffPaths.some(
    (path) =>
      pathname === path ||
      pathname.startsWith(path + "/")
  );

  // Customer website header/footer only
  const showCustomerLayout = !isStaffPage;

  return (
    <>
      {/* LIVE TOASTER ALERTS (all roles) */}
      <LiveNotifier />

      {/* CART POPUP (customer website only) */}
      {showCustomerLayout && <CartDrawer />}

      {/* CUSTOMER HEADER */}

      {showCustomerLayout && <Header />}

      <main className="min-h-screen">

        <Routes>

          {/* ================================== */}
          {/* HOME */}
          {/* ================================== */}

          <Route
            path="/"
            element={<Home />}
          />

          {/* ================================== */}
          {/* MENU */}
          {/* ================================== */}

          <Route
            path="/order"
            element={
              <MenuPage
                title="Online Order"
                sub="Fresh from our kitchen to your doorstep."
              />
            }
          />
          <Route
            path="/fast-food"
            element={
              <MenuPage
                title="Fast Food"
                sub="Quick bites, premium taste."
                fast
              />
            }
          />

          <Route
            path="/menu"
            element={<Menu />}
          />

          <Route
            path="/menu/:category"
            element={<Menu />}
          />

          {/* ================================== */}
          {/* OTHER CUSTOMER PAGES */}
          {/* ================================== */}

          <Route
            path="/bulk-orders"
            element={<BulkOrders />}
          />

          {['privacy', 'terms', 'refund'].map((t) => (
            <Route key={t} path={`/${t}`} element={<Policy type={t} />} />
          ))}

          <Route
            path="/contact"
            element={<Contact />}
          />

          {/* ================================== */}
          {/* CUSTOMER AUTH */}
          {/* ================================== */}

          <Route
            path="/login"
            element={<Login />}
          />

          <Route
            path="/register"
            element={<Register />}
          />

          {/* ================================== */}
          {/* ADMIN LOGIN */}
          {/* ================================== */}

          <Route
            path="/admin"
            element={<Login />}
          />

          <Route
            path="/admin/login"
            element={<Login />}
          />

          {/* ================================== */}
          {/* SUPER ADMIN LOGIN */}
          {/* ================================== */}

          <Route
            path="/super-admin/login"
            element={<Login />}
          />

          {/* ================================== */}
          {/* DELIVERY LOGIN */}
          {/* ================================== */}

          <Route
            path="/delivery/login"
            element={<Login />}
          />
          <Route
  path="/delivery/register"
  element={<DeliveryRegister />}
/>

          {/* ================================== */}
          {/* CUSTOMER PROTECTED PAGES */}
          {/* ================================== */}

          <Route
            path="/track-order"
            element={
              <ProtectedRoute allowedRoles={["user"]}>
                <TrackOrder />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-orders"
            element={
              <ProtectedRoute allowedRoles={["user"]}>
                <MyOrders />
              </ProtectedRoute>
            }
          />

          <Route
            path="/payment/:orderId"
            element={
              <ProtectedRoute allowedRoles={["user"]}>
                <Payment />
              </ProtectedRoute>
            }
          />

          {/* ================================== */}
          {/* DELIVERY DASHBOARD */}
          {/* ================================== */}

          <Route
            path="/delivery"
            element={
              <ProtectedRoute
                allowedRoles={["delivery", "super_admin"]}
              >
                <Delivery />
              </ProtectedRoute>
            }
          />

          {/* ================================== */}
          {/* ADMIN DASHBOARD */}
          {/* ================================== */}

          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute
                allowedRoles={["admin", "super_admin"]}
              >
                <OperationsDashboard />
              </ProtectedRoute>
            }
          />

          {/* ================================== */}
          {/* SUPER ADMIN DASHBOARD */}
          {/* ================================== */}

          <Route
            path="/super-admin"
            element={
              <ProtectedRoute allowedRoles={["super_admin"]}>
                <OperationsDashboard superMode />
              </ProtectedRoute>
            }
          />

          {/* ================================== */}
          {/* SUPER ADMIN LIVE TRACKING */}
          {/* ================================== */}

          <Route
            path="/super-admin/tracking"
            element={
              <ProtectedRoute allowedRoles={["super_admin"]}>
                <SuperAdminTracking />
              </ProtectedRoute>
            }
          />

          {/* ================================== */}
          {/* UNKNOWN ROUTES */}
          {/* ================================== */}

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Routes>

      </main>

      {showCustomerLayout && <LiveChat />}


      {/* CUSTOMER FOOTER */}

      {showCustomerLayout && <Footer />}
    </>
  );
}
