import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { pageTransition, scrollToTop } from "../utils/pageTransition";
import "./page-transition.css";

const PageTransition = ({ children }) => {
  const location = useLocation();
  const contentRef = useRef(null);
  const curtainRef = useRef(null);
  const previousPathname = useRef(location.pathname);

  useLayoutEffect(() => {
    if (previousPathname.current === location.pathname) return undefined;
    const fromLibrary = previousPathname.current === "/library";
    previousPathname.current = location.pathname;
    if (fromLibrary && location.state?.playlistMotion && location.pathname.startsWith("/playlists/")) {
      window.scrollTo(0, 0);
      return;
    }

    const detail = /^\/songs\/[^/]+$/;
    if (detail.test(previousPathname.current) && detail.test(location.pathname)) {
      previousPathname.current = location.pathname;
      window.scrollTo(0, 0);
      return;
    }
    const stopScroll = scrollToTop();
    const page = contentRef.current?.lastElementChild;
    const stopTransition = pageTransition(page, curtainRef.current);

    return () => {
      stopScroll();
      stopTransition();
    };
  }, [location.pathname, location.state?.playlistMotion]);

  return (
    <>
      <div className="page-transition__content" ref={contentRef}>
        {children}
      </div>
      <div
        className="page-transition__curtain"
        ref={curtainRef}
        aria-hidden="true"
      />
    </>
  );
};

export default PageTransition;
