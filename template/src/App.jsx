import React from "react";
import Heading from "./components/Heading";
import Contact from "./components/Contact";

export default function App() {
  return (
    <div className="site">
      <section className="hero">
        <Heading />
      </section>

      <section className="contact">
        <Contact />
      </section>
    </div>
  );
}
