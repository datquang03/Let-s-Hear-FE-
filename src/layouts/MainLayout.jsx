import { Outlet, useMatch } from "react-router-dom";
import Navbar from "../components/Navbar";

const MainLayout = () => {
  const isHomepage = Boolean(useMatch("/"));

  return (
    <>
      <Navbar sticky={isHomepage} />
      <Outlet />
    </>
  );
};

export default MainLayout;
