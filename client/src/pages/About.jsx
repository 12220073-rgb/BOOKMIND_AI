import { useEffect, useMemo, useState } from "react";
import ScrollToTopButton from "../components/ScrollToTopButton";
import "../styles/about.css";

const parseHeroSection = (section) => {
  if (!section) return null;

  let parsed = {};

  try {
    parsed =
      typeof section.content === "string"
        ? JSON.parse(section.content || "{}")
        : section.content || {};
  } catch {
    parsed = {};
  }

  return {
    ...section,
    raw_content: parsed.raw_content || section.content || "",
    hero_eyebrow: parsed.hero_eyebrow || section.subtitle || "",
    hero_image_front_url: parsed.hero_image_front_url || "",
    hero_image_back_url: parsed.hero_image_back_url || "",
    hero_mark_text: parsed.hero_mark_text || "BM",
  };
};

export default function About() {
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAboutContent = async () => {
      try {
        const response = await fetch("http://localhost:5000/about-content");

        if (!response.ok) {
          throw new Error("Failed to fetch about content");
        }

        const data = await response.json();

        const activeSections = (Array.isArray(data) ? data : [])
          .filter((section) => section.is_active)
          .map((section) =>
            ["home_hero", "about_hero", "books_hero", "chat_hero"].includes(
              section.section_key
            )
              ? parseHeroSection(section)
              : section
          );

        setSections(activeSections);
      } catch (error) {
        console.error("Error fetching about content:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAboutContent();
  }, []);

  const hero = useMemo(
    () => sections.find((section) => section.section_key === "about_hero"),
    [sections]
  );

  const vision = useMemo(
    () => sections.find((section) => section.section_key === "vision"),
    [sections]
  );

  const mission = useMemo(
    () => sections.find((section) => section.section_key === "mission"),
    [sections]
  );

  if (loading) {
    return <div className="aboutPage">Loading about page...</div>;
  }

  return (
    <div className="aboutPage">
      <section className="aboutHero">
        <div className="aboutHero__content">
          <div className="aboutHero__eyebrow">
            {hero?.hero_eyebrow || hero?.subtitle || "About BookMind AI"}
          </div>

          <h1 className="aboutHero__title">
            {hero?.title ||
              "A smarter way to explore, summarize, and understand books."}
          </h1>

          <p className="aboutHero__subtitle">
            {hero?.raw_content ||
              "BookMind AI is an AI-powered book platform designed to help readers discover books, upload their own content, generate summaries, extract characters and insights, and interact with books through intelligent chat."}
          </p>

          <div className="aboutHero__actions">
            <a href="/upload" className="aboutHero__primary">
              Upload a Book
            </a>

            <a href="/books" className="aboutHero__secondary">
              Explore Books
            </a>
          </div>
        </div>

        <div className="aboutHero__visual">
          <div className="aboutVisual">
            <div className="aboutVisual__circle"></div>

            <div className="aboutVisual__card aboutVisual__card--one">
              <span>AI Summary</span>
            </div>

            <div className="aboutVisual__card aboutVisual__card--two">
              <span>Characters</span>
            </div>

            <div className="aboutVisual__card aboutVisual__card--three">
              <span>Book Chat</span>
            </div>
          </div>
        </div>
      </section>

      <section className="aboutSection aboutSection--clean">
        <div className="sectionHeading">
          <span className="sectionHeading__eyebrow">Project Vision</span>

          <h2 className="sectionHeading__title">
            {vision?.title ||
              "BookMind AI combines reading, technology, and intelligent interaction in one platform."}
          </h2>
        </div>

        <p className="aboutTextBlock">
          {vision?.content ||
            "This project aims to create a modern academic and practical solution for people who want to read more efficiently, understand books faster, and interact with written knowledge in a more engaging way."}
        </p>
      </section>

      <section className="aboutSection aboutSection--clean">
        <div className="sectionHeading">
          <span className="sectionHeading__eyebrow">Our Mission</span>

          <h2 className="sectionHeading__title">
            {mission?.title ||
              "Empower readers to explore knowledge faster and interact with books through AI."}
          </h2>
        </div>

        <p className="aboutTextBlock">
          {mission?.content ||
            "Our mission is to build a platform where technology enhances the reading experience. BookMind AI helps readers discover books, generate intelligent summaries, explore characters, and engage with literature in a more interactive and meaningful way."}
        </p>
      </section>

      <section className="aboutSection">
        <div className="sectionHeading">
          <span className="sectionHeading__eyebrow">Core Features</span>

          <h2 className="sectionHeading__title">What the platform offers</h2>
        </div>

        <div className="aboutGrid aboutGrid--3">
          <div className="featureCard">
            <div className="featureCard__icon">📚</div>

            <h3 className="featureCard__title">Dynamic Book Pages</h3>

            <p className="featureCard__text">
              Each book has its own dedicated page with organized tabs for
              overview, summary, characters, recommendations, and chat.
            </p>
          </div>

          <div className="featureCard">
            <div className="featureCard__icon">📤</div>

            <h3 className="featureCard__title">Book Upload</h3>

            <p className="featureCard__text">
              Users can upload TXT or PDF files and transform them into
              analyzable, AI-enhanced book content.
            </p>
          </div>

          <div className="featureCard">
            <div className="featureCard__icon">🤖</div>

            <h3 className="featureCard__title">AI Analysis</h3>

            <p className="featureCard__text">
              The platform can generate summaries, extract characters, suggest
              related books, and provide conversational interaction around each
              title.
            </p>
          </div>

          <div className="featureCard">
            <div className="featureCard__icon">🌍</div>

            <h3 className="featureCard__title">Bilingual Direction</h3>

            <p className="featureCard__text">
              BookMind AI is designed with Arabic and English reading
              experiences in mind, making multilingual access a core part of the
              platform.
            </p>
          </div>

          <div className="featureCard">
            <div className="featureCard__icon">🧠</div>

            <h3 className="featureCard__title">Interactive Learning</h3>

            <p className="featureCard__text">
              The system is not only for browsing books, but for helping users
              understand, revise, and engage with content more effectively.
            </p>
          </div>

          <div className="featureCard">
            <div className="featureCard__icon">🛠</div>

            <h3 className="featureCard__title">Scalable Structure</h3>

            <p className="featureCard__text">
              The platform is designed to evolve into a fully dynamic system
              connected to database-driven books, uploads, navbar/footer data,
              and AI results.
            </p>
          </div>
        </div>
      </section>

      <ScrollToTopButton />
    </div>
  );
}