import { useEffect, useState } from "react";
import type { Course } from "../content/courses/types.js";
import { courseProgress, finishedAt, missingItems } from "../shared/course.js";
import type { Progress } from "../shared/daily.js";
import { isLabDone } from "../shared/labs.js";
import { cleanName, makeCertificate, MAX_NAME } from "./certificate.js";
import { useLook } from "./look.js";
import { loadName, saveName } from "./storage.js";
import { unitStyle } from "./topicColors.js";
import { useFocusOnMount } from "./useFocusOnMount.js";
import type { Route } from "./useRoute.js";

type Props = { course: Course; progress: Progress; go: (to: Route) => void };

/** Shown once every unit, the final test and the capstone are done: what was learned, and a certificate to download. */
export default function CompletedScreen({ course, progress, go }: Props) {
  useLook("finished", "course");
  const heading = useFocusOnMount<HTMLHeadingElement>(true);
  const c = courseProgress(progress, course.id);
  const at = finishedAt(course, c);
  const back = (
    <button onClick={() => go({ screen: "course", course: course.id })}>Back to {course.title}</button>
  );
  if (at === null) {
    const missing = missingItems(course, c);
    return (
      <section>
        <div className="panel">
          <div className="column">
            <h2 ref={heading} tabIndex={-1}>Not finished yet</h2>
            <p>
              {course.finals.length === 0
                ? `${course.title} is still being written. Its certificate comes with the final test and the capstone.`
                : `Your certificate waits here until every unit, the final test and the capstone of ${course.title} are done. ${missing.length === 1 ? "One is" : `${missing.length} lessons and tests are`} left.`}
            </p>
            <div className="row">
              {missing[0] && <button className="primary" onClick={() => go({ screen: "item", course: course.id, item: missing[0]!.id })}>{`Next: ${missing[0].title}`}</button>}
              {back}
            </div>
          </div>
        </div>
      </section>
    );
  }
  const date = new Date(at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const labs = course.labs ?? [];
  const solved = labs.filter((l) => isLabDone(c, l.id)).length;
  return (
    <section>
      <div className="panel">
        <div className="column">
          <h2 ref={heading} tabIndex={-1}>{`You finished ${course.title}`}</h2>
          <p>{`Every unit, the final test and the capstone, on ${date}. Well done!`}</p>
          <div className="row">{back}</div>
        </div>
      </div>
      <div className="column body completed">
        <h3>What you learned</h3>
        <ol className="learned">
          {course.units.map((unit, i) => (
            <li key={unit.id} style={unitStyle(i)}>
              <span className="tile">{i + 1}</span>
              <div>
                <strong>{unit.title}</strong>
                <p>{unit.summary}</p>
              </div>
            </li>
          ))}
        </ol>
        <ul className="scores">
          {course.finals.map((t) => c.tests[t.id] && <li key={t.id}>{`${t.title}: best result ${c.tests[t.id]!.correct} of ${c.tests[t.id]!.total}`}</li>)}
          {labs.length > 0 && <li>{`Labs: ${solved} of ${labs.length} done. They are optional${solved < labs.length ? ", and still open to you" : ""}.`}</li>}
        </ul>
        <CertificateMaker course={course} date={date} />
      </div>
    </section>
  );
}

function CertificateMaker({ course, date }: { course: Course; date: string }) {
  const [typed, setTyped] = useState(loadName);
  const [image, setImage] = useState<{ url: string; name: string } | "failed" | null>(null);
  const [asked, setAsked] = useState(false);
  const name = cleanName(typed);

  useEffect(() => {
    if (name === "") return setImage(null);
    let [gone, url] = [false, ""];
    // Waits for a pause in typing.
    const timer = setTimeout(async () => {
      const blob = await makeCertificate({ name, course: course.title, units: course.units.map((u) => u.title), date }).catch(() => null);
      if (gone) return;
      if (blob) url = URL.createObjectURL(blob);
      setImage(blob ? { url, name } : "failed");
    }, 250);
    return () => {
      gone = true;
      clearTimeout(timer);
      // A download may still be reading it.
      if (url) setTimeout(() => URL.revokeObjectURL(url), 10_000);
    };
  }, [name, course, date]);

  const ready = image !== null && image !== "failed" && image.name === name ? image : null;
  const download = () => {
    setAsked(true);
    if (!ready) return;
    const link = document.createElement("a");
    link.href = ready.url;
    link.download = `design-drill-${course.id}-certificate.png`;
    link.click();
  };
  return (
    <section className="certificate" aria-labelledby="certificate-heading">
      <h3 id="certificate-heading">Your certificate</h3>
      <p>It is from Design Drill and is not an official certification.</p>
      <label htmlFor="certificate-name">Your name, as it should appear</label>
      <input
        id="certificate-name"
        type="text"
        value={typed}
        maxLength={MAX_NAME}
        autoComplete="name"
        aria-describedby="certificate-note"
        onChange={(e) => {
          setTyped(e.target.value);
          saveName(cleanName(e.target.value));
        }}
      />
      <p id="certificate-note" className="muted">Your name stays on this device. It is not sent to anyone, and not saved to your account. Empty the field to remove it.</p>
      {image !== null && image !== "failed" && name !== "" && (
        <img src={image.url} width={1600} height={1130} alt={`Certificate of completion: ${image.name} finished the course ${course.title}. ${date}. From Design Drill, not an official certification.`} />
      )}
      <button className="primary" onClick={download}>Download as an image</button>
      <p role="status">{asked && name === "" ? "Type your name first." : image === "failed" ? "This browser could not make the image. Try another one." : ""}</p>
    </section>
  );
}
