import { topics, type Lesson, type Topic } from "../data/lessons.ts";

/** The same words for everyone, whatever the lesson is about. The app does not judge symptoms. */
export const careText =
  "O Fit Sphere não avalia sintomas. Se algo preocupa você, procure um serviço de saúde. Em uma emergência, ligue 192.";

/** A review is worth only for the version it was made for. */
export const isReviewed = (x: Lesson) => x.review?.version === x.version;
export const shown = (all: Lesson[], drafts: boolean) => all.filter((x) => drafts || isReviewed(x));

/** Version of each lesson the person marked as read. Kept only on the device. */
export type Read = Record<string, number>;
export const wasRead = (read: Read, x: Lesson) => read[x.id] === x.version;
/** Marked before, but the lesson has changed since. */
export const wasUpdated = (read: Read, x: Lesson) => read[x.id] !== undefined && read[x.id] !== x.version;
export function toggleRead(read: Read, x: Lesson): Read {
  const { [x.id]: old, ...rest } = read;
  return old === x.version ? rest : { ...rest, [x.id]: x.version };
}

export const wordsOf = (x: Lesson) =>
  [x.title, x.idea, ...x.apply, x.mistake, x.help].join(" ").split(/\s+/).length;
/** Around 180 words a minute, rounded up. */
export const minutesOf = (x: Lesson) => Math.ceil(wordsOf(x) / 180);

export const byTopic = (rows: Lesson[]) =>
  (Object.keys(topics) as Topic[])
    .map((topic) => ({ topic, label: topics[topic], rows: rows.filter((x) => x.topic === topic) }))
    .filter((x) => x.rows.length);
