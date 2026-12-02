import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/instrument-sans";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
