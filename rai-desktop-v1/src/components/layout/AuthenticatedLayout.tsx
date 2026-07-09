import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";

export default function AuthenticatedLayout() {
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
      <Navbar />
      <div className="flex flex-1 overflow-hidden w-full">
        <Outlet />
      </div>
    </div>
  );
}
