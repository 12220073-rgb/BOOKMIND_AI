import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import "../../styles/pageTransition.css";

const SWIPE_ORDER = ["/", "/books", "/about", "/chat"];

export default function Layout({ children, theme, setTheme }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === "/";

  const touchStartX = useRef(0);
  const touchEndX = useRef(0);

  const [transitionDirection, setTransitionDirection] = useState("forward");

  const getSwipeIndex = (pathname) => SWIPE_ORDER.indexOf(pathname);

  useEffect(() => {
    const currentIndex = getSwipeIndex(location.pathname);
    const previousPath = sessionStorage.getItem("previousPath");
    const previousIndex = previousPath ? getSwipeIndex(previousPath) : -1;

    if (currentIndex !== -1 && previousIndex !== -1) {
      if (currentIndex > previousIndex) {
        setTransitionDirection("forward");
      } else if (currentIndex < previousIndex) {
        setTransitionDirection("backward");
      }
    }

    sessionStorage.setItem("previousPath", location.pathname);
  }, [location.pathname]);

  const handleTouchStart = (e) => {
    if (e.target.closest("header")) return;
    touchStartX.current = e.changedTouches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (e.target.closest("header")) return;

    touchEndX.current = e.changedTouches[0].clientX;

    const diff = touchEndX.current - touchStartX.current;
    const threshold = 90;

    if (Math.abs(diff) < threshold) return;

    const currentIndex = getSwipeIndex(location.pathname);
    if (currentIndex === -1) return;

    if (diff > 0) {
      const previousPath = SWIPE_ORDER[currentIndex - 1];
      if (previousPath) {
        setTransitionDirection("backward");
        navigate(previousPath);
      }
      return;
    }

    const nextPath = SWIPE_ORDER[currentIndex + 1];
    if (nextPath) {
      setTransitionDirection("forward");
      navigate(nextPath);
    }
  };

  return (
    <>
      {!isHome && <Navbar theme={theme} setTheme={setTheme} />}

      <main
        key={location.pathname}
        className={`pageTransitionShell pageTransitionShell--${transitionDirection}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {children}
      </main>

      <Footer />
    </>
  );
}