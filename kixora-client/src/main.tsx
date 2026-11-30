import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { store } from "./app/store";
import { ContextProvider } from "./app/context/ContextProvider";
import App from "./app/App";
import "./index.css";

const googleClientId =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ||
  "499660769185-g4in0gig08mqqangvrh8f00d003co43l.apps.googleusercontent.com";

// iOS Safari ignores user-scalable=no; its proprietary gesture events are the only reliable pinch-zoom block.
document.addEventListener("gesturestart", (e) => e.preventDefault());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <GoogleOAuthProvider clientId={googleClientId}>
      <Provider store={store}>
        <ContextProvider>
          <App />
        </ContextProvider>
      </Provider>
    </GoogleOAuthProvider>
  </StrictMode>
);
