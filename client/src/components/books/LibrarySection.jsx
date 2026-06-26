// src/components/books/LibrarySection.jsx
import BookCard from "./BookCard";
import "../../styles/librarySection.css";

export default function LibrarySection({ library, isOpen, onToggle }) {
  return (
    <section className="librarySection">
      {/* Header */}
      <button
        className="librarySection__headerBtn"
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
      >
        <div className="librarySection__headerLeft">
          <div className="librarySection__titleRow">
            <h3 className="librarySection__title">{library.name}</h3>
            <span className="librarySection__badge">{library.language}</span>
          </div>

          <p className="librarySection__desc">{library.description}</p>
        </div>

        <span className={`librarySection__chev ${isOpen ? "rot" : ""}`}>⌄</span>
      </button>

      {/* Animated panel (books stay horizontal) */}
      <div className={`librarySection__panel ${isOpen ? "isOpen" : ""}`}>
        <div className="librarySection__panelInner">
          <div className="librarySection__panelHeader">
            <span className="librarySection__panelTitle">Featured books</span>
            <button className="librarySection__viewAllBtn" type="button">
              View all
            </button>
          </div>

          <div className="librarySection__row">
            {library.books.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
