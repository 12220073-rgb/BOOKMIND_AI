// src/components/books/BookCard.jsx
import "../../styles/bookCard.css";

export default function BookCard({ book }) {
  return (
    <div className="bookCard" role="button" tabIndex={0}>
      <img
        className="bookCard__cover"
        src={book.cover}
        alt={`${book.title} cover`}
      />

      <div className="bookCard__content">
        <div className="bookCard__title" title={book.title}>
          {book.title}
        </div>
        <div className="bookCard__author">{book.author}</div>
        <div className="bookCard__preview">{book.preview}</div>
      </div>

      <button className="bookCard__btn" type="button">
        View Summary
      </button>
    </div>
  );
}
