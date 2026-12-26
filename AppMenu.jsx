import React from "react";
import { Bookmark, ChevronRight, CircleUserRound, Compass, LibraryBig, Shield, Watch, X, GraduationCap, Route, ScanSearch } from "lucide-react";

const all = [
  // The last name is the short one for the rail.
  ["Books", 4, LibraryBig, "Books"],
  ["Prophets, Seerah & Sahabah", 13, Route, "Stories"],
  ["Quran Lens", 12, ScanSearch, "Lens"],
  ["Watch", 9, Watch, "Watch"],
  ["Learn Quran Arabic", 11, GraduationCap, "Learn"],
  ["Explore", 1, Compass, "Explore"],
  ["Saved", 2, Bookmark, "Saved"],
];
export const pages = (hasWatch) => all.filter(([, page]) => page !== 9 || hasWatch);

export default function AppMenu({ drawer, readerName, hasWear, openDrawerPage }) {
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
      {pages(hasWear).map(([label, page, Icon]) => (
        <button className="onRail" key={page} onClick={() => openDrawerPage(page)}>
          <Icon /> {label}
        </button>
      ))}
      <hr />
      <button onClick={() => window.location.assign("./privacy.html")}>
        <Shield /> Privacy policy
      </button>
      <button onClick={() => window.location.assign("./sources.html")}>
        <Shield /> Sources and licences
      </button>
    </dialog>
  );
}
