import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { CreditProvider } from "./context/CreditContext";
import { ThemeProvider } from "./components/theme-provider";
import { StoreProvider } from "easy-peasy";
import { store } from "./store/pageStore";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <BrowserRouter basename="/app">
      <ThemeProvider defaultTheme="dark" attribute="class">
        <AuthProvider>
          <CreditProvider>
            <StoreProvider store={store}>
              <App />
            </StoreProvider>
          </CreditProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
