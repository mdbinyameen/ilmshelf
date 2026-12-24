import React from "react";
import {createPortal} from "react-dom";
import QuranAI from "./features/quran-ai/Panel.jsx";
import { Bookmark, ChevronRight, CircleUserRound, Compass, LibraryBig, Shield, Watch, X, GraduationCap } from "lucide-react";

export default function AppMenu({ drawer, readerName, hasWear, downloads, openDrawerPage }) {
  const [showAI,setShowAI]=React.useState(false);
  return (<>
    {showAI && createPortal(<QuranAI onClose={()=>setShowAI(false)}/>,document.body)}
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
        className="drawerProfile"
        onClick={() => openDrawerPage("profiles")}
      >
        <CircleUserRound />
        <span>
          Profiles<small>{readerName}</small>
        </span>
        <ChevronRight size={17} />
      </button>
      <button onClick={() => openDrawerPage(1)}>
        <Compass /> Explore
      </button>
      {hasWear && (
        <button className="drawerWatch" aria-label="Watch setup" onClick={() => openDrawerPage(9)}>
          <Watch size={19} />
          <span>Watch setup<small>Install and sync your watch</small></span>
          <ChevronRight size={17} />
        </button>
      )}
      <button onClick={() => openDrawerPage(4)}>
        <LibraryBig /> Books
      </button>
      <button onClick={()=>{drawer.current.close();setShowAI(true)}}>Quran Lens &amp; Live (beta)</button>
      <button onClick={() => openDrawerPage(11)}>
        <GraduationCap /> Quran learning
      </button>
      <button onClick={() => openDrawerPage(2)}>
        <Bookmark /> Saved
      </button>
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
  </>);
}
