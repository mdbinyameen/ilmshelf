import React from "react";
import { ArrowUpRight, Bookmark, BookMarked, BookOpen, ChevronRight, Compass, Search } from "lucide-react";

export default function TodayIntro({ readerName, search, lastReading, continueReading, navigate }) {
  return (
    <div className="todayIntro">
      <div className="todayWelcome">
        <div className="welcomeArch" aria-hidden="true" />
        <div className="todayGreeting">
          <h1>
            Assalamu alaikum
            {readerName && readerName !== "Me" && (
              <>, <bdi>{readerName}</bdi></>
            )}
          </h1>
          <p>A quiet moment to read and reflect.</p>
        </div>
        <form
          className="homeSearch"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            search(String(new FormData(e.currentTarget).get("question")).trim());
          }}
        >
          <Search size={17} />
          <input
            type="search"
            dir="auto"
            aria-label="Smart search query"
            placeholder="Search the library"
            name="question"
          />
          <button type="submit" aria-label="Smart search">
            <ArrowUpRight size={18} />
          </button>
        </form>
      </div>
      {lastReading && (
        <button
          className="continueReading"
          onClick={continueReading}
        >
          <BookMarked size={18} />
          <span>
            <strong>Continue reading</strong>
            <small>{lastReading}</small>
          </span>
          <ChevronRight size={16} />
        </button>
      )}
      <div className="coverLinks" role="group" aria-label="Library shortcuts">
        <button onClick={() => navigate(4)}>
          Books <BookOpen size={31} aria-hidden="true" />
        </button>
        <button onClick={() => navigate(2)}>
          Saved <Bookmark size={31} aria-hidden="true" />
        </button>
        <button onClick={() => navigate(1)}>
          Explore <Compass size={33} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
