import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { keepOffline, startOffline } from "./offline";
import "@fontsource-variable/host-grotesk/index.css";
import "./styles.css";

const show = () =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

if (import.meta.env.PROD) {
  void startOffline().then((stay) => {
    if (!stay) return;
    show();
    void keepOffline();
  });
} else show();
