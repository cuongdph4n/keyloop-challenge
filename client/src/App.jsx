import { AppBar, Button, Container, Toolbar, Typography } from "@mui/material";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import {
  Navigate,
  NavLink,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import ErrorBoundary from "./components/ErrorBoundary";
import Notification from "./components/Notification";
import ConfirmDialog from "./components/ConfirmDialog";
import { getApiErrorMessage, setAuthExpiredHandler } from "./services/api";
import leadService from "./services/leads";
import loginService from "./services/login";

const LeadDetails = lazy(() => import("./components/LeadDetails"));
const LeadInbox = lazy(() => import("./components/LeadInbox"));
const Login = lazy(() => import("./components/Login"));
const NewLead = lazy(() => import("./components/NewLead"));

const App = () => {
  const navigate = useNavigate();
  const [loginData, setLoginData] = useState({ username: "", password: "" });
  const [user, setUser] = useState(() => {
    const loggedUserJSON = window.localStorage.getItem("loggedLeadAppUser");
    const loggedUser = loggedUserJSON ? JSON.parse(loggedUserJSON) : null;
    leadService.setToken(loggedUser?.token ?? null);
    return loggedUser;
  });
  const [notification, setNotification] = useState(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const showNotification = useCallback((message, type = "success") => {
    setNotification({ message, type });
  }, []);

  const handleLogin = async (event) => {
    event.preventDefault();

    try {
      const user = await loginService.login(loginData);
      window.localStorage.setItem("loggedLeadAppUser", JSON.stringify(user));
      leadService.setToken(user.token);

      setUser(user);
      setLoginData({ username: "", password: "" });
      navigate("/");
    } catch (error) {
      showNotification(
        getApiErrorMessage(error, "Wrong username or password"),
        "error",
      );
    }
  };

  const handleLogout = () => {
    setConfirmLogout(false);
    window.localStorage.removeItem("loggedLeadAppUser");
    setUser(null);
    leadService.setToken(null);
    navigate("/");
  };

  const handleChange =
    (setState) =>
    ({ target }) => {
      setState((prev) => ({
        ...prev,
        [target.name]: target.value,
      }));
    };

  useEffect(() => {
    leadService.setToken(user?.token ?? null);
  }, [user]);

  useEffect(
    () =>
      setAuthExpiredHandler(() => {
        setConfirmLogout(false);
        leadService.setToken(null);
        setUser(null);
        setLoginData({ username: "", password: "" });
        showNotification(
          "Your session has expired. Please log in again.",
          "info",
        );
        navigate("/login", { replace: true });
      }),
    [navigate, showNotification],
  );

  useEffect(() => {
    if (!notification) {
      return;
    }

    const timeoutId = setTimeout(() => {
      setNotification(null);
    }, 5000);

    return () => clearTimeout(timeoutId);
  }, [notification]);

  const style = {
    "&:hover": { bgcolor: "rgba(255,255,255,0.4)" },
    "&.active": { bgcolor: "rgba(255,255,255,0.2)" },
  };

  return (
    <Container maxWidth="md" sx={{ pb: 4 }}>
      <AppBar position="static">
        <Toolbar sx={{ gap: 1 }}>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            Sales Lead Management
          </Typography>
          <Button color="inherit" component={NavLink} sx={style} to="/">
            inbox
          </Button>
          {user ? (
            <>
              <Button
                color="inherit"
                onClick={() => setConfirmLogout(true)}
                sx={style}
              >
                {user.name || user.username} ({user.role}) · logout
              </Button>
            </>
          ) : (
            <Button color="inherit" component={NavLink} sx={style} to="/login">
              login
            </Button>
          )}
        </Toolbar>
      </AppBar>

      <Notification
        message={notification?.message ?? null}
        type={notification?.type}
      />

      <ErrorBoundary>
        <Suspense fallback={<Typography role="status">Loading...</Typography>}>
          <Routes>
            <Route
              path="/"
              element={
                user ? (
                  <LeadInbox user={user} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/leads/new"
              element={
                user?.role === "manager" ? (
                  <NewLead />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/login"
              element={
                user ? (
                  <Navigate to="/" replace />
                ) : (
                  <Login
                    loginData={loginData}
                    onLogin={handleLogin}
                    onChange={handleChange(setLoginData)}
                  />
                )
              }
            />
            <Route
              path="/leads/:id"
              element={
                user ? (
                  <LeadDetails user={user} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="*"
              element={<ErrorBoundary message="404 - Page not found" />}
            />
          </Routes>
        </Suspense>
      </ErrorBoundary>
      <ConfirmDialog
        open={confirmLogout}
        title="Log out?"
        description="You will need to sign in again to access the sales lead inbox."
        confirmLabel="Log out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={handleLogout}
      />
    </Container>
  );
};

export default App;
