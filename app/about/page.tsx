import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/src/ui/InfoPage";
import { CREATOR } from "@/src/ui/site";

export const metadata: Metadata = {
  title: "About",
  description: "Why What Needs Doing exists, who it is for, and who made it.",
};

export default function AboutPage() {
  return (
    <InfoPage
      title="About What Needs Doing"
      intro="A map of the world's important problems — how they break down, how they connect, and who is already working on them."
    >
      <h2>Why this exists</h2>
      <p>What Needs Doing is built to help with two questions:</p>
      <ul>
        <li>
          <strong>What should I do with my life?</strong> Many people want their work to matter but aren&apos;t sure which problems are
          worth their time, or who is already working on them that they could join or learn from.
        </li>
        <li>
          <strong>Where should my money go?</strong> If you give to good causes, you want your donations to go to important problems, and
          to the organizations actually making progress on them — ideally where an extra dollar goes furthest.
        </li>
      </ul>
      <p>
        Advice on both usually narrows to a short list of priority causes. What Needs Doing takes the opposite approach: it maps the problems
        broadly, so that almost any worthwhile piece of work or donation — including small or local ones — can be traced up to the larger
        goal it serves.
      </p>
      <p>
        The aim is that anyone can look at what they do, could do, or could fund, and see how it connects to the bigger picture.
      </p>

      <h2>What you&apos;ll find here</h2>
      <ul>
        <li>
          <strong>Goals.</strong> A small set of top-level goals, such as reducing existential risk or preventing human suffering. They
          are deliberately shown in no particular order, because reasonable people disagree about which matters most.
        </li>
        <li>
          <strong>Problems beneath each goal.</strong> Each goal breaks down into problems that would help achieve it, and those break
          down further into concrete things that would help. Stars show how much each one would help the problem above it, with a written
          reason and sources.
        </li>
        <li>
          <strong>Who is working on it.</strong> Organizations doing significant work on each problem, with a note on what they do there
          — people you could join, learn from, or donate to.
        </li>
        <li>
          <strong>Where effort is thin.</strong> Rough figures for the money and people already going into each problem, and a list of{" "}
          <Link href="/under-served">under-served problems</Link> that get far less than their importance suggests. Those are often where a new person or a donation can make the biggest
          difference.
        </li>
        <li>
          <strong>Discussion.</strong> Every problem and organization has a public discussion where you can question the map and suggest
          improvements.
        </li>
      </ul>
      <p>
        <Link href="/how-it-works">How the map works</Link> explains the stars, the effort figures and the under-served rule in detail.
      </p>

      <h2>Status</h2>
      <p>
        What Needs Doing is a young project. The first version of the map was drafted with the help of AI and is being checked and
        corrected by hand. Figures are order-of-magnitude estimates, and every one says whether it comes from a cited source or is a rough
        guess. If something looks wrong, please say so in that page&apos;s discussion — that is how the map gets better.
      </p>

      <h2>Who made it</h2>
      <p>
        What Needs Doing was created by {CREATOR.name}. You can find out more about Rob, and how to get in touch, at{" "}
        <a href={CREATOR.url}>robennals.org</a>.
      </p>
    </InfoPage>
  );
}
