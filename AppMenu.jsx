import React from "react";
import { Bookmark, ChevronRight, CircleUserRound, Compass, LibraryBig, Shield, Watch, X, GraduationCap, Route, ScanSearch } from "lucide-react";

export const pages = [
  // The last name is the short one for the rail.
  ["Books", 4, LibraryBig, "Books"],
  ["Prophets, Seerah & Sahabah", 13, Route, "Stories"],
  ["Quran Lens", 12, ScanSearch, "Lens"],
  ["Learn Quran Arabic", 11, GraduationCap, "Learn"],
  ["Explore", 1, Compass, "Explore"],
  ["Saved", 2, Bookmark, "Saved"],
];

export default function AppMenu({ drawer, readerName, hasWear, downloads, openDrawerPage }) {
  return (
    <dialog
      ref={drawer}
      className="homeDrawer"
      aria-label="IlmShelf menu"
      onClick={(e) => {
        if (
          e.target === drawer.current &&
          e.clientX >= drawer.current.getBoundingClientRect().right
        )
          drawer.current.close();
      }}
    >
      <div className="drawerHead">
        <img src="/lantern.png" alt="" />
        IlmShelf
        <button
          aria-label="Close menu"
          onClick={() => drawer.current.close()}
        >
          <X size={20} />
        </button>
      </div>
      <button
        aria-label="Profiles"
        className="drawerProfile onRail"
        onClick={() => openDrawerPage("profiles")}
      >
        <CircleUserRound />
        <span>
          Profiles<small>{readerName}</small>
        </span>
        <ChevronRight size={17} />
      </button>
      {pages.map(([label, page, Icon]) => (
        <button className="onRail" key={page} onClick={() => openDrawerPage(page)}>
          <Icon /> {label}
        </button>
      ))}
      <hr />
      {hasWear && (
        <button className="drawerWatch onRail" aria-label="Watch" onClick={() => openDrawerPage(9)}>
          <Watch size={19} />
          <span>Watch<small>Send readings and prayer times, see prayer reports, install</small></span>
          <ChevronRight size={17} />
        </button>
      )}
      {downloads && (
        <button onClick={() => openDrawerPage(10)}>
          <LibraryBig /> Library downloads
        </button>
      )}
      <button onClick={() => window.location.assign("./privacy.html")}>
        <Shield /> Privacy policy
      </button>
      <button onClick={() => window.location.assign("./sources.html")}>
        <Shield /> Sources and licences
      </button>
    </dialog>
  );
}
