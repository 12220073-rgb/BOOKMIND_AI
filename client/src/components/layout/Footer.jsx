import { useEffect, useMemo, useState } from "react";
import "../../styles/footer.css";

const normalizeArrayResponse = (data, possibleKeys = []) => {
  if (Array.isArray(data)) return data;

  for (const key of possibleKeys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  if (Array.isArray(data?.data)) return data.data;

  return [];
};

export default function Footer() {
  const [footerItems, setFooterItems] = useState([]);
  const [footerError, setFooterError] = useState("");
  const [loadingFooter, setLoadingFooter] = useState(true);

  useEffect(() => {
    const fetchFooterItems = async () => {
      try {
        setLoadingFooter(true);
        setFooterError("");

        const response = await fetch("http://localhost:5000/layout/footer");

        if (!response.ok) {
          throw new Error(`Failed to fetch footer items: ${response.status}`);
        }

        const data = await response.json();
        const items = normalizeArrayResponse(data, ["footerItems", "items"]);

        setFooterItems(items);
      } catch (error) {
        console.error("Error fetching footer items:", error);
        setFooterItems([]);
        setFooterError(error.message || "Failed to load footer.");
      } finally {
        setLoadingFooter(false);
      }
    };

    fetchFooterItems();
  }, []);

  // ✅ FIX: stable memoized array
  const safeFooterItems = useMemo(() => {
    return Array.isArray(footerItems) ? footerItems : [];
  }, [footerItems]);

  const itemMap = useMemo(() => {
    return safeFooterItems.reduce((acc, item) => {
      if (item?.label) {
        acc[item.label] = item;
      }
      return acc;
    }, {});
  }, [safeFooterItems]);

  const privacyItem = itemMap["Privacy Policy"];
  const aboutItem = itemMap["About"];
  const contactItem = itemMap["Contact"];
  const copyrightItem = itemMap["Copyright"];

  const mainLinks = useMemo(() => {
    return safeFooterItems.filter(
      (item) =>
        item?.is_active &&
        item?.path &&
        item?.label !== "Privacy Policy" &&
        item?.label !== "About",
    );
  }, [safeFooterItems]);

  return (
    <footer className="bookmindFooter">
      <div className="bookmindFooter__glow" />

      <div className="bookmindFooter__inner">
        <div className="bookmindFooter__top">
          <div className="bookmindFooter__brand">
            <span className="bookmindFooter__badge">AI Reading Platform</span>

            <h2 className="bookmindFooter__logo">BookMind AI</h2>

            <p className="bookmindFooter__description">
              Discover smarter reading with AI-powered book recommendations,
              curated knowledge paths, and a modern platform built for curious
              minds.
            </p>

            <div className="bookmindFooter__stats">
              <div className="bookmindFooter__stat">
                <strong>AI Curated</strong>
                <span>Book discovery</span>
              </div>
              <div className="bookmindFooter__stat">
                <strong>Trusted</strong>
                <span>Modern reading platform</span>
              </div>
              <div className="bookmindFooter__stat">
                <strong>Always On</strong>
                <span>Fast digital access</span>
              </div>
            </div>
          </div>

          <div className="bookmindFooter__columns">
            <div className="bookmindFooter__column">
              <h3>Platform</h3>
              <div className="bookmindFooter__linksList">
                {loadingFooter ? (
                  <span>Loading footer links...</span>
                ) : footerError ? (
                  <span>Footer links unavailable.</span>
                ) : (
                  <>
                    {aboutItem?.path && (
                      <a href={aboutItem.path}>{aboutItem.label}</a>
                    )}
                    {privacyItem?.path && (
                      <a href={privacyItem.path}>{privacyItem.label}</a>
                    )}
                    {mainLinks.map((item) => (
                      <a key={item.id || item.label} href={item.path}>
                        {item.label}
                      </a>
                    ))}
                  </>
                )}
              </div>
            </div>

            <div className="bookmindFooter__column">
              <h3>Resources</h3>
              <div className="bookmindFooter__linksList">
                <a href="/books">Explore Books</a>
                <a href="/categories">Categories</a>
                <a href="/featured">Featured Reads</a>
                <a href="/help">Help Center</a>
              </div>
            </div>

            <div className="bookmindFooter__column">
              <h3>Contact</h3>
              <div className="bookmindFooter__contact">
                <p>
                  Have feedback, partnership ideas, or support questions? Reach
                  out and our team will get back to you.
                </p>

                {contactItem?.value && (
                  <a
                    className="bookmindFooter__email"
                    href={`mailto:${contactItem.value}`}
                  >
                    {contactItem.value}
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="bookmindFooter__cta">
          <div>
            <h3>Read smarter with BookMind AI</h3>
            <p>
              Personalized discovery, curated insights, and a professional
              reading experience powered by AI.
            </p>
          </div>

          <a href="/books" className="bookmindFooter__ctaButton">
            Start Exploring
          </a>
        </div>

        <div className="bookmindFooter__bottom">
          <p className="bookmindFooter__copyright">
            {copyrightItem?.value || "© 2026 BookMind AI. All rights reserved."}
          </p>

          <div className="bookmindFooter__bottomLinks">
            {privacyItem?.path && <a href={privacyItem.path}>Privacy</a>}
            {aboutItem?.path && <a href={aboutItem.path}>About</a>}
            {contactItem?.value && (
              <a href={`mailto:${contactItem.value}`}>Contact</a>
            )}
          </div>

          <div className="bookmindFooter__socials">
            <a href="#" className="bookmindFooter__social" aria-label="X">
              𝕏
            </a>
            <a
              href="#"
              className="bookmindFooter__social"
              aria-label="LinkedIn"
            >
              in
            </a>
            <a href="#" className="bookmindFooter__social" aria-label="YouTube">
              ▶
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
