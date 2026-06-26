import { useEffect, useState } from "react";
import "../styles/scrollTopButton.css";

export default function ScrollToTopButton({ showAfter = 280 }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > showAfter);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [showAfter]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  if (!visible) return null;

  return (
    <button
      className="scrollToTopButton"
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll to top"
      title="Back to top"
    >
      <span className="scrollToTopButton__icon">↑</span>
    </button>
  );
}