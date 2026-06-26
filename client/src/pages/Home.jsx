import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import HomeNavbar from "../components/layout/HomeNavbar";
import ScrollToTopButton from "../components/ScrollToTopButton";
import "../styles/home.css";

const libraryDescriptions = {
  "Lebanese National Library":
    "A national cultural institution preserving Lebanese literary and historical heritage.",
  "Assabil Public Libraries":
    "A public library network in Beirut supporting community learning and reading culture.",
  "Bibliothèque Orientale (USJ)":
    "A multilingual academic and research-oriented collection with strong literary archives.",
  "Qatar Digital Library":
    "A digital collection of historical and cultural resources accessible online.",
};

const normalizeArrayResponse = (data, possibleKeys = []) => {
  if (Array.isArray(data)) return data;

  for (const key of possibleKeys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  if (Array.isArray(data?.data)) return data.data;

  return [];
};

const defaultHomeHero = {
  eyebrow: "Discover more, read less",
  title: "AI-powered book summaries and interactive insights",
  subtitle:
    "Explore books, upload your own TXT or PDF files, generate summaries, discover key characters, and interact with books in a smarter way.",
  frontImageUrl: "",
  backImageUrl: "",
  markText: "BM",
};

const parseHomeHeroSection = (sections) => {
  const heroSection = (Array.isArray(sections) ? sections : []).find(
    (section) => section.section_key === "home_hero" && !!section.is_active
  );

  if (!heroSection) {
    return defaultHomeHero;
  }

  let parsed = {};

  try {
    parsed =
      typeof heroSection.content === "string"
        ? JSON.parse(heroSection.content || "{}")
        : heroSection.content || {};
  } catch {
    parsed = {};
  }

  return {
    eyebrow: parsed.raw_content
      ? parsed.hero_eyebrow || defaultHomeHero.eyebrow
      : defaultHomeHero.eyebrow,
    title: heroSection.title || defaultHomeHero.title,
    subtitle: parsed.raw_content || defaultHomeHero.subtitle,
    frontImageUrl: parsed.hero_image_front_url || "",
    backImageUrl: parsed.hero_image_back_url || "",
    markText: parsed.hero_mark_text || "BM",
  };
};

export default function Home({ theme, setTheme }) {
  const navigate = useNavigate();

  const [featuredBooks, setFeaturedBooks] = useState([]);
  const [libraries, setLibraries] = useState([]);
  const [selectedLibraryId, setSelectedLibraryId] = useState(null);
  const [selectedLibraryBooks, setSelectedLibraryBooks] = useState([]);
  const [heroContent, setHeroContent] = useState(defaultHomeHero);

  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [loadingLibraries, setLoadingLibraries] = useState(true);
  const [loadingLibraryBooks, setLoadingLibraryBooks] = useState(false);

  useEffect(() => {
    const fetchFeaturedBooks = async () => {
      try {
        setLoadingFeatured(true);

        const response = await fetch(
          "http://localhost:5000/books/featured/list"
        );

        if (!response.ok) {
          throw new Error(`Failed to fetch featured books: ${response.status}`);
        }

        const data = await response.json();

        const books = normalizeArrayResponse(data, [
          "books",
          "featuredBooks",
          "items",
        ]);

        setFeaturedBooks(books);
      } catch (error) {
        console.error("Error fetching featured books:", error);
        setFeaturedBooks([]);
      } finally {
        setLoadingFeatured(false);
      }
    };

    const fetchLibraries = async () => {
      try {
        setLoadingLibraries(true);

        const response = await fetch("http://localhost:5000/libraries");

        if (!response.ok) {
          throw new Error(`Failed to fetch libraries: ${response.status}`);
        }

        const data = await response.json();
        const libs = normalizeArrayResponse(data, ["libraries", "items"]);

        setLibraries(libs);
        setSelectedLibraryId(libs.length > 0 ? libs[0].id : null);
      } catch (error) {
        console.error("Error fetching libraries:", error);
        setLibraries([]);
        setSelectedLibraryId(null);
      } finally {
        setLoadingLibraries(false);
      }
    };

    const fetchHeroContent = async () => {
      try {
        const response = await fetch("http://localhost:5000/about-content");

        if (!response.ok) {
          throw new Error(
            `Failed to fetch home hero content: ${response.status}`
          );
        }

        const data = await response.json();
        setHeroContent(parseHomeHeroSection(data));
      } catch (error) {
        console.error("Error fetching hero content:", error);
        setHeroContent(defaultHomeHero);
      }
    };

    fetchFeaturedBooks();
    fetchLibraries();
    fetchHeroContent();
  }, []);

  useEffect(() => {
    const fetchLibraryBooks = async () => {
      if (!selectedLibraryId) {
        setSelectedLibraryBooks([]);
        return;
      }

      try {
        setLoadingLibraryBooks(true);

        const response = await fetch(
          `http://localhost:5000/books/library/${selectedLibraryId}`
        );

        if (!response.ok) {
          throw new Error(
            `Failed to fetch books for library: ${response.status}`
          );
        }

        const data = await response.json();

        const books = normalizeArrayResponse(data, [
          "books",
          "libraryBooks",
          "items",
        ]);

        setSelectedLibraryBooks(books);
      } catch (error) {
        console.error("Error fetching library books:", error);
        setSelectedLibraryBooks([]);
      } finally {
        setLoadingLibraryBooks(false);
      }
    };

    fetchLibraryBooks();
  }, [selectedLibraryId]);

  const safeFeaturedBooks = Array.isArray(featuredBooks) ? featuredBooks : [];
  const safeLibraries = Array.isArray(libraries) ? libraries : [];
  const safeSelectedLibraryBooks = Array.isArray(selectedLibraryBooks)
    ? selectedLibraryBooks
    : [];

  const selectedLibrary = safeLibraries.find(
    (lib) => lib.id === selectedLibraryId
  );

  return (
    <div className="homeRedesign">
      <section className="topShell">
        <div className="topShell__inner">
          <HomeNavbar theme={theme} setTheme={setTheme} />

          <div className="heroRedesign">
            <div className="heroRedesign__left">
              <div className="heroRedesign__eyebrow">
                {heroContent.eyebrow}
              </div>

              <h1 className="heroRedesign__title">{heroContent.title}</h1>

              <p className="heroRedesign__subtitle">
                {heroContent.subtitle}
              </p>

              <div className="heroRedesign__actions">
                <button
                  className="heroRedesign__primary"
                  type="button"
                  onClick={() => navigate("/upload")}
                >
                  Get Started
                </button>

                <button
                  className="heroRedesign__secondary"
                  type="button"
                  onClick={() =>
                    document
                      .getElementById("featured-books")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                >
                  Explore Books
                </button>
              </div>
            </div>

            <div className="heroRedesign__right">
              <div className="heroBooksArt">
                <div className="heroBooksArt__book heroBooksArt__book--back">
                  {heroContent.backImageUrl ? (
                    <img
                      src={heroContent.backImageUrl}
                      alt="Hero back visual"
                      className="heroBooksArt__image"
                    />
                  ) : null}
                </div>

                <div className="heroBooksArt__book heroBooksArt__book--front">
                  {heroContent.frontImageUrl ? (
                    <img
                      src={heroContent.frontImageUrl}
                      alt="Hero front visual"
                      className="heroBooksArt__image"
                    />
                  ) : (
                    <span className="heroBooksArt__mark">
                      {heroContent.markText}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="featured-books" className="contentSection">
        <div className="sectionHeader">
          <h2 className="sectionHeader__title">Featured Books</h2>

          <p className="sectionHeader__subtitle">
            Discover highlighted books selected from the database.
          </p>
        </div>

        {loadingFeatured ? (
          <div className="homeStateBox">Loading featured books...</div>
        ) : safeFeaturedBooks.length === 0 ? (
          <div className="homeStateBox">No featured books found.</div>
        ) : (
          <div className="featuredSlider">
            <div className="featuredSlider__track">
              {[...safeFeaturedBooks, ...safeFeaturedBooks].map(
                (book, index) => (
                  <article
                    key={`${book.id}-${index}`}
                    className="featuredSlideCard"
                  >
                    <img
                      className="featuredSlideCard__cover"
                      src={
                        book.cover_url ||
                        "https://placehold.co/220x320?text=Book+Cover"
                      }
                      alt={book.title || "Book cover"}
                    />

                    <div className="featuredSlideCard__content">
                      <h3 className="featuredSlideCard__title">
                        {book.title || "Untitled Book"}
                      </h3>

                      <div className="featuredSlideCard__author">
                        {book.author || "Unknown author"}
                      </div>

                      <p className="featuredSlideCard__desc">
                        {book.description || "No description available yet."}
                      </p>

                      <button
                        className="featuredSlideCard__btn"
                        type="button"
                        onClick={() => navigate(`/book/${book.id}`)}
                      >
                        Open Book
                      </button>
                    </div>
                  </article>
                )
              )}
            </div>
          </div>
        )}
      </section>

      <section className="contentSection contentSection--compact">
        <div className="sectionHeader">
          <h2 className="sectionHeader__title">Explore by Library</h2>

          <p className="sectionHeader__subtitle">
            Click a library to view its books and short description.
          </p>
        </div>

        {loadingLibraries ? (
          <div className="homeStateBox">Loading libraries...</div>
        ) : (
          <>
            <div className="libraryMiniGrid">
              {safeLibraries.map((lib) => (
                <button
                  key={lib.id}
                  type="button"
                  className={`libraryMiniCard ${
                    selectedLibraryId === lib.id
                      ? "libraryMiniCard--active"
                      : ""
                  }`}
                  onClick={() => setSelectedLibraryId(lib.id)}
                >
                  <div className="libraryMiniCard__name">{lib.name}</div>

                  <span className="libraryMiniCard__badge">
                    {lib.language || "Unknown"}
                  </span>
                </button>
              ))}
            </div>

            {selectedLibrary && (
              <div className="libraryDetailsBox">
                <div className="libraryDetailsBox__header">
                  <div>
                    <h3 className="libraryDetailsBox__title">
                      {selectedLibrary.name}
                    </h3>

                    <p className="libraryDetailsBox__text">
                      {libraryDescriptions[selectedLibrary.name] ||
                        selectedLibrary.description ||
                        "No description available yet."}
                    </p>
                  </div>

                  <span className="libraryDetailsBox__badge">
                    {selectedLibrary.language || "Unknown"}
                  </span>
                </div>

                {loadingLibraryBooks ? (
                  <div className="homeStateBox">Loading library books...</div>
                ) : (
                  <div className="libraryBooksGrid">
                    {safeSelectedLibraryBooks.length > 0 ? (
                      safeSelectedLibraryBooks.map((book) => (
                        <article key={book.id} className="libraryBookCard">
                          <img
                            className="libraryBookCard__cover"
                            src={
                              book.cover_url ||
                              "https://placehold.co/220x320?text=Book+Cover"
                            }
                            alt={book.title || "Book cover"}
                          />

                          <div className="libraryBookCard__content">
                            <h4 className="libraryBookCard__title">
                              {book.title || "Untitled Book"}
                            </h4>

                            <div className="libraryBookCard__author">
                              {book.author || "Unknown author"}
                            </div>

                            <p className="libraryBookCard__desc">
                              {book.description ||
                                "No description available yet."}
                            </p>

                            <button
                              className="libraryBookCard__btn"
                              type="button"
                              onClick={() => navigate(`/book/${book.id}`)}
                            >
                              Open Book
                            </button>
                          </div>
                        </article>
                      ))
                    ) : (
                      <p className="libraryEmptyText">
                        No books found for this library yet.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <ScrollToTopButton />
    </div>
  );
}